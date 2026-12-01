/* Encrypted, user-managed recovery. Never export a plaintext player token. */
(function (root) {
  'use strict';
  const KEYS = ['lumi-garden-v3', 'lumi.ranking.identity.v1', 'lumi.ranking.journal.v1'];
  // Preserve bounded V2 action journals plus their escaped three-key envelope.
  // The storage adapter still decides whether the device has enough space.
  const VERSION = 1, ITERATIONS = 250000, MAX_BYTES = 20 * 1024 * 1024;
  const TRANSACTION_KEY = 'lumi.backup.transaction.v1';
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
    if (!/^[A-Za-z0-9_-]{43}$/.test(identity.token||'') || typeof identity.player?.id !== 'string') throw Error('유효하지 않은 랭킹 계정 정보예요.');
    return identity;
  }
  function validateProgress(values) {
    const raw=JSON.parse(values['lumi-garden-v3']||'null');
    if(!raw||raw.version!==root.LumiProgress.VERSION||!raw.profile||!raw.settings||!Array.isArray(raw.profile.stars)||raw.profile.stars.length!==root.LumiLevels.length) throw Error('지원하지 않는 정원 진행 기록이에요.');
    const normalized=root.LumiProgress.normalize(raw);
    if(normalized.profile.unlocked!==raw.profile.unlocked||raw.session&&!normalized.session) throw Error('정원 진행 기록이 손상됐어요.');
    const journal=JSON.parse(values['lumi.ranking.journal.v1']||'null');
    if(journal&&(journal.version!==1||!Array.isArray(journal.pending)||journal.pending.length>20)) throw Error('랭킹 기록 형식을 확인해 주세요.');
  }
  async function create(password) {
    available();
    assertNoTransaction(root.localStorage);
    const values=valuesAt(root.localStorage);
    const identity=identityFrom(values);
    if (!values['lumi-garden-v3']) throw Error('저장된 정원 진행 기록을 찾을 수 없어요.');
    validateProgress(values);
    const body=encoder.encode(JSON.stringify({version:VERSION,values}));
    if (body.length > MAX_BYTES) throw Error('백업 데이터가 너무 커요.');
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
      if(record.version!==VERSION||!record.values||typeof record.values!=='object'||Object.keys(record.values).some(k=>!KEYS.includes(k))) throw Error('format');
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
    if(!writable()) throw Error('다른 창에서 정원을 사용 중이에요.');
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

