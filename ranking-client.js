/* Lumi Garden — real rankings, with an atomic local journal and honest offline mode. */
(function (root) {
  'use strict';
  const IDENTITY_KEY = 'lumi.ranking.identity.v1';
  const STATE_KEY = 'lumi.ranking.journal.v1';
  const REGISTRATION_KEY = 'lumi.ranking.registration.v1';
  const ARCHIVE_PREFIX = 'lumi.ranking.archived-account.v1.';
  const validIdentity = value => value && /^[A-Za-z0-9_-]{43}$/.test(value.token || '') && typeof value.player?.id === 'string';
  const rewards = typeof module === 'object' && module.exports ? require('./rewards.js') : root.LumiRewards;
  const COMPETITION='competition-v1', COMPETITION_REVISION='competition-ranking-1';
  const COMPETITION_LEGACY_RULESET='lumi-49a42344390c36259b7cbd50';
  const COMPETITION_PREVIOUS_RULESET='lumi-39a69ae976670de263f34161';
  const COMPETITION_VARIABLE_MOVES_RULESET='lumi-8b9f4e6ab1651d219f1ca13f';
  const COMPETITION_HISTORICAL_RULESETS=Object.freeze([COMPETITION_LEGACY_RULESET,COMPETITION_PREVIOUS_RULESET,COMPETITION_VARIABLE_MOVES_RULESET]);
  const competitionApi=typeof module==='object'&&module.exports?require('./engine-competition.js'):root.LumiCompetitionEngine;
  const competitionStateVersion=competitionApi?.STATE_VERSION||7;
  const competitionStateVersions=competitionApi?.SUPPORTED_STATE_VERSIONS||Object.freeze([5,6,7]);
  const competitionLayoutRevisions=competitionApi?.LAYOUT_REVISIONS||Object.freeze(['competition-v2','competition-v3']);
  const futureCompetitionLayout=state=>typeof state?.layoutRevision==='string'&&!competitionLayoutRevisions.includes(state.layoutRevision);
  const CAMPAIGN = 'campaign-v2', CAMPAIGN_REVISION = 'campaign-current-2', MAX_CAMPAIGN_ACTIONS = 1024;
  const campaignApi=typeof module==='object'&&module.exports?require('./engine-v2.js'):root.LumiEngineV2;
  const campaignRevisions=[campaignApi?.REVISION,campaignApi?.FUN_REVISION,campaignApi?.CULTIVATION_REVISION].filter(Boolean);
  const ITEM_IDS = ['leaf','drill','prism','bomb','boomerang','hammer'];
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const integer = (value,min,max) => Number.isSafeInteger(value) && value >= min && value <= max;
  const exact = (value,keys) => record(value) && Object.keys(value).length === keys.length && keys.every(key => Object.prototype.hasOwnProperty.call(value,key));
  const inventoryLimit = () => (typeof module === 'object' && module.exports ? require('./cultivation.js') : root.LumiCultivation)?.LIMITS.items || 100000;
  const validInventory = value => exact(value,['itemLevels','items']) && exact(value.itemLevels,ITEM_IDS) && exact(value.items,ITEM_IDS) &&
    ITEM_IDS.every(id => integer(value.itemLevels[id],1,5) && integer(value.items[id],0,inventoryLimit()));
  const validLoadout = value => exact(value,['buddyTier','itemLevels','items']) && integer(value.buddyTier,1,5) && validInventory({itemLevels:value.itemLevels,items:value.items});
  const competitionRun=run=>run?.gameplay===COMPETITION||run?.options?.gameplay===COMPETITION;
  const campaignRun = run => run?.gameplay === CAMPAIGN || run?.options?.gameplay === CAMPAIGN;
  const currentRun=run=>campaignRun(run)||competitionRun(run);
  const point = value => exact(value,['r','c']) && integer(value.r,0,5) && integer(value.c,0,5);
  const validAction = (value,current = false) => record(value) && (
    value.kind === 'swap' && exact(value,['kind','from','to']) && point(value.from) && point(value.to) ||
    value.kind === 'shuffle' && exact(value,['kind']) ||
    value.kind === 'blast' && exact(value,['kind','position']) && point(value.position) ||
    current && value.kind === 'loadout' && exact(value,['kind','loadout']) && validInventory(value.loadout) ||
    current && value.kind === 'item' && exact(value,['kind','itemId','itemLevel','position']) && [...ITEM_IDS,'trap-tool'].includes(value.itemId) && integer(value.itemLevel,1,5) && point(value.position));
  const validRunAction=(action,run)=>competitionRun(run)?validAction(action,true)&&action.kind!=='loadout'&&(action.kind!=='item'||action.itemId==='trap-tool'&&action.itemLevel===1):validAction(action,campaignRun(run));
  const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  const stable = value => {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
    return '{' + Object.keys(value).sort().filter(key => value[key] !== undefined).map(key => JSON.stringify(key) + ':' + stable(value[key])).join(',') + '}';
  };

  class RankingError extends Error {
    constructor(code, message, status = 0) {
      super(message); this.name = 'RankingError'; this.code = code; this.status = status;
      this.retryable = !status || status === 408 || status === 429 || status >= 500;
      this.authRequired = status === 401;
    }
  }

  function nativePlatform() {
    try {
      return !!(root.Capacitor && (root.Capacitor.isNativePlatform?.() || root.Capacitor.getPlatform?.() && root.Capacitor.getPlatform() !== 'web'));
    } catch { return false; }
  }

  function apiBase(value) {
    const explicit = typeof value === 'string' && value.trim();
    if (!explicit && (nativePlatform() || !root.location || !/^https?:$/.test(root.location.protocol))) return null;
    try {
      const url = new URL(explicit || '/api/ranking', root.location && root.location.href || undefined);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) return null;
      const host = url.hostname.replace(/^\[|\]$/g, '');
      const local = host === 'localhost' || host === '::1' || /^127(?:\.\d{1,3}){3}$/.test(host);
      if (explicit && url.protocol !== 'https:' && !local) return null;
      if (url.pathname === '/') url.pathname = '/api/ranking';
      return url.href.replace(/\/$/, '');
    } catch { return null; }
  }

  class LumiRanking {
    constructor(options = {}) {
      this.baseUrl = apiBase(options.baseUrl ?? root.LumiConfig?.rankingApiBase ?? '');
      this.timeoutMs = Math.max(250, Number(options.timeoutMs || root.LumiConfig?.rankingTimeout || 1800));
      this._Game = options.Game || root.LumiEngine?.Game;
      this._CampaignGame = options.CampaignGame || root.LumiEngineV2?.Game || (typeof module === 'object' && module.exports ? require('./engine-v2.js').Game : null);
      this._CompetitionGame=options.CompetitionGame||root.LumiCompetitionEngine?.Game||(typeof module==='object'&&module.exports?require('./engine-competition.js').Game:null);
      this._Fun = options.Fun || root.LumiFun || (typeof module === 'object' && module.exports ? require('./fun-loop.js') : null);
      this._fetch = options.fetch || root.fetch?.bind(root);
      this._crypto = options.crypto || root.crypto || (typeof module === 'object' && module.exports ? require('node:crypto').webcrypto : null);
      this.ruleset = options.ruleset ?? root.LumiConfig?.ruleset ?? null;
      this.campaignRuleset = options.campaignRuleset ?? root.LumiConfig?.campaignRuleset ?? null;
      this.competitionRuleset=options.competitionRuleset??root.LumiConfig?.competitionRuleset??null;
      const compatible=options.competitionRulesets??root.LumiConfig?.competitionRulesets;
      this.competitionRulesets=Object.freeze([...new Set([this.competitionRuleset,...(Array.isArray(compatible)?compatible.filter(value=>COMPETITION_HISTORICAL_RULESETS.includes(value)):[])])].filter(value=>typeof value==='string'&&/^lumi-[a-f0-9]{24}$/.test(value)));
      this.duelRuleset = options.duelRuleset ?? root.LumiConfig?.duelRuleset ?? null;
      this._writeGuard = options.writeGuard || null;
      this._baselines = new Map();
      this._conflicted = false;
      this._accountGeneration = 0;
      this._storageAvailable = true;
      this._storageRecovery = [];
      try { this._storage = options.storage || root.localStorage; } catch { this._storage = null; this._storageAvailable = false; }
      this._identity = this._load(IDENTITY_KEY, null);
      if (!validIdentity(this._identity)) this._identity = null;
      const stored = this._load(STATE_KEY, null);
      this._state = stored && stored.version === 1 && Array.isArray(stored.pending) && stored.pending.length <= 20
        ? stored : { version: 1, current: null, pending: [], lastResult: null };
      // The optional inline identity makes an explicit reconnection and its new
      // empty journal ONE atomic write. The old identity key remains a mirror.
      if (validIdentity(this._state.identity)) this._identity = clone(this._state.identity);
      if(!Array.isArray(this._state.suspended))this._state.suspended=[];
      if (!Array.isArray(this._state.rejected)) this._state.rejected = [];
      this._state.archives = (Array.isArray(this._state.archives) ? this._state.archives : [])
        .filter(item => item && typeof item.key === 'string' && item.key.startsWith(ARCHIVE_PREFIX) && typeof item.playerId === 'string' && Number.isInteger(item.pendingCount) && item.pendingCount >= 0 && item.pendingCount <= 21)
        .map(item => ({ key: item.key, playerId: item.playerId, pendingCount: item.pendingCount, createdAt: Number.isFinite(item.createdAt) ? item.createdAt : 0 }));
      if (this._state.current && typeof this._state.current === 'object') this._state.current.completed = this._state.current.completed === true;
      if (this._state.authError?.code !== 'INVALID_TOKEN') this._state.authError = null;
      this._registering = null;
      this._flushing = null;
      this._startGeneration = 0;
      this._reconnecting = null;
      this._registration = this._loadRegistration();
    }

    get storageAvailable() { return this._storageAvailable; }
    get pendingCount() { return this._state.pending.length + (this._state.current?.completed ? 1 : 0); }
    get configured() { return !!this.baseUrl; }
    getIdentity() { return this._identity ? clone(this._identity.player) : null; }
    getPendingRegistration() {
      const p=this._registration;
      if(!p || p.purpose==='initial' && this._identity || p.purpose==='reconnect' && p.fromPlayerId!==this._identity?.player.id)return null;
      return {nickname:p.nickname,purpose:p.purpose,fromPlayerId:p.fromPlayerId};
    }

    _loadRegistration() {
      let raw;
      try {
        if(!this._storage)throw Error('Storage unavailable');
        raw=this._storage.getItem(REGISTRATION_KEY);this._baselines.set(REGISTRATION_KEY,raw??null);
        if(raw==null||raw==='null')return null;
        const p=JSON.parse(raw);
        if(record(p)&&p.version!==1){this._protectStored(REGISTRATION_KEY,raw,'unsupported');return null;}
        if(raw.length>2048||!exact(p,['version','purpose','fromPlayerId','nickname','token'])||
          p.version!==1||!['initial','reconnect'].includes(p.purpose)||
          (p.purpose==='initial'?p.fromPlayerId!==null:typeof p.fromPlayerId!=='string'||!p.fromPlayerId)||
          typeof p.nickname!=='string'||!p.nickname||p.nickname.length>128||!/^[A-Za-z0-9_-]{43}$/.test(p.token)) {
          this._protectStored(REGISTRATION_KEY,raw);return null;
        }
        return p;
      }catch{
        if(typeof raw==='string'){this._protectStored(REGISTRATION_KEY,raw);return null;}
        this._storageAvailable=false;
        this._storageRecovery.push({key:REGISTRATION_KEY,kind:'unavailable',blocked:true,preserved:false,archiveKey:null});
        return null;
      }
    }

    _archiveStaleRegistration(pending){
      const raw=this._baselines.get(REGISTRATION_KEY)||JSON.stringify(pending);
      let hash=2166136261;for(let i=0;i<raw.length;i++)hash=Math.imul(hash^raw.charCodeAt(i),16777619)>>>0;
      const prefix=REGISTRATION_KEY+'.archived.'+hash.toString(16)+'.'+raw.length;
      try{
        if(!this._storage)throw Error('No storage');
        for(let n=0;n<100;n++){
          const key=prefix+(n?'.'+n:''),previous=this._storage.getItem(key);
          if(previous!==null&&previous!==raw)continue;
          if(previous!==raw)this._storage.setItem(key,raw);
          if(this._storage.getItem(key)!==raw)throw Error('Archive was not durable');
          return;
        }
        throw Error('Archive limit');
      }catch{
        this._storageAvailable=false;
        throw new RankingError('STORAGE_UNAVAILABLE','이전 계정의 등록 기록을 안전하게 보관하지 못했어요. 저장 공간을 확인해 주세요.',507);
      }
    }

    _prepareRegistration(nickname,purpose='initial',fromPlayerId=null) {
      this._assertWritable();
      let existing=this._registration;
      const applicable=existing&&(existing.purpose==='initial'?!this._identity:existing.fromPlayerId===this._identity?.player.id);
      if(existing&&!applicable){this._archiveStaleRegistration(existing);existing=null;}
      if(existing){
        if(existing.purpose!==purpose||existing.fromPlayerId!==fromPlayerId)
          throw new RankingError('REGISTRATION_CONTEXT_CHANGED','다른 계정의 미완료 등록 기록을 보호하고 있어요. 원래 계정에서 등록을 마쳐 주세요.',409);
        if(existing.nickname!==nickname)
          throw new RankingError('REGISTRATION_PENDING','아직 등록 결과를 확인 중이에요. 먼저 “'+existing.nickname+'” 이름으로 다시 시도해 주세요.',409);
        return existing;
      }
      if(!this._crypto?.getRandomValues)throw new RankingError('SECURE_RANDOM_UNAVAILABLE','안전한 계정 정보를 만들 수 없어요. 최신 브라우저에서 다시 열어 주세요.',503);
      const bytes=this._crypto.getRandomValues(new Uint8Array(32)),alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
      let bits=0,value=0,token='';
      for(const byte of bytes){value=(value<<8)|byte;bits+=8;while(bits>=6){bits-=6;token+=alphabet[(value>>>bits)&63];}}
      if(bits)token+=alphabet[(value<<(6-bits))&63];
      const pending={version:1,purpose,fromPlayerId,nickname,token},serialized=JSON.stringify(pending);
      try {
        if(!this._storage)throw Error('No storage');
        this._storage.setItem(REGISTRATION_KEY,serialized);
        if(this._storage.getItem(REGISTRATION_KEY)!==serialized)throw Error('Registration proof not durable');
        this._baselines.set(REGISTRATION_KEY,serialized);this._registration=pending;
      }catch{
        this._storageAvailable=false;
        throw new RankingError('STORAGE_UNAVAILABLE','닉네임을 등록하기 전에 기기 저장 공간을 확인해 주세요. 아직 서버에 등록하지 않았어요.',507);
      }
      return pending;
    }

    _clearRegistration(pending) {
      if(!pending||this._registration?.token!==pending.token)return;
      try {
        this._assertWritable();
        if(typeof this._storage.removeItem==='function')this._storage.removeItem(REGISTRATION_KEY);
        else this._storage.setItem(REGISTRATION_KEY,'null');
        const raw=this._storage.getItem(REGISTRATION_KEY);
        if(raw!==null&&raw!=='null')return;
        this._baselines.set(REGISTRATION_KEY,raw??null);this._registration=null;
      }catch{ /* The durable proof may safely remain for an idempotent retry. */ }
    }

    async _registerDurably(nickname,{purpose='initial',fromPlayerId=null,requestOptions={}}={}) {
      nickname=String(nickname).normalize('NFKC').trim().replace(/ +/g,' ');
      const pending=this._prepareRegistration(nickname,purpose,fromPlayerId);
      try {
        const value=await this._request('/register',{...requestOptions,method:'POST',auth:false,
          data:{nickname:pending.nickname,registrationToken:pending.token}});
        if(!validIdentity(value)||value.token!==pending.token)
          throw new RankingError('INVALID_RESPONSE','등록한 계정 정보를 확인하지 못했어요. 같은 이름으로 다시 연결해 주세요.');
        return {value,pending};
      }catch(error){
        if(['NICKNAME_TAKEN','INVALID_NICKNAME'].includes(error.code))this._clearRegistration(pending);
        throw error;
      }
    }
    getCurrentRun() { return this._state.current ? clone(this._state.current.run) : null; }
    getRejectedRecords() { return clone(this._state.rejected); }
    getRecoveryState() {
      const required = Boolean(this._identity && this._state.authError && this._state.authError.playerId === this._identity.player.id);
      return { required: Boolean(required), code: required ? this._state.authError.code : null,
        playerId: this._identity?.player.id || null, nickname: this._identity?.player.nickname || '',
        pendingCount: this.pendingCount,
        archivedCount: this._state.archives.reduce((count, item) => count + (Number(item.pendingCount) || 0), 0) };
    }

    getStorageRecoveryState() {
      const records = this._storageRecovery.map(value => ({ ...value }));
      const blocked = records.find(value => value.blocked);
      return { blocked: Boolean(blocked), kind: (blocked || records[0])?.kind || null,
        preserved: records.length > 0 && records.every(value => value.preserved), records,
        notice: !blocked && records.length ? '읽지 못한 랭킹 기록은 복구용으로 보관했어요. 게임 기록은 그대로 유지돼요. 보관한 백업 파일이 있다면 설정에서 복원해 주세요.' : null };
    }

    _protectStored(key, raw, kind = 'corrupt') {
      const issue = { key, kind, blocked: true, preserved: false, archiveKey: null };
      this._storageRecovery.push(issue);
      if (kind === 'unsupported') {
        issue.preserved = true; issue.archiveKey = key;
        this._storageAvailable = false; return false;
      }
      try {
        const guard = this._writeGuard || root.LumiSession?.current;
        if (guard && !(typeof guard === 'function' ? guard() : guard.canWrite())) throw Error('Not the writer');
        let hash = 2166136261;
        for (let i = 0; i < raw.length; i++) hash = Math.imul(hash ^ raw.charCodeAt(i), 16777619) >>> 0;
        const prefix = key + '.recovery.v1.' + hash.toString(16) + '.' + raw.length;
        for (let suffix = 0; suffix < 100; suffix++) {
          const archiveKey = prefix + (suffix ? '.' + suffix : '');
          const existing = this._storage.getItem(archiveKey);
          if (existing != null && existing !== raw) continue;
          if (existing !== raw) this._storage.setItem(archiveKey, raw);
          if (this._storage.getItem(archiveKey) !== raw) throw Error('Recovery not durable');
          issue.archiveKey = archiveKey; issue.preserved = true; issue.blocked = false;
          return true;
        }
      } catch { /* Do not discard the active raw record when its copy cannot be verified. */ }
      this._storageAvailable = false;
      return false;
    }

    _load(key, fallback) {
      try {
        if (!this._storage) throw Error('Storage unavailable');
        const raw = this._storage.getItem(key);
        this._baselines.set(key, raw ?? null);
        if (raw == null) return fallback;
        let parsed;
        try { parsed = JSON.parse(raw); } catch { this._protectStored(key, raw); return fallback; }
        // A serialized null is the existing client's intentional empty mirror.
        if (parsed === null) return fallback;
        const object = typeof parsed === 'object' && !Array.isArray(parsed);
        if (object && parsed.version !== undefined && parsed.version !== 1) {
          this._protectStored(key, raw, 'unsupported'); return fallback;
        }
        const valid = raw.length <= 12 * 1024 * 1024 && (key === IDENTITY_KEY ? validIdentity(parsed)
          : object && parsed.version === 1 && Array.isArray(parsed.pending) && parsed.pending.length <= 20);
        if (!valid) { this._protectStored(key, raw); return fallback; }
        if (key === STATE_KEY) {
          const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
          const integer = (value, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= min && value <= max;
          const exactKeys = (value, keys) => record(value) && Object.keys(value).length === keys.length && keys.every(key => Object.prototype.hasOwnProperty.call(value, key));
          const point = value => exactKeys(value, ['r', 'c']) && integer(value.r, 0, 5) && integer(value.c, 0, 5);
          const newer = value => Number.isSafeInteger(value) && value > 1;
          const futureEntry = value => {
            if (!record(value)) return false;
            if (integer(value.version, competitionRun(value.run)?4:2) || integer(value.run?.version, competitionRun(value.run)?4:campaignRun(value.run)?3:2) || value.run?.gameplay && !['legacy',CAMPAIGN,COMPETITION].includes(value.run.gameplay) ||
                integer(value.run?.options?.scoringVersion, rewards.SCORING_VERSION + 1) ||
                competitionRun(value.run)&&futureCompetitionLayout(value.run.options) ||
                typeof value.run?.options?.gameplay==='string'&&!['legacy',CAMPAIGN,COMPETITION].includes(value.run.options.gameplay) ||
                competitionRun(value.run)&&typeof value.run.levelRevision==='string'&&value.run.levelRevision!==COMPETITION_REVISION) return true;
            if (typeof value.checkpoint !== 'string') return false;
            try { const saved = JSON.parse(value.checkpoint); return integer(saved?.version, competitionRun(value.run)?competitionStateVersion+1:campaignRun(value.run)?5:4) || integer(saved?.scoringVersion, rewards.SCORING_VERSION + 1) || competitionRun(value.run)&&futureCompetitionLayout(saved) || competitionStateVersions.includes(saved?.version)&&typeof saved.rulesRevision==='string'&&saved.rulesRevision!==COMPETITION || saved?.version===4&&typeof saved.rulesRevision==='string'&&campaignRevisions.length>0&&!campaignRevisions.includes(saved.rulesRevision); }
            catch { return false; }
          };
          let unsupported = newer(parsed.identity?.version) || [parsed.current, ...parsed.pending, ...(Array.isArray(parsed.suspended)?parsed.suspended:[])].some(futureEntry);
          const entry = value => {
            if (!record(value) || !record(value.run) || typeof value.run.runId !== 'string' || !value.run.runId.length ||
                !Array.isArray(value.actions) || value.actions.length > (currentRun(value.run) ? MAX_CAMPAIGN_ACTIONS : 128) || !value.actions.every(action => validRunAction(action,value.run)) ||
                value.completed !== undefined && typeof value.completed !== 'boolean') return false;
            const run = value.run;
            if(competitionRun(run)&&(run.version!==3||run.options?.gameplay!==COMPETITION||run.levelRevision!==COMPETITION_REVISION))return false;
            if (campaignRun(run) && (!validLoadout(run.options?.loadout) || run.options.gameplay !== CAMPAIGN)) return false;
            if (record(run.options) && integer(run.options.scoringVersion, rewards.SCORING_VERSION + 1)) unsupported = true;
            if (run.level !== undefined && !integer(run.level, 1) ||
                run.options !== undefined && !record(run.options) ||
                run.player !== undefined && (!record(run.player) || typeof run.player.id !== 'string') ||
                run.seed !== undefined && !(typeof run.seed === 'string' && run.seed.length > 0 && run.seed.length <= 256 || typeof run.seed === 'number' && Number.isFinite(run.seed)) ||
                value.updatedAt !== undefined && !integer(value.updatedAt) ||
                value.queuedAt !== undefined && !integer(value.queuedAt)) return false;
            if (value.checkpoint != null) {
              if (typeof value.checkpoint !== 'string') return false;
              let checkpoint;
              try { checkpoint = JSON.parse(value.checkpoint); } catch { return false; }
              if (!record(checkpoint)) return false;
              if (integer(checkpoint.version, competitionRun(run)?competitionStateVersion+1:campaignRun(run)?5:4) || integer(checkpoint.scoringVersion, rewards.SCORING_VERSION + 1) || competitionRun(run)&&futureCompetitionLayout(checkpoint)) {
                unsupported = true; return false;
              }
              const Game = competitionRun(run)?this._CompetitionGame:campaignRun(run) ? this._CampaignGame : this._Game || (typeof module === 'object' && module.exports ? require('./engine.js').Game : null);
              try {
                if (Game) Game.fromState(checkpoint);
                else if (!(competitionRun(run)?competitionStateVersions:campaignRun(run) ? [4] : [2, 3]).includes(checkpoint.version)) return false;
              } catch { return false; }
            }
            return true;
          };
          const validPending = parsed.pending.filter(entry);
          const suspended=Array.isArray(parsed.suspended)?parsed.suspended.filter(entry):[];
          const badSuspended=parsed.suspended!==undefined&&(!Array.isArray(parsed.suspended)||suspended.length!==parsed.suspended.length||suspended.length>4);
          const badCurrent = parsed.current != null && !entry(parsed.current);
          if (unsupported) { this._protectStored(key, raw, 'unsupported'); return fallback; }
          const rejected = Array.isArray(parsed.rejected) ? parsed.rejected.filter(value => record(value) && typeof value.runId === 'string') : [];
          const badRejected = parsed.rejected != null && (!Array.isArray(parsed.rejected) || rejected.length !== parsed.rejected.length);
          const badArchives = parsed.archives != null && (!Array.isArray(parsed.archives) || parsed.archives.some(value =>
            !record(value) || typeof value.key !== 'string' || !value.key.startsWith(ARCHIVE_PREFIX) ||
            typeof value.playerId !== 'string' || !integer(value.pendingCount, 0, 21) ||
            value.createdAt !== undefined && !Number.isFinite(value.createdAt)));
          const badAuth = parsed.authError != null && (!record(parsed.authError) || parsed.authError.code !== 'INVALID_TOKEN' ||
            typeof parsed.authError.playerId !== 'string');
          const badResult = parsed.lastResult != null && (!record(parsed.lastResult) ||
            parsed.lastResult.runId !== undefined && typeof parsed.lastResult.runId !== 'string' ||
            parsed.lastResult.score !== undefined && !integer(parsed.lastResult.score) ||
            parsed.lastResult.verified !== undefined && typeof parsed.lastResult.verified !== 'boolean');
          // The inline journal identity remains authoritative over a stale
          // mirror. Archive damaged entries before sanitizing only those parts;
          // valid pending submissions and the valid mirror remain available.
          if (validPending.length !== parsed.pending.length || badSuspended || badCurrent || badRejected || badResult || badArchives || badAuth || parsed.identity != null && !validIdentity(parsed.identity)) {
            this._protectStored(key, raw);
            parsed = { ...parsed, pending: validPending, ...(badSuspended?{suspended:suspended.slice(0,4)}:{}), ...(badCurrent ? { current: null } : {}), ...(badRejected ? { rejected } : {}), ...(badResult ? { lastResult: null } : {}), ...(badAuth ? { authError: null } : {}) };
          }
        }
        return parsed;
      } catch {
        this._storageAvailable = false;
        this._storageRecovery.push({ key, kind: 'unavailable', blocked: true, preserved: false, archiveKey: null });
        return fallback;
      }
    }

    _conflict(code = 'STORAGE_CONFLICT') {
      this._conflicted = true;
      if (typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
        root.dispatchEvent(new root.CustomEvent('lumi:storage-conflict', { detail: { code, source: 'ranking' } }));
      }
      return new RankingError(code, '다른 창의 새 기록을 보호하고 있어요. 이 창을 새로 열어 이어가 주세요.', 409);
    }

    _assertWritable() {
      const recovery = this.getStorageRecoveryState();
      if (recovery.blocked) throw new RankingError(recovery.kind === 'unsupported' ? 'STORAGE_VERSION_UNSUPPORTED' : 'STORAGE_RECOVERY_REQUIRED', '랭킹 기록을 안전하게 읽고 보관하지 못했어요. 저장 공간과 권한을 확인한 뒤 다시 불러와 주세요.', 507);
      const guard = this._writeGuard || root.LumiSession?.current;
      if (this._conflicted) throw this._conflict();
      if (guard && !(typeof guard === 'function' ? guard() : guard.canWrite())) throw this._conflict('SESSION_NOT_OWNER');
      if (!this._storage) return;
      let restorePending;
      try { restorePending = this._storage.getItem('lumi.backup.transaction.v1'); }
      catch { this._storageAvailable = false; throw new RankingError('STORAGE_UNAVAILABLE', '기기 기록을 확인하지 못했어요. 저장 공간과 권한을 확인해 주세요.', 507); }
      if (restorePending !== null) throw this._conflict('RESTORE_PENDING');
      for (const key of [IDENTITY_KEY, STATE_KEY, REGISTRATION_KEY]) {
        let actual;
        try { actual = this._storage.getItem(key) ?? null; }
        catch { this._storageAvailable = false; throw new RankingError('STORAGE_UNAVAILABLE', '기기 기록을 확인하지 못했어요. 다시 불러온 뒤 시도해 주세요.', 507); }
        if (actual !== (this._baselines.get(key) ?? null)) throw this._conflict();
        if (!this._baselines.has(key)) this._baselines.set(key, actual);
      }
    }

    _save() {
      try {
        this._assertWritable();
        if (!this._storage) throw new Error('No storage');
        this._state.identity = clone(this._identity);
        // Queued completions have no board checkpoint. Version their journal
        // entries too so an older cached app cannot rewrite an unknown trace.
        for (const entry of [this._state.current, ...this._state.pending, ...this._state.suspended]) {
          if (campaignRun(entry?.run) && (entry.run.version === undefined || entry.run.version === 1)) entry.run.version = 2;
          if (competitionRun(entry?.run) && this.competitionRulesets.includes(entry.run.ruleset) && entry.run.ruleset!==COMPETITION_LEGACY_RULESET) {
            entry.version=entry.run.options?.layoutRevision==='competition-v3'?3:2;
          }
        }
        const serialized = JSON.stringify(this._state);
        this._storage.setItem(STATE_KEY, serialized);
        this._baselines.set(STATE_KEY, serialized);
        // A failed mirror write cannot split the authoritative identity/journal.
        try {
          const identity = JSON.stringify(this._identity);
          if (identity !== this._baselines.get(IDENTITY_KEY)) {
            this._storage.setItem(IDENTITY_KEY, identity);
            this._baselines.set(IDENTITY_KEY, identity);
          }
        } catch {}
        this._storageAvailable = true;
        return true;
      } catch (error) {
        if (!['STORAGE_CONFLICT', 'SESSION_NOT_OWNER'].includes(error.code)) this._storageAvailable = false;
        return false;
      }
    }

    async _request(route, options = {}) {
      this._assertWritable();
      if (!this.baseUrl || !this._fetch) throw new RankingError('RANKING_OFFLINE', '랭킹 서버가 연결되지 않아 연습 모드로 플레이해요.');
      const startedAt = Date.now();
      const controller = new AbortController();
      const parentSignal = options.signal;
      const abort = () => controller.abort();
      if (parentSignal?.aborted) throw new RankingError('REQUEST_ABORTED', '랭킹 연결을 중단했어요.');
      parentSignal?.addEventListener('abort', abort, { once: true });
      const timeout = root.setTimeout(abort, Math.max(100, options.timeoutMs || this.timeoutMs));
      const requestPlayerId = options.auth !== false ? this._identity?.player.id : null;
      const accountGeneration = this._accountGeneration;
      const headers = { Accept: 'application/json' };
      if (options.data !== undefined) headers['Content-Type'] = 'application/json';
      if (options.auth !== false && this._identity) headers.Authorization = 'Bearer ' + this._identity.token;
      try {
        const response = await this._fetch(this.baseUrl + route, { method: options.method || 'GET', headers,
          body: options.data === undefined ? undefined : JSON.stringify(options.data), signal: controller.signal,
          credentials: 'omit', cache: 'no-store', redirect: 'error' });
        let value;
        try { value = await response.json(); } catch { throw new RankingError('INVALID_RESPONSE', '랭킹 서버 응답을 확인할 수 없어요.'); }
        if (requestPlayerId && (this._identity?.player.id !== requestPlayerId || accountGeneration !== this._accountGeneration)) throw new RankingError('ACCOUNT_CHANGED', '계정이 바뀌어 이전 응답을 적용하지 않았어요.', 409);
        if (!response.ok) {
          const error = new RankingError(value?.error?.code || 'SERVER_ERROR', value?.error?.message || '랭킹 서버에 연결하지 못했어요.', response.status);
          if (error.authRequired && requestPlayerId) {
            this._state.authError = { code: 'INVALID_TOKEN', playerId: requestPlayerId };
            this._save();
          }
          throw error;
        }
        if (requestPlayerId && this._identity?.player.id !== requestPlayerId) throw new RankingError('ACCOUNT_CHANGED', '계정이 바뀌어 이전 응답을 적용하지 않았어요.', 409);
        if (requestPlayerId && (value?.player && value.player.id !== requestPlayerId || value?.companions && value.companions.playerId !== requestPlayerId)) {
          throw new RankingError('INVALID_RESPONSE', '이 계정의 기록인지 확인할 수 없어요.', 409);
        }
        this._assertWritable();
        if (requestPlayerId && this._state.authError?.playerId === requestPlayerId) { this._state.authError = null; this._save(); }
        return value;
      } catch (error) {
        if (parentSignal?.aborted) throw new RankingError('REQUEST_ABORTED', '랭킹 연결을 중단했어요.');
        const failure = error instanceof RankingError ? error : new RankingError(controller.signal.aborted ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR', route.startsWith('/duels')?'대결 서버 응답을 확인하지 못했어요. 다시 연결해 같은 대결 상태를 확인해 주세요.':'연결이 원활하지 않아요. 기록을 보관하고 다시 시도할게요.');
        // Keep support diagnostics useful without logging credentials, payloads,
        // player IDs, query strings or a server-provided error message.
        root.console?.warn?.('[베지팡 랭킹]', JSON.stringify({ route: route.split('?')[0], code: failure.code,
          status: failure.status, elapsedMs: Math.max(0, Date.now() - startedAt) }));
        throw failure;
      } finally {
        root.clearTimeout(timeout); parentSignal?.removeEventListener('abort', abort);
      }
    }

    async duelRequest(route, options = {}) {
      if (typeof route !== 'string' || !/^\/duels(?:\/[A-Za-z0-9_-]+)*(?:\?[A-Za-z0-9_=&%-]*)?$/.test(route)) throw new RankingError('INVALID_ROUTE', '대결 요청을 확인할 수 없어요.', 400);
      if (!this.getIdentity()) throw new RankingError('AUTH_REQUIRED', '닉네임을 등록한 뒤 대결할 수 있어요.', 401);
      if (!this.duelRuleset) throw new RankingError('RULESET_CHANGED', '온라인 대결 파일을 다시 불러와 주세요.', 409);
      const data = options.data === undefined ? undefined : { ...options.data, ruleset: this.duelRuleset };
      const value = await this._request(route, { ...options, ...(data === undefined ? {} : {data}), auth: true });
      if (value?.ruleset !== this.duelRuleset) throw new RankingError('RULESET_CHANGED', '온라인 대결 규칙이 바뀌었어요. 새로고침 후 같은 대결로 돌아와 주세요.', 409);
      return value;
    }

    async register(name, requestOptions = {}) {
      this._assertWritable();
      if (this._identity) {
        if (name && name !== this._identity.player.nickname) return this.setNickname(name);
        if (!this._storageAvailable && !this._save()) throw new RankingError('STORAGE_UNAVAILABLE', '등록한 닉네임을 기기에 저장하지 못했어요. 저장 공간을 확인한 뒤 다시 눌러 주세요.', 507);
        if(this._registration?.token===this._identity.token)this._clearRegistration(this._registration);
        return this.getIdentity();
      }
      if (typeof name !== 'string' || !name.trim()) throw new RankingError('AUTH_REQUIRED', '랭킹에 참여하려면 닉네임을 등록해 주세요.', 401);
      if (!this._registering) this._registering = (async () => {
        const {value,pending}=await this._registerDurably(name,{requestOptions});
        this._identity = { token: value.token, player: value.player };
        if (!this._save()) throw new RankingError('STORAGE_UNAVAILABLE', '닉네임 등록 정보를 보관했어요. 기기 저장 공간을 확인한 뒤 같은 이름으로 다시 눌러 주세요.', 507);
        this._clearRegistration(pending);
        return this.getIdentity();
      })().finally(() => { this._registering = null; });
      return this._registering;
    }

    async health() { return this._request('/health', { auth: false }); }

    _validateGameplayResponse(value, gameplay) {
      // A previous server may ignore unknown query parameters and return a
      // successful legacy board. Never let it masquerade as the V2 ranking.
      if ([CAMPAIGN,COMPETITION].includes(gameplay) && (!(gameplay===COMPETITION?this.competitionRuleset:this.campaignRuleset) || value?.gameplay !== gameplay || value?.ruleset !== (gameplay===COMPETITION?this.competitionRuleset:this.campaignRuleset))) {
        throw new RankingError('RULESET_CHANGED', '앱과 서버의 메인게임 랭킹 규칙이 달라 기록을 불러오지 못했어요. 최신 버전으로 다시 열어 주세요.', 409);
      }
      return value;
    }

    async getProfile({ gameplay } = {}) {
      await this.register();
      const query = gameplay ? '?' + new URLSearchParams({gameplay,...(gameplay===COMPETITION&&this.competitionRuleset?{ruleset:this.competitionRuleset}:{})}).toString() : '';
      const playerAtRequest = this._identity?.player;
      const value = this._validateGameplayResponse(await this._request('/me' + query), gameplay);
      // A completed nickname edit owns the newer identity. A delayed profile
      // response must not replace it with the name read before that edit.
      if (value.player?.id === this._identity?.player.id && this._identity.player === playerAtRequest) { this._identity.player = value.player; this._save(IDENTITY_KEY, this._identity); }
      return value;
    }

    async checkNickname(name) {
      const value=await this._request('/nickname/check',{method:'POST',auth:false,data:{nickname:name}});
      if(value?.available!==true)throw new RankingError('INVALID_RESPONSE','닉네임 중복 여부를 확인하지 못했어요.');
      return true;
    }

    async setNickname(name) {
      if (!this._identity) return this.register(name);
      const value = await this._request('/nickname', { method: 'PATCH', data: { nickname: name } });
      if (value.player?.id !== this._identity.player.id) throw new RankingError('INVALID_RESPONSE', '닉네임을 확인하지 못했어요.');
      this._identity.player = value.player;
      if (!this._save()) throw new RankingError('STORAGE_UNAVAILABLE', '닉네임은 변경됐지만 기기에 저장하지 못했어요. 이 화면에서 저장 공간을 확인한 뒤 다시 눌러 주세요.', 507);
      return this.getIdentity();
    }

    async _waitForCompetitionUnlock(level, options, deadline) {
      const pendingBefore = () => [...this._state.pending, ...(this._state.current?.completed ? [this._state.current] : [])]
        .some(entry => competitionRun(entry.run) && entry.run.level < level);
      if (!pendingBefore()) return;
      const error = () => new RankingError('PREVIOUS_RUN_PENDING', '앞 단계의 완료 기록을 먼저 전송해야 다음 단계도 온라인 순위에 반영할 수 있어요.', 409);
      let timer, abort;
      try {
        await Promise.race([
          this.flushPending(),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(error()), Math.max(1, deadline - Date.now()));
            abort = () => reject(error());
            if (options.signal?.aborted) abort();
            else options.signal?.addEventListener('abort', abort, { once: true });
          })
        ]);
      } finally {
        clearTimeout(timer);
        if (abort) options.signal?.removeEventListener('abort', abort);
      }
      if (pendingBefore()) throw error();
    }

    async startRun(level, options = {}) {
      this._assertWritable();
      if (!Number.isInteger(level) || level < 1) throw new RankingError('INVALID_LEVEL', '단계 번호를 확인해 주세요.', 400);
      const buddyType = options.buddyType === undefined ? 0 : options.buddyType;
      if (!Number.isInteger(buddyType) || buddyType < 0 || buddyType > 5) throw new RankingError('INVALID_BUDDY', '함께할 친구를 확인해 주세요.', 400);
      const current = options.gameplay === CAMPAIGN, competition=options.gameplay===COMPETITION;
      if (options.gameplay && !['legacy', CAMPAIGN, COMPETITION].includes(options.gameplay)) throw new RankingError('INVALID_GAMEPLAY', '랭킹 게임 종류를 확인해 주세요.', 400);
      if (current && (!validLoadout(options.loadout) || options.intro !== undefined && typeof options.intro !== 'boolean' || options.intro && level !== 1)) throw new RankingError('INVALID_LOADOUT', '메인게임 시작 정보를 확인해 주세요.', 400);
      const generation = ++this._startGeneration;
      const deadline = Date.now() + (options.timeoutMs || this.timeoutMs);
      if (competition) await this._waitForCompetitionUnlock(level, options, deadline);
      if (generation !== this._startGeneration) throw new RankingError('REQUEST_SUPERSEDED', '새 플레이가 시작되어 이전 연결을 마쳤어요.');
      if (this._state.pending.length >= 20 || this._state.current?.completed) {
        this.flushPending().catch(()=>{});
        throw new RankingError('QUEUE_FULL', '보관한 온라인 기록의 제출을 기다리고 있어요. 연결을 복구하면 다시 전송하며, 새 메인게임 기록은 이 기기에 저장돼요.', 409);
      }
      await this.register(undefined, { signal: options.signal, timeoutMs: Math.max(100, deadline - Date.now()) });
      const run = await this._request('/runs', { method: 'POST', data: competition?{gameplay:COMPETITION,level,ruleset:this.competitionRuleset}:{ level, buddyType, ...(current ? {gameplay:CAMPAIGN,loadout:clone(options.loadout),intro:options.intro === true} : {}) }, signal: options.signal,
        timeoutMs: Math.max(100, deadline - Date.now()) });
      if (generation !== this._startGeneration) throw new RankingError('REQUEST_SUPERSEDED', '새 플레이가 시작되어 이전 연결을 마쳤어요.');
      if (!run?.runId || run.level !== level || !run.options || typeof run.seed !== 'string' || !run.ruleset) throw new RankingError('INVALID_RESPONSE', '플레이 정보를 확인하지 못했어요.');
      const expectedRuleset = competition?this.competitionRuleset:current ? this.campaignRuleset : this.ruleset;
      if(competition&&(!expectedRuleset||!competitionRun(run)||run.version!==3||run.levelRevision!==COMPETITION_REVISION))throw new RankingError('RULESET_CHANGED','서버의 경쟁 규칙을 확인하지 못했어요.',409);
      if (current && (!campaignRun(run) || !validLoadout(run.options.loadout) || run.levelRevision !== CAMPAIGN_REVISION)) throw new RankingError('INVALID_RESPONSE', '메인게임 규칙을 확인하지 못했어요.');
      if (expectedRuleset && run.ruleset !== expectedRuleset) throw new RankingError('RULESET_CHANGED', '앱과 서버의 퍼즐 규칙이 달라 연습 모드로 플레이해요. 최신 버전으로 다시 열어 주세요.', 409);
      if (!current && !competition && root.LumiLevels?.revision && run.levelRevision !== root.LumiLevels.revision) throw new RankingError('RULESET_CHANGED', '앱과 서버의 게임 버전이 달라 연습 모드로 플레이해요.', 409);
      if (run.options.scoringVersion !== rewards.SCORING_VERSION) throw new RankingError('RULESET_CHANGED', '앱과 서버의 점수 규칙이 달라 연습 모드로 플레이해요.', 409);
      if (current) run.version = 2;
      let checkpoint = null;
      if (competition || current || this._Game) checkpoint = stable(this.createGame(run).exportState());
      const previous = this._state.current;
      if(previous&&!previous.completed&&previous.run.gameplay!==run.gameplay&&!this.parkCurrent())throw new RankingError('STORAGE_UNAVAILABLE','이전 판을 보관하지 못했어요.',507);
      this._state.current = { run: clone(run), actions: [], checkpoint, updatedAt: Date.now() };
      if (!this._save()) {
        this._state.current = previous;
        throw new RankingError('STORAGE_UNAVAILABLE', '메인게임의 랭킹 시작 정보를 기기에 저장하지 못했어요. 저장 공간을 확인해 주세요.', 507);
      }
      return clone(run);
    }

    createGame(run) {
      const current = campaignRun(run), Game = competitionRun(run)?this._CompetitionGame:current ? this._CampaignGame : this._Game;
      if (!Game || !run?.options) throw new RankingError('INVALID_RESPONSE', '플레이 규칙을 준비하지 못했어요.');
      if (current && run.options.intro && !this._Fun?.decorateIntro) throw new RankingError('INVALID_RESPONSE', '첫 퍼즐 규칙을 준비하지 못했어요.');
      const game = new Game({...run.options,seed:this._runSeed(run)});
      if (current && run.options.intro) this._Fun.decorateIntro(game);
      return game;
    }

    _runSeed(run) { return campaignRun(run) && run.options?.intro ? this._Fun?.INTRO_SEED : run?.seed; }

    bindState(engineState) {
      try { this._assertWritable(); } catch { return false; }
      const current = this._state.current;
      if (!current || current.completed || current.actions.length || engineState?.seed !== this._runSeed(current.run)) return false;
      try {
        const checkpoint = stable(engineState);
        if (current.checkpoint && checkpoint !== current.checkpoint) return false;
        current.checkpoint = checkpoint; current.updatedAt = Date.now(); return this._save();
      } catch { return false; }
    }

    // The garden is device-owned. A bounded declaration preserves mid-round
    // harvests and item growth without trusting client-supplied scores.
    syncLoadout(loadout) {
      try { this._assertWritable(); } catch { return false; }
      const current = this._state.current;
      if (!current || current.completed || !campaignRun(current.run) || !validInventory(loadout)) return false;
      const active = clone({itemLevels:current.run.options.loadout.itemLevels,items:current.run.options.loadout.items});
      for (const action of current.actions) {
        if (action.kind === 'loadout') { active.items = clone(action.loadout.items); active.itemLevels = clone(action.loadout.itemLevels); }
        else if (action.kind === 'item' && action.itemId !== 'trap-tool') active.items[action.itemId]--;
      }
      if (stable(active) === stable(loadout)) return this._storageAvailable || this._save();
      if (current.actions.length >= MAX_CAMPAIGN_ACTIONS - 1) return false;
      this._state.current = {...current,actions:[...current.actions,{kind:'loadout',loadout:clone(loadout)}],updatedAt:Date.now()};
      if (this._save()) return true;
      this._state.current = current;
      return false;
    }

    commitAction(action, engineState) {
      try { this._assertWritable(); } catch { return false; }
      const current = this._state.current, isCampaign = currentRun(current?.run);
      if (!current || current.completed || !validRunAction(action,current.run) || action.kind === 'loadout' || engineState?.seed !== this._runSeed(current.run) || current.actions.length >= (isCampaign ? MAX_CAMPAIGN_ACTIONS : 128)) return false;
      try {
        const next = { ...current, actions: [...current.actions, clone(action)], checkpoint: stable(engineState), updatedAt: Date.now() };
        this._state.current = next;
        return this._save();
      } catch { return false; }
    }

    restoreRun(engineState) {
      if(!this._identity)return null;
      const checkpoint=stable(engineState),entries=[this._state.current,...this._state.suspended];
      for(const current of entries){
        if(!current?.checkpoint||current.completed||current.run.player?.id!==this._identity.player.id)continue;
        const expected=competitionRun(current.run)?this.competitionRuleset:campaignRun(current.run)?this.campaignRuleset:this.ruleset;
        const compatible=competitionRun(current.run)?this.competitionRulesets.includes(current.run.ruleset):!expected||current.run.ruleset===expected;
        if(!compatible||current.run.options?.scoringVersion!==rewards.SCORING_VERSION)continue;
        if(checkpoint===current.checkpoint)return clone(current.run);
      }
      return null;
    }
    parkCurrent(){
      try{this._assertWritable();}catch{return false;}
      const current=this._state.current;if(!current||current.completed)return true;
      if(this._state.suspended.some(e=>e.run.runId===current.run.runId)){this._state.current=null;return this._save();}
      if(this._state.suspended.length>=4)return false;
      this._state.suspended.push(current);this._state.current=null;
      if(this._save())return true;
      this._state.suspended.pop();this._state.current=current;return false;
    }
    resumeRun(engineState){
      try{this._assertWritable();}catch{return null;}
      const run=this.restoreRun(engineState);if(!run)return null;
      if(this._state.current?.run.runId===run.runId)return run;
      if(this._state.current?.completed)return null;
      const index=this._state.suspended.findIndex(e=>e.run.runId===run.runId);if(index<0)return null;
      const previous=this._state.current,previousSuspended=this._state.suspended.slice();
      const entry=this._state.suspended.splice(index,1)[0];
      if(previous&&!this._state.suspended.some(e=>e.run.runId===previous.run.runId))this._state.suspended.push(previous);
      this._state.current=entry;
      if(this._save())return run;
      this._state.current=previous;this._state.suspended=previousSuspended;return null;
    }

    abandonRun() {
      try { this._assertWritable(); } catch { return false; }
      this._startGeneration++;
      if (!this._state.current?.completed) this._state.current = null;
      return this._save();
    }

    async leaderboard({ scope = 'campaign', period = 'all', level = 1, gameplay, publicRead = false, limit, offset = 0, signal } = {}) {
      const query = new URLSearchParams({ scope, period, level: String(level), ...(gameplay ? {gameplay} : {}),...(gameplay===COMPETITION&&this.competitionRuleset?{ruleset:this.competitionRuleset}:{}) });
      if (limit !== undefined) {
        query.set('limit', String(limit));
        query.set('offset', String(offset));
      }
      const route='/leaderboard?'+query.toString();
      // Public reads never require a new identity. Preserve a rejected credential
      // and its journal; only the explicit nickname form can reconnect it.
      const anonymous=publicRead&&(!this._identity||this.getRecoveryState().required);
      try{return this._validateGameplayResponse(await this._request(route,{auth:!anonymous,signal}),gameplay);}
      catch(error){if(publicRead&&!anonymous&&error.authRequired)return this._validateGameplayResponse(await this._request(route,{auth:false,signal}),gameplay);throw error;}
    }

    async claimWeekly(goalId, buddyType, weekKey) {
      this._assertWritable();
      if (!rewards.WEEKLY_GOALS.some(goal => goal.id === goalId) || !Number.isInteger(buddyType) || buddyType < 0 || buddyType > 5 || !/^\d{4}-\d{2}-\d{2}$/.test(weekKey)) {
        throw new RankingError('INVALID_CLAIM', '받을 친구와 주간 목표를 확인해 주세요.', 400);
      }
      await this.register();
      return this._request('/weekly/claim', { method: 'POST', data: { goalId, buddyType, weekKey } });
    }

    async finishRun() {
      this._assertWritable();
      const current = this._state.current;
      if (!current) return { queued: false, result: null, error: { code: 'NO_RANKED_RUN', message: '이번 플레이는 연습 모드예요.' } };
      const runId = current.run.runId;
      if (!this._state.pending.some(item => item.run.runId === runId)) {
        if (this._state.pending.length >= 20) {
          // Keep the completed current run as a bounded overflow slot. It cannot
          // be abandoned/replaced and flushPending promotes it when room opens.
          current.completed = true;
          const durable = this._save();
          return { queued: durable, memoryPending: !durable, overflow: true, result: null,
            ...(!durable ? { error: { code: 'STORAGE_UNAVAILABLE', message: '기기 저장이 차단되어 이번 완료를 보관하지 못했어요. 앱을 닫기 전에 연결을 복구해 주세요.' } } : {}) };
        }
        this._state.pending.push({ run: current.run, actions: current.actions, queuedAt: Date.now() });
      }
      // Moving current -> pending is ONE storage write before any asynchronous request.
      this._state.current = null;
      const durable = this._save() && this._storageAvailable;
      const report = await this.flushPending();
      const result = report.submitted.find(item => item.runId === runId) || (this._state.lastResult?.runId === runId ? this._state.lastResult : null);
      const rejection = report.rejected.find(item => item.runId === runId);
      const deferred = report.deferred.find(item => item.runId === runId);
      const pending = this._state.pending.some(item => item.run.runId === runId);
      if (pending && !durable) return { queued: false, memoryPending: true, result: clone(result),
        error: { code: 'STORAGE_UNAVAILABLE', message: '기기 저장이 차단되어 기록을 보관하지 못했어요. 앱을 닫기 전에 연결을 복구해야 등록할 수 있어요.' } };
      return { queued: pending, result: clone(result),
        ...(rejection || deferred ? { error: { code: (rejection || deferred).code, message: (rejection || deferred).message } } : {}) };
    }

    async flushPending() {
      if (!this._flushing) this._flushing = this._flush().finally(() => { this._flushing = null; });
      return this._flushing;
    }

    async _flush() {
      this._assertWritable();
      const report = { submitted: [], rejected: [], deferred: [], remaining: this.pendingCount, offline: false, authRequired: false };
      if (!this._identity && this.pendingCount) { report.offline = true; return report; }
      const accountGeneration = this._accountGeneration;
      const promote = () => {
        const current = this._state.current;
        if (current?.completed && this._state.pending.length < 20) {
          if (!this._state.pending.some(item => item.run.runId === current.run.runId)) this._state.pending.push({ run: current.run, actions: current.actions, queuedAt: Date.now() });
          this._state.current = null; this._save();
        }
      };
      promote();
      const visited = new Set();
      for (let count = 0; count < 21; count++) {
        const pending = this._state.pending.find(item => !visited.has(item.run.runId));
        if (!pending || accountGeneration !== this._accountGeneration) break;
        visited.add(pending.run.runId);
        try {
          if (pending.run.player?.id && pending.run.player.id !== this._identity.player.id) throw new RankingError('ACCOUNT_CHANGED', '이전 계정의 기록을 다른 계정으로 등록하지 않아요.', 409);
          const result = await this._request('/finish', { method: 'POST', data: { runId: pending.run.runId, actions: pending.actions } });
          if (result.runId !== pending.run.runId || result.verified !== true || !Number.isInteger(result.score)) throw new RankingError('INVALID_RESPONSE', '랭킹 등록 결과를 확인하지 못했어요.');
          this._state.pending = this._state.pending.filter(item => item.run.runId !== pending.run.runId);
          this._state.lastResult = result; this._save(); report.submitted.push(clone(result));
          promote();
        } catch (error) {
          if (accountGeneration !== this._accountGeneration || ['ACCOUNT_CHANGED', 'STORAGE_CONFLICT', 'SESSION_NOT_OWNER'].includes(error.code)) break;
          if (error.authRequired) { report.authRequired = true; break; }
          if (error.retryable !== false) { report.offline = true; break; }
          if (currentRun(pending.run)) {
            // During rollback an older server may reject V2 actions before it
            // even reaches its ruleset check. Keep the original queued trace
            // unless the rejecting server can attest this exact V2 ruleset.
            let defer = error.code === 'RULESET_CHANGED', capabilityUnavailable = false;
            if (!defer && [404, 409, 422].includes(error.status)) {
              try {
                const health=await this.health();
                defer=competitionRun(pending.run)
                  ? !(this.competitionRulesets.includes(pending.run.ruleset) && (health?.competitionRuleset===pending.run.ruleset || Array.isArray(health?.competitionRulesets)&&health.competitionRulesets.includes(pending.run.ruleset)))
                  : health?.campaignRuleset!==pending.run.ruleset;
              }
              catch { defer = true; capabilityUnavailable = true; }
            }
            if (accountGeneration !== this._accountGeneration) break;
            if (defer) {
              report.deferred.push({runId:pending.run.runId,code:'RULESET_CHANGED',
                message:'서버가 이 메인게임 규칙을 확인할 수 없어 기록을 보관했어요. 연결이 맞으면 다시 전송해요.'});
              report.offline = true;
              if (capabilityUnavailable) break;
              // A deferred V2 record must not block compatible legacy records.
              continue;
            }
          }
          this._state.pending = this._state.pending.filter(item => item.run.runId !== pending.run.runId);
          this._state.rejected = [...this._state.rejected.filter(item => item.runId !== pending.run.runId), {
            runId: pending.run.runId, level: pending.run.level, ruleset: pending.run.ruleset,
            code: error.code, message: error.message, rejectedAt: Date.now()
          }].slice(-20);
          this._save(); report.rejected.push({ runId: pending.run.runId, code: error.code, message: error.message });
          promote();
        }
      }
      report.remaining = this.pendingCount;
      return report;
    }

    async reconnectIdentity({ confirmed = false, nickname = '', allowSameName = false } = {}) {
      if (!confirmed) throw new RankingError('CONFIRM_RECONNECT', '기존 리그 기록을 따로 보관하고 새 리그 계정을 시작할지 확인해 주세요.', 409);
      const newName=String(nickname).normalize('NFKC').trim().replace(/ +/g,' ');
      if (Array.from(newName).length<2||Array.from(newName).length>16||(!allowSameName&&newName.toLowerCase()===this._identity?.player?.nickname?.normalize('NFKC').toLowerCase())) throw new RankingError('INVALID_NICKNAME','기존 계정과 다른 닉네임을 2~16자로 입력해 주세요.',400);
      if (this._reconnecting) return this._reconnecting;
      this._assertWritable();
      if (!this.getRecoveryState().required) throw new RankingError('RECONNECT_NOT_REQUIRED', '현재 리그 계정은 다시 연결할 필요가 없어요.', 409);
      this._startGeneration++; this._accountGeneration++;
      this._reconnecting = (async () => {
        const oldPlayerId = this._identity.player.id;
        const {value,pending}=await this._registerDurably(newName,{purpose:'reconnect',fromPlayerId:oldPlayerId});
        if (!validIdentity({ token: value.token, player: value.player })) throw new RankingError('INVALID_RESPONSE', '새 리그 계정을 확인하지 못했어요.');
        this._assertWritable();
        if (this._identity.player.id !== oldPlayerId) throw new RankingError('ACCOUNT_CHANGED', '계정이 바뀌어 연결을 다시 확인해 주세요.', 409);
        const archivedCount = this.pendingCount;
        const archiveKey = ARCHIVE_PREFIX + oldPlayerId + '.' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
        const identity = { token: value.token, player: value.player };
        const next = { version: 1, identity, current: null, pending: [], suspended: [], lastResult: null, rejected: [], authError: null,
          archives: [...this._state.archives, { key: archiveKey, playerId: oldPlayerId, pendingCount: archivedCount, createdAt: Date.now() }] };
        try {
          if (!this._storage) throw new Error('No storage');
          this._storage.setItem(archiveKey, JSON.stringify({ version: 1, identity: this._identity, state: this._state }));
          const serialized = JSON.stringify(next);
          this._storage.setItem(STATE_KEY, serialized);
          this._baselines.set(STATE_KEY, serialized);
        } catch {
          this._storageAvailable = false;
          throw new RankingError('STORAGE_UNAVAILABLE', '기존 계정 기록을 안전하게 보관하지 못해 계정을 바꾸지 않았어요. 저장 공간을 확인해 주세요.');
        }
        this._identity = identity; this._state = next; this._storageAvailable = true;
        this._save();this._clearRegistration(pending);
        return { player: this.getIdentity(), archivedPlayerId: oldPlayerId, archivedCount };
      })().finally(() => { this._reconnecting = null; });
      return this._reconnecting;
    }
  }

  root.LumiRanking = LumiRanking;
  root.LumiRankingError = RankingError;
  if (typeof module !== 'undefined' && module.exports) module.exports = { LumiRanking, RankingError, apiBase, stable };
})(typeof window !== 'undefined' ? window : globalThis);

