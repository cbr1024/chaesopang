/* Encrypted, user-managed recovery. Never export a plaintext player token. */
(function (root) {
  'use strict';
  const KEYS = ['lumi-garden-v3', 'lumi.ranking.identity.v1', 'lumi.ranking.journal.v1'];
  // Preserve bounded V2 action journals plus their escaped three-key envelope.
  // The storage adapter still decides whether the device has enough space.
  const VERSION = 1, ITERATIONS = 250000, MAX_BYTES = 20 * 1024 * 1024;
  const TRANSACTION_KEY = 'lumi.backup.transaction.v1';
  const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
  const futureCompetitionLayout=state=>typeof state?.layoutRevision==='string'&&
    !(root.LumiCompetitionEngine?.LAYOUT_REVISIONS||['competition-v2','competition-v3']).includes(state.layoutRevision);
  const integer=(value,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
  const exact=(value,keys)=>record(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.prototype.hasOwnProperty.call(value,key));
  const fail=(message,unsupported=false)=>{const error=Error(message);error.code=unsupported?'BACKUP_VERSION_UNSUPPORTED':'BACKUP_DATA_INVALID';throw error;};
  const valuesAt = storage => Object.fromEntries(KEYS.map(k => [k, storage.getItem(k)]));
  const equalValues = (storage, values) => KEYS.every(k => storage.getItem(k) === values[k]);
  const writable = () => !root.LumiSession?.current || root.LumiSession.current.canWrite();
  function recoveryRequired(notify = false) {
    const error = Error('저장 기록의 복구를 마치지 못해 게임을 잠시 멈췄어요. 저장 공간과 접근 권한을 확인한 뒤 다시 불러와 주세요.');
    error.code = 'RESTORE_RECOVERY_REQUIRED';
    if (notify && typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
      root.dispatchEvent(new root.CustomEvent('lumi:storage-conflict', { detail: { code: error.code, source: 'backup' } }));
    }
    return error;
  }
  function restoreValues(storage, values) {
    // Try every key even when one write fails. The transaction stays on disk
    // until the whole snapshot has been verified, so a restart can retry.
    for (const k of KEYS) {
      try {
        if (storage.getItem(k) === values[k]) continue;
        if (values[k] === null) storage.removeItem(k);
        else storage.setItem(k, values[k]);
      } catch { /* Verification below decides whether recovery is complete. */ }
    }
    if (!equalValues(storage, values)) throw recoveryRequired();
  }
  function clearTransaction(storage) {
    storage.removeItem(TRANSACTION_KEY);
    if (storage.getItem(TRANSACTION_KEY) != null) throw recoveryRequired();
  }
  // Called after acquiring the app's writer lock and before loading either
  // progress or ranking identity. A prepared snapshot rolls back; a committed
  // one finishes the restore. Neither half-restored account may start the app.
  function recover(storage = root.localStorage) {
    try {
      const raw = storage.getItem(TRANSACTION_KEY);
      if (raw == null) return { recovered: false };
      const transaction = JSON.parse(raw);
      if (!transaction || transaction.version !== 1 || !['prepared', 'committed'].includes(transaction.phase) ||
          !transaction.values || Array.isArray(transaction.values) ||
          Object.keys(transaction.values).length !== KEYS.length ||
          !KEYS.every(k => typeof transaction.values[k] === 'string' || transaction.values[k] === null) || !writable()) throw recoveryRequired();
      restoreValues(storage, transaction.values);
      clearTransaction(storage);
      return { recovered: true, phase: transaction.phase };
    } catch { throw recoveryRequired(); }
  }
  function assertNoTransaction(storage) {
    if (storage.getItem(TRANSACTION_KEY) != null) throw recoveryRequired();
  }

  const encoder = new TextEncoder(), decoder = new TextDecoder();
  const encode = bytes => { let output=''; for(let i=0;i<bytes.length;i+=8192) output+=String.fromCharCode(...bytes.subarray(i,i+8192)); return btoa(output); };
  const decode = value => Uint8Array.from(atob(value), char => char.charCodeAt(0));
  function available() {
    if (!root.crypto?.subtle || !root.crypto.getRandomValues || !root.localStorage) throw Error('HTTPS 및 브라우저 저장 기능이 필요해요.');
  }
  async function key(password,salt) {
    if (typeof password !== 'string' || password.length < 12) throw Error('12자 이상 복구 암호를 입력해 주세요.');
    const material = await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  function identityFrom(values) {
    let identity;
    try {
      const journal=JSON.parse(values['lumi.ranking.journal.v1']||'null');
      identity=journal?.identity || JSON.parse(values['lumi.ranking.identity.v1']||'null');
      if (journal?.identity?.player?.id && identity?.player?.id !== journal.identity.player.id) throw Error('계정 정보가 일치하지 않아요.');
    } catch { throw Error('백업 파일의 랭킹 정보가 올바르지 않아요.'); }
    if (!identity) return null;
    if (identity.version!==undefined&&identity.version!==1)fail('더 새로운 랭킹 계정 형식은 현재 앱에서 복원할 수 없어요.',true);
    if (!record(identity)||!/^[A-Za-z0-9_-]{43}$/.test(identity.token||'') || typeof identity.player?.id !== 'string'||!identity.player.id.length) throw Error('유효하지 않은 랭킹 계정 정보예요.');
    return identity;
  }
  function validateJournal(journal,identity){
    if(journal===null)return;
    if(!record(journal)||journal.version!==1)fail('지원하지 않는 랭킹 기록 형식이에요.',journal?.version>1);
    // Recognize a newer schema before testing older field/action shapes.
    // A future suspended run must not be mislabeled as an ordinary bad item.
    for(const entry of [journal.current,...(Array.isArray(journal.pending)?journal.pending:[]),...(Array.isArray(journal.suspended)?journal.suspended:[])]){
      if(!record(entry))continue;
      const run=entry.run,gameplay=run?.gameplay||run?.options?.gameplay||'legacy';
      const maxVersion=gameplay==='competition-v1'?3:gameplay==='campaign-v2'?2:1;
      if(entry.version>(gameplay==='competition-v1'?3:1)||run?.version>maxVersion||run?.options?.scoringVersion>4||gameplay==='competition-v1'&&futureCompetitionLayout(run?.options)||!['legacy','campaign-v2','competition-v1'].includes(gameplay))fail('더 새로운 플레이 기록은 현재 앱에서 복원할 수 없어요.',true);
      if(typeof entry.checkpoint==='string'){
        let state;try{state=JSON.parse(entry.checkpoint);}catch{continue;}
        const maxState=gameplay==='competition-v1'?(root.LumiCompetitionEngine?.STATE_VERSION||7):gameplay==='campaign-v2'?4:3;
        const revisions=gameplay==='competition-v1'?['competition-v1']:gameplay==='campaign-v2'?['campaign-v2-a','campaign-v2-b','campaign-v2-c']:null;
        if(state?.version>maxState||state?.scoringVersion>4||gameplay==='competition-v1'&&futureCompetitionLayout(state)||revisions&&typeof state?.rulesRevision==='string'&&!revisions.includes(state.rulesRevision))fail('더 새로운 이어하기 기록은 현재 앱에서 복원할 수 없어요.',true);
      }
    }
    if(Object.keys(journal).some(key=>!['version','identity','current','pending','suspended','lastResult','rejected','archives','authError'].includes(key)))fail('랭킹 기록에 확인할 수 없는 항목이 있어요.');
    if(!Array.isArray(journal.pending)||journal.pending.length>20||journal.suspended!==undefined&&(!Array.isArray(journal.suspended)||journal.suspended.length>4))fail('랭킹 대기 기록의 개수가 올바르지 않아요.');
    const itemIds=['leaf','drill','prism','bomb','boomerang','hammer'];
    const point=value=>exact(value,['r','c'])&&integer(value.r,0,5)&&integer(value.c,0,5);
    const inventory=value=>exact(value,['itemLevels','items'])&&exact(value.itemLevels,itemIds)&&exact(value.items,itemIds)&&itemIds.every(id=>integer(value.itemLevels[id],1,5)&&integer(value.items[id],0,100000));
    const action=(value,gameplay)=>record(value)&&(
      value.kind==='swap'&&exact(value,['kind','from','to'])&&point(value.from)&&point(value.to)||
      value.kind==='shuffle'&&exact(value,['kind'])||
      value.kind==='blast'&&exact(value,['kind','position'])&&point(value.position)||
      gameplay==='campaign-v2'&&value.kind==='loadout'&&exact(value,['kind','loadout'])&&inventory(value.loadout)||
      ['campaign-v2','competition-v1'].includes(gameplay)&&value.kind==='item'&&exact(value,['kind','itemId','itemLevel','position'])&&point(value.position)&&
        (gameplay==='competition-v1'?value.itemId==='trap-tool'&&value.itemLevel===1:[...itemIds,'trap-tool'].includes(value.itemId)&&integer(value.itemLevel,1,5)));
    const validateEntry=(entry,suspended=false)=>{
      if(!record(entry)||!record(entry.run)||Object.keys(entry).some(key=>!['version','run','actions','checkpoint','updatedAt','queuedAt','completed'].includes(key)))fail('플레이 기록 형식을 확인해 주세요.');
      const run=entry.run,gameplay=run.gameplay||run.options?.gameplay||'legacy';
      if(entry.version!==undefined&&!(gameplay==='competition-v1'?[1,2,3]:[1]).includes(entry.version))fail('더 새로운 플레이 기록은 현재 앱에서 복원할 수 없어요.',true);
      if(!['legacy','campaign-v2','competition-v1'].includes(gameplay)||run.options?.gameplay&&run.options.gameplay!==gameplay)fail('지원하지 않는 플레이 규칙이에요.',true);
      const maxVersion=gameplay==='competition-v1'?3:gameplay==='campaign-v2'?2:1;
      if(run.version!==undefined&&run.version>maxVersion||run.options?.scoringVersion>4)fail('더 새로운 플레이 규칙은 현재 앱에서 복원할 수 없어요.',true);
      if(typeof run.runId!=='string'||!run.runId.length||run.runId.length>160||run.options!==undefined&&!record(run.options)||run.level!==undefined&&!integer(run.level,1,gameplay==='competition-v1'?1000000:Number.MAX_SAFE_INTEGER)||
         run.seed!==undefined&&!(typeof run.seed==='string'&&run.seed.length>0&&run.seed.length<=256||typeof run.seed==='number'&&Number.isFinite(run.seed)))fail('플레이 시작 기록이 올바르지 않아요.');
      if(run.player!==undefined&&(!record(run.player)||typeof run.player.id!=='string'||identity&&run.player.id!==identity.player.id))fail('플레이 기록의 계정이 일치하지 않아요.');
      if(gameplay==='competition-v1'&&(run.version!==3||run.levelRevision!=='competition-ranking-1'||run.options?.gameplay!==gameplay))fail('경쟁 기록의 규칙을 확인해 주세요.');
      if(gameplay==='campaign-v2'){
        const loadout=run.options?.loadout;
        if(run.options?.gameplay!==gameplay||!exact(loadout,['buddyTier','itemLevels','items'])||!integer(loadout.buddyTier,1,5)||!inventory({itemLevels:loadout.itemLevels,items:loadout.items}))fail('이전 플레이 도구 기록이 올바르지 않아요.');
      }
      if(!Array.isArray(entry.actions)||entry.actions.length>(gameplay==='legacy'?128:1024)||!entry.actions.every(value=>action(value,gameplay))||entry.completed!==undefined&&typeof entry.completed!=='boolean'||suspended&&entry.completed||entry.updatedAt!==undefined&&!integer(entry.updatedAt)||entry.queuedAt!==undefined&&!integer(entry.queuedAt))fail('플레이 행동 기록이 손상됐어요.');
      if(entry.checkpoint!=null){
        if(typeof entry.checkpoint!=='string')fail('이어하기 기록 형식이 올바르지 않아요.');
        let state;try{state=JSON.parse(entry.checkpoint);}catch{fail('이어하기 기록이 손상됐어요.');}
        const maxState=gameplay==='competition-v1'?(root.LumiCompetitionEngine?.STATE_VERSION||7):gameplay==='campaign-v2'?4:3;
        if(state?.version>maxState||state?.scoringVersion>4||gameplay==='competition-v1'&&futureCompetitionLayout(state)||gameplay==='competition-v1'&&typeof state?.rulesRevision==='string'&&state.rulesRevision!=='competition-v1')fail('더 새로운 이어하기 기록은 현재 앱에서 복원할 수 없어요.',true);
        try{root.LumiProgress.validateGameSnapshot(state,gameplay);}catch{fail('이어하기 기록을 검증하지 못했어요.');}
      }
    };
    if(journal.current!=null)validateEntry(journal.current);
    journal.pending.forEach(entry=>validateEntry(entry));
    (journal.suspended||[]).forEach(entry=>validateEntry(entry,true));
    if(journal.rejected!=null&&(!Array.isArray(journal.rejected)||journal.rejected.some(value=>!record(value)||typeof value.runId!=='string')))fail('미등록 기록 형식이 올바르지 않아요.');
    if(journal.archives!=null&&(!Array.isArray(journal.archives)||journal.archives.some(value=>!record(value)||typeof value.key!=='string'||!value.key.startsWith('lumi.ranking.archived-account.v1.')||typeof value.playerId!=='string'||!integer(value.pendingCount,0,21)||value.createdAt!==undefined&&!Number.isFinite(value.createdAt))))fail('보관 계정 기록 형식이 올바르지 않아요.');
    if(journal.authError!=null&&(!record(journal.authError)||journal.authError.code!=='INVALID_TOKEN'||typeof journal.authError.playerId!=='string'))fail('계정 상태 기록 형식이 올바르지 않아요.');
    if(journal.lastResult!=null&&(!record(journal.lastResult)||journal.lastResult.runId!==undefined&&typeof journal.lastResult.runId!=='string'||journal.lastResult.score!==undefined&&!integer(journal.lastResult.score)||journal.lastResult.verified!==undefined&&typeof journal.lastResult.verified!=='boolean'))fail('최근 결과 기록 형식이 올바르지 않아요.');
  }
  function validateProgress(values) {
    const raw=JSON.parse(values['lumi-garden-v3']||'null');
    if(!raw||!root.LumiProgress.supportsEnvelopeVersion(raw.version)||!raw.profile||!raw.settings||!Array.isArray(raw.profile.stars)||raw.profile.stars.length!==root.LumiLevels.length)fail('지원하지 않는 게임 진행 기록이에요.',raw?.version>root.LumiProgress.VERSION);
    const inspected=root.LumiProgress.inspectEnvelope(raw);
    if(!inspected.valid)fail(inspected.unsupported?'더 새로운 진행 기록은 현재 앱에서 복원할 수 없어요.':'게임 진행 기록이 손상됐어요.',inspected.unsupported);
    const journal=JSON.parse(values['lumi.ranking.journal.v1']||'null');
    const mirror=JSON.parse(values['lumi.ranking.identity.v1']||'null');
    if(mirror!==null&&(!record(mirror)||mirror.version!==undefined&&mirror.version!==1||!/^[A-Za-z0-9_-]{43}$/.test(mirror.token||'')||typeof mirror.player?.id!=='string'))fail('백업 계정 정보가 올바르지 않아요.',mirror?.version>1);
    if(journal?.identity!=null&&(!record(journal.identity)||!/^[A-Za-z0-9_-]{43}$/.test(journal.identity.token||'')||typeof journal.identity.player?.id!=='string'))fail('백업 랭킹 계정 정보가 올바르지 않아요.');
    validateJournal(journal,identityFrom(values));
  }
  async function create(password) {
    available();
    assertNoTransaction(root.localStorage);
    const values=valuesAt(root.localStorage);
    const identity=identityFrom(values);
    if (!values['lumi-garden-v3']) throw Error('저장된 게임 진행 기록을 찾을 수 없어요.');
    const body=encoder.encode(JSON.stringify({version:VERSION,values}));
    if (body.length > MAX_BYTES) throw Error('백업 데이터가 너무 커요.');
    validateProgress(values);
    const salt=crypto.getRandomValues(new Uint8Array(16));
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(password,salt),body);
    const envelope={format:'chaesopang-encrypted-backup',version:VERSION,kdf:'PBKDF2-SHA256',iterations:ITERATIONS,salt:encode(salt),iv:encode(iv),data:encode(new Uint8Array(cipher))};
    const content=JSON.stringify(envelope),fileName='veggiepang-recovery-'+new Date().toISOString().slice(0,10)+'.json';
    if(root.LumiMobile?.saveBackup){
      const destination=await root.LumiMobile.saveBackup(fileName,encode(encoder.encode(content)));
      return {playerId:identity?.player.id||null,destination};
    }
    const blob=new Blob([content],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=fileName;a.style.display='none';
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);
    return {playerId:identity?.player.id||null};
  }
  async function restore(file,password,baseUrl) {
    available();
    assertNoTransaction(root.localStorage);
    const before=valuesAt(root.localStorage);
    if (!file || file.size > MAX_BYTES * 2) throw Error('백업 파일 크기를 확인해 주세요.');
    let packet;
    try { packet=JSON.parse(await file.text()); }
    catch { throw Error('올바른 백업 파일이 아니에요.'); }
    if(packet?.format!=='chaesopang-encrypted-backup'||packet.version!==VERSION||packet.iterations!==ITERATIONS||packet.kdf!=='PBKDF2-SHA256') throw Error('지원하지 않는 백업 형식이에요.');
    let values;
    try {
      const salt=decode(packet.salt),iv=decode(packet.iv),data=decode(packet.data);
      if(salt.length!==16||iv.length!==12||data.length>MAX_BYTES+32) throw Error('format');
      const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv},await key(password,salt),data);
      const record=JSON.parse(decoder.decode(plaintext));
      if(!exact(record,['version','values'])||record.version!==VERSION||!exact(record.values,KEYS)) throw Error('format');
      values=record.values;
    }catch(error) {
      if (error.message?.includes('12자')) throw error;
      throw Error('암호가 다르거나 백업 파일이 손상됐어요.');
    }
    if(!KEYS.every(k=>typeof values[k]==='string'||values[k]===null)) throw Error('백업 데이터 형식이 잘못됐어요.');
    const identity=identityFrom(values);
    if (!values['lumi-garden-v3']) throw Error('진행 기록이 없는 백업이에요.');
    validateProgress(values);
    if(!identity&&identityFrom(before)) throw Error('랭킹 계정이 없는 백업으로 현재 랭킹 계정을 덮어쓸 수 없어요.');
    if(identity){
    const url=new URL(baseUrl);
    if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash) throw Error('안전한 서버 주소를 확인해 주세요.');
    // Validate actual ownership before touching current local progress.
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
    try {
      const response=await fetch(url.href.replace(/\/$/,'')+'/me',{headers:{Authorization:'Bearer '+identity.token,Accept:'application/json'},signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});
      if(!response.ok) throw Error('서버에서 복구 계정을 인증하지 못했어요.');
      const profile=await response.json();
      if(profile.player?.id!==identity.player.id) throw Error('백업 계정의 소유자가 일치하지 않아요.');
    } catch(error) { throw Error(error.name==='AbortError'?'서버 연결 시간이 초과됐어요. 데이터는 변경하지 않았어요.':error.message); }
    finally {clearTimeout(timeout);}
    }
    if(!writable()) throw Error('다른 창에서 게임을 사용 중이에요.');
    const storage=root.localStorage;
    assertNoTransaction(storage);
    if(!equalValues(storage,before)) throw Error('복원 중 기록이 변경됐어요. 잠시 후 다시 시도해 주세요.');
    const prepared=JSON.stringify({version:1,phase:'prepared',values:before});
    const committed=JSON.stringify({version:1,phase:'committed',values});
    const result={playerId:identity?.player.id||null};
    let didCommit=false;
    try {
      // The old three-key snapshot must be durable before the first change.
      storage.setItem(TRANSACTION_KEY,prepared);
      if(storage.getItem(TRANSACTION_KEY)!==prepared) throw recoveryRequired();
      if(!equalValues(storage,before)) throw recoveryRequired();
      restoreValues(storage,values);
      // This single atomic marker is the commit point. A crash on either side
      // deterministically recovers the old or the new complete account.
      storage.setItem(TRANSACTION_KEY,committed);
      if(storage.getItem(TRANSACTION_KEY)!==committed) throw recoveryRequired();
      didCommit=true;
      clearTransaction(storage);
      return result;
    }catch(error) {
      let recovered;
      try {
        recovered=recover(storage);
        if((recovered.phase==='committed'||didCommit)&&equalValues(storage,values)) return result;
        if(!equalValues(storage,before)) throw recoveryRequired();
      }catch { throw recoveryRequired(true); }
      throw Error('기기 저장 공간이나 접근 문제로 복원하지 못했어요. 원래 기록은 그대로 유지했어요.');
    }
  }
  root.LumiAccountBackup=Object.freeze({create,restore,recover,TRANSACTION_KEY});
  if (typeof module==='object'&&module.exports) module.exports={create,restore,recover,TRANSACTION_KEY};
})(typeof globalThis!=='undefined'?globalThis:this);

