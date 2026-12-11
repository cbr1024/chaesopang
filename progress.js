/* Lumi Garden — local progress, one atomic save, no network or telemetry. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(root, node ? require('./engine.js') : root.LumiEngine, node ? require('./levels.js') : root.LumiLevels, node ? require('./rewards.js') : root.LumiRewards, node ? require('./journey.js') : root.LumiJourney, node ? require('./garden-economy.js') : root.LumiGarden, node ? require('./engine-v2.js') : root.LumiEngineV2, node ? require('./levels-v2.js') : root.LumiLevelsV2, node ? require('./wardrobe.js') : root.LumiWardrobe, node ? require('./levels-fun.js') : root.LumiLevelsFun, node ? require('./fun-loop.js') : root.LumiFun, node ? require('./cultivation.js') : root.LumiCultivation, node ? require('./duel.js') : root.LumiDuel, node ? require('./competition-progress.js') : root.LumiCompetitionProgress);
  if (node) module.exports = api;
  if (root) root.LumiProgress = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root, engine, initialLevels, rewards, journey, garden, engineV2, levelsV2, wardrobe, levelsFun, fun, cultivation, duelApi, competition) {
  'use strict';

  const KEY = 'lumi-garden-v3';
  const PREVIOUS_KEY = 'lumi-garden-v2';
  const LEGACY_KEY = 'lumi-garden-best';
  const RESTORE_KEY = 'lumi.backup.transaction.v1';
  // Keep the device key, but advance its envelope so a cached V3 client
  // enters its existing read-only future-version guard instead of deleting
  // competition fields it does not recognize during an automatic save.
  const VERSION = 4;
  const supportsEnvelopeVersion = version => version === 3 || version === VERSION;
  const LIMITS = Object.freeze({ score: 1000000000, collected: 10000000, combo: 65, attempts: 100000 });
  const BONDS = rewards.BONDS;

  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const levelCount = () => (initialLevels || root.LumiLevels)?.length || 50;
  const validInt = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
  const boundedInt = (value, fallback, min, max) => typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value))) : fallback;
  const vector = (value, length, maximum) => Array.from({ length }, (_, i) => boundedInt(Array.isArray(value) ? value[i] : undefined, 0, 0, maximum));
  const freezeTree = value => {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const child of Object.values(value)) freezeTree(child);
      Object.freeze(value);
    }
    return value;
  };

  function defaults() {
    const count = levelCount();
    return {
      profile: {
        unlocked: 1, stars: Array(count).fill(0), bestScores: Array(count).fill(0),
        totalCollected: Array(6).fill(0), selectedBuddy: 0, maxCombo: 0,
        buddyClearXp: Array(6).fill(0), verifiedBuddyXp: Array(6).fill(0), verifiedBuddyPlayerId: null,
        buddyMemoryLevels: Array(6).fill(1),
        seenSpecials: { row: false, col: false, bomb: false, rainbow: false },
        storySeen: { prologue: false, openings: Array(5).fill(false), endings: Array(5).fill(false) },
        journey: journey.normalizeProfile(), garden: {version:garden.VERSION,owned:[],equipped:{}}, wardrobe: {version:wardrobe.VERSION,equipped:Array(6).fill(null),greetings:Array(6).fill(null)}, 
        cultivation:cultivation.create(), competition:competition.defaults(), duel:null, daily:fun.normalize(null), attempts: Array(count).fill(0), hasSeenTutorial: false, bestScore: 0
      },
      settings: { music: true, sfx: true, haptics: true, volume: 0.45 },
      session: null
    };
  }

  function matchesLevel(game, saved, level) {
    const isV2=saved?.version===engineV2.STATE_VERSION;
    const levels = isV2?(saved.rulesRevision===engineV2.CULTIVATION_REVISION?levelsFun:saved.rulesRevision===engineV2.FUN_REVISION?(levelsFun.legacy||levelsFun):levelsV2):(initialLevels || root.LumiLevels);
    const definition = Array.isArray(levels) ? levels.find(item => item.id === level) : null;
    if (!definition) return false;
    if (game.rows !== 6 || game.cols !== 6 || game.types !== 6 || game.requireScore !== false || game.initialMoves !== definition.moves || game.target !== definition.target) return false;
    const goalKey = goals => goals.map(goal => `${goal.type}:${goal.target}`).sort().join('|');
    if (goalKey(game.objectives) !== goalKey(definition.objectives)) return false;
    const expectedBuds = Array.from({ length: 6 }, () => Array(6).fill(0));
    for (const bud of definition.buds) expectedBuds[bud.r][bud.c] = bud.hp;
    if(JSON.stringify(saved.initialBuds)!==JSON.stringify(expectedBuds))return false;
    const hasDelivery=[engineV2.FUN_REVISION,engineV2.CULTIVATION_REVISION].includes(saved.rulesRevision);
    return !isV2 || saved.rulesRevision===definition.rulesRevision && JSON.stringify(saved.initialTerrain)===JSON.stringify(engineV2.normalizeTerrain(definition.terrain,6,6)) && (!hasDelivery || JSON.stringify(saved.initialDelivery)===JSON.stringify(engineV2.normalizeDelivery(definition.delivery,6,6,true))) && (saved.rulesRevision!==engineV2.CULTIVATION_REVISION || JSON.stringify(saved.initialTraps)===JSON.stringify(engineV2.normalizeTraps(definition.traps,6,6)));
  }

  function normalizeSession(value, profile) {
    if (!record(value) || !validInt(value.level, 1, levelCount()) || value.level > profile.unlocked ||
        !validInt(value.shuffles, 0, 2) || !validInt(value.blasts, 0, 2) || !validInt(value.maxCombo, 0, LIMITS.combo)) return null;
    const api = value.game?.version===engineV2.STATE_VERSION?engineV2:(engine || root.LumiEngine);
    if (!api || !api.Game || typeof api.Game.fromState !== 'function') return null;
    try {
      const game = api.Game.fromState(value.game);
      if (game.won || game.over || !matchesLevel(game, value.game, value.level)) return null;
      // Save consumers receive an immutable game payload, independent of both
      // their input and the store's memory. Their live Game is restored separately.
      return {
        level: value.level, game: freezeTree(game.exportState()),
        shuffles: value.shuffles, blasts: value.blasts, maxCombo: value.maxCombo,
        ...(typeof value.cultivationRunId==='string' && /^[A-Za-z0-9:_-]{1,120}$/.test(value.cultivationRunId) ? {cultivationRunId:value.cultivationRunId} : {}),
        // Preserve the exact old session shape until the new observer exists.
        // Old runs do not acquire invented evidence for unseen past actions.
        ...(value.journey === undefined ? {} : { journey: freezeTree(journey.createRun(value.level, value.journey)) })
      };
    } catch (_) {
      return null;
    }
  }

  function normalize(data,options={}) {
    const output = defaults();
    if (!record(data) || data.version !== undefined && !supportsEnvelopeVersion(data.version) && data.version !== 2) return output;
    const source = record(data.profile) ? data.profile : {};
    const profile = output.profile;
    const count = levelCount(), previous = data.version === 2;
    const oldLimit = previous ? Math.min(12, count) : count;
    profile.unlocked = boundedInt(source.unlocked, 1, 1, oldLimit);
    profile.stars = vector(vector(source.stars, oldLimit, 3), count, 3);
    profile.bestScores = vector(vector(source.bestScores, oldLimit, LIMITS.score), count, LIMITS.score);
    profile.totalCollected = vector(source.totalCollected, 6, LIMITS.collected);
    profile.buddyClearXp = vector(source.buddyClearXp, 6, LIMITS.collected);
    profile.verifiedBuddyPlayerId = typeof source.verifiedBuddyPlayerId === 'string' && /^player_[A-Za-z0-9_-]{16}$/.test(source.verifiedBuddyPlayerId) ? source.verifiedBuddyPlayerId : null;
    profile.verifiedBuddyXp = profile.verifiedBuddyPlayerId ? vector(source.verifiedBuddyXp, 6, LIMITS.collected) : Array(6).fill(0);
    profile.buddyMemoryLevels = Array.from({ length: 6 }, (_, type) => {
      const saved = Array.isArray(source.buddyMemoryLevels) ? source.buddyMemoryLevels[type] : undefined;
      return validInt(saved, 1, 5) ? saved : 1;
    });
    rememberMemories(profile);
    profile.wardrobe=wardrobe.normalize(source.wardrobe,profile);
    profile.daily=fun.normalize(source.daily);
    profile.cultivation=cultivation.normalize(source.cultivation);
    profile.duel=duelApi.normalize(source.duel);
    profile.competition=competition.normalize(source.competition,{reuseRecords:options.reuseCompetitionRecords===true});
    // The active-play deadline stays outside the engine's strict board schema.
    if(record(source.playTimes)){
      const entries=['campaign','competition','daily','duel'].flatMap(mode=>{
        const time=source.playTimes[mode];
        return record(time)&&typeof time.key==='string'&&/^[A-Za-z0-9:_-]{1,160}$/.test(time.key)&&validInt(time.elapsedMs,0,604800000)
          ?[[mode,{key:time.key,elapsedMs:time.elapsedMs,...(validInt(time.limitMs,1,604800000)?{limitMs:time.limitMs}:{})}]]:[];
      });
      if(entries.length)profile.playTimes=Object.fromEntries(entries);
    }
    const seen = record(source.seenSpecials) ? source.seenSpecials : {};
    profile.seenSpecials = Object.fromEntries(['row','col','bomb','rainbow'].map(kind => [kind, seen[kind] === true]));
    // V5 story flags are optional presentation data. Existing V2/V3 saves,
    // character type slots, live sessions and ranking identities stay intact.
    const story = record(source.storySeen) ? source.storySeen : {};
    profile.storySeen = {
      prologue: story.prologue === true,
      openings: Array.from({ length: 5 }, (_, i) => Array.isArray(story.openings) && story.openings[i] === true),
      endings: Array.from({ length: 5 }, (_, i) => Array.isArray(story.endings) && story.endings[i] === true)
    };
    profile.journey = journey.normalizeProfile(source.journey, profile);
    profile.garden = garden.normalize(source.garden, profile);
    profile.selectedBuddy = boundedInt(source.selectedBuddy, 0, 0, 5);
    profile.maxCombo = boundedInt(source.maxCombo, 0, 0, LIMITS.combo);
    profile.attempts = vector(vector(source.attempts, oldLimit, LIMITS.attempts), count, LIMITS.attempts);
    // V2 could not represent an unlocked level 13. Completing its last garden
    // carries that earned unlock into the expanded collection.
    if (previous && count > 12 && profile.stars[11] > 0) profile.unlocked = Math.max(profile.unlocked, 13);
    profile.hasSeenTutorial = source.hasSeenTutorial === true;
    profile.bestScore = Math.max(boundedInt(source.bestScore, 0, 0, LIMITS.score), ...profile.bestScores);
    const settings = record(data.settings) ? data.settings : {};
    output.settings.music = typeof settings.music === 'boolean' ? settings.music : true;
    output.settings.sfx = typeof settings.sfx === 'boolean' ? settings.sfx : true;
    output.settings.haptics = typeof settings.haptics === 'boolean' ? settings.haptics : true;
    output.settings.volume = typeof settings.volume === 'number' && Number.isFinite(settings.volume) ? Math.max(0, Math.min(1, settings.volume)) : 0.45;
    output.session = previous && data.session?.level > 12 ? null : normalizeSession(data.session, profile);
    return output;
  }

  function bond(total) {
    const count = boundedInt(total, 0, 0, LIMITS.collected);
    let index = 0;
    while (index + 1 < BONDS.length && count >= BONDS[index + 1].at) index++;
    const current = BONDS[index];
    const next = BONDS[index + 1]?.at ?? null;
    return {
      level: index + 1, label: current.label, next,
      progress: next === null ? 1 : (count - current.at) / (next - current.at)
    };
  }

  function buddyTotal(profile, type, verified = false) {
    if (!record(profile) || !validInt(type, 0, 5)) return 0;
    if (verified) return boundedInt(profile.verifiedBuddyXp?.[type], 0, 0, LIMITS.collected);
    return Math.max(boundedInt(profile.verifiedBuddyXp?.[type], 0, 0, LIMITS.collected), Math.min(LIMITS.collected,
      boundedInt(profile.totalCollected?.[type], 0, 0, LIMITS.collected) + boundedInt(profile.buddyClearXp?.[type], 0, 0, LIMITS.collected)));
  }

  // Stories are cosmetic keepsakes. A new league identity may reset its own
  // verified perks, but must never lock a story this device already earned.
  function memoryLevel(profile, type) {
    if (!record(profile) || !validInt(type, 0, 5)) return 1;
    const saved = Array.isArray(profile.buddyMemoryLevels) ? profile.buddyMemoryLevels[type] : undefined;
    return Math.max(validInt(saved, 1, 5) ? saved : 1, rewards.bond(buddyTotal(profile, type)).level);
  }

  function rememberMemories(profile) {
    if (!record(profile)) return Array(6).fill(1);
    profile.buddyMemoryLevels = Array.from({ length: 6 }, (_, type) => memoryLevel(profile, type));
    return profile.buddyMemoryLevels;
  }

  // Verified XP is a cache for presentation, never an input accepted by the
  // ranking server. Older asynchronous responses cannot undo newer rewards.
  function applyCompanions(profile, companions) {
    if (!record(profile) || !record(companions) || typeof companions.playerId !== 'string' || !/^player_[A-Za-z0-9_-]{16}$/.test(companions.playerId) ||
        !Array.isArray(companions.xp) || companions.xp.length !== 6 || !companions.xp.every(value => validInt(value, 0, LIMITS.collected))) return false;
    const samePlayer = profile.verifiedBuddyPlayerId === companions.playerId;
    rememberMemories(profile);
    const previous = samePlayer ? vector(profile.verifiedBuddyXp, 6, LIMITS.collected) : Array(6).fill(0);
    profile.verifiedBuddyPlayerId = companions.playerId;
    profile.verifiedBuddyXp = companions.xp.map((value, type) => Math.max(previous[type], value));
    rememberMemories(profile);
    return true;
  }

  // A completion receipt is immutable. Its delayed weekly snapshot must not
  // undo a reward claim or replace the current week after a rollover.
  function mergeWeekly(current, incoming) {
    const valid = value => record(value) && /^\d{4}-\d{2}-\d{2}$/.test(value.weekKey) && validInt(value.clears, 0, Number.MAX_SAFE_INTEGER) && Array.isArray(value.goals);
    const copy = value => value ? { ...value, goals: value.goals.map(goal => ({ ...goal, reward: { ...goal.reward } })) } : null;
    if (!valid(incoming)) return valid(current) ? copy(current) : null;
    if (!valid(current) || incoming.weekKey > current.weekKey) return copy(incoming);
    if (incoming.weekKey < current.weekKey) return copy(current);
    const previous = new Map(current.goals.map(goal => [goal.id, goal]));
    const merged = copy(incoming);
    merged.clears = Math.max(current.clears, incoming.clears);
    merged.goals = incoming.goals.map(goal => {
      const before = previous.get(goal.id);
      if (!before) return { ...goal, reward: { ...goal.reward } };
      const claimed = before.claimed || goal.claimed;
      const claim = before.claimed ? before : goal;
      return { ...goal, reward: { ...goal.reward }, progress: Math.max(before.progress || 0, goal.progress || 0),
        ready: before.ready || goal.ready, claimed: !!claimed,
        claimedBuddyType: claimed ? claim.claimedBuddyType : null, claimedAt: claimed ? claim.claimedAt : null };
    });
    return merged;
  }


  // A valid envelope may still contain a newer game or a damaged subtree.
  // Inspect versions before any normalizer can turn that state into defaults.
  function hasUnsupportedNestedVersion(data) {
    const source = data.profile || {};
    const versioned = [[source.journey, journey.VERSION], [source.garden, garden.VERSION],
      [source.wardrobe, wardrobe.VERSION], [source.cultivation, cultivation.VERSION],
      [source.competition, competition.VERSION], [source.daily, fun.VERSION], [source.duel, duelApi.VERSION], [data.session?.journey, journey.VERSION]];
    if (versioned.some(([value, version]) => record(value) && Number.isSafeInteger(value.version) && value.version > version)) return true;
    if(competition.hasFutureCodec(source.competition))return true;
    if (record(source.playTimes) && source.playTimes.version !== undefined) return true;
    const competitionGame=source.competition?.session?.game;
    if(record(competitionGame)&&(competitionGame.version>competition.STATE_VERSION||typeof competitionGame.rulesRevision==='string'&&competitionGame.rulesRevision!==competition.REVISION||competitionGame.scoringVersion>rewards.SCORING_VERSION||
      typeof competitionGame.layoutRevision==='string'&&!(root.LumiCompetitionEngine?.LAYOUT_REVISIONS||['competition-v2','competition-v3']).includes(competitionGame.layoutRevision)))return true;
    const games = [data.session?.game, source.daily?.active?.game, source.duel?.playerGame, source.duel?.opponentGame];
    return games.some(game => record(game) && (
      Number.isSafeInteger(game.version) && game.version > engineV2.STATE_VERSION ||
      Number.isSafeInteger(game.scoringVersion) && game.scoringVersion > rewards.SCORING_VERSION ||
      game.version === engineV2.STATE_VERSION && typeof game.rulesRevision === 'string' &&
        ![engineV2.REVISION, engineV2.FUN_REVISION, engineV2.CULTIVATION_REVISION].includes(game.rulesRevision)));
  }

  function losesStoredValue(source, normalized, path = '') {
    if (source === normalized) return false;
    // These fields are derived maxima/cursors. Filling their old, valid lower
    // value is an ordinary migration, not evidence of damaged storage.
    const growing = /^(profile\.(bestScore|unlocked)|profile\.buddyMemoryLevels\.\d+|profile\.cultivation\.(nextPlantId|stats\.(clears|harvests|planted)))$/.test(path);
    const minimum = path === 'profile.unlocked' || path === 'profile.cultivation.nextPlantId' || path.startsWith('profile.buddyMemoryLevels.') ? 1 : 0;
    if (growing && Number.isSafeInteger(source) && source >= minimum && Number.isSafeInteger(normalized) && normalized >= source) return false;
    if (/^profile\.cultivation\.clearedLevels\.\d+$/.test(path) && source === false && normalized === true) return false;
    if (Array.isArray(source)) return !Array.isArray(normalized) || source.some((value, i) =>
      i >= normalized.length || losesStoredValue(value, normalized[i], path + '.' + i));
    if (record(source)) return !record(normalized) || Object.keys(source).some(key =>
      !Object.prototype.hasOwnProperty.call(normalized, key) || losesStoredValue(source[key], normalized[key], path ? path + '.' + key : key));
    return true;
  }

  function hasDamagedNestedValue(data, normalized, previous = false) {
    // Optional fields absent from older versions acquire defaults normally.
    // A valid V2 board whose authored level changed is an existing documented
    // migration; malformed boards and newer schemas remain protected above.
    let migratedOldSession = false;
    const session = data.session;
    if (previous && normalized.session === null && record(session) &&
        validInt(session.level, 1, 12) && validInt(session.shuffles, 0, 2) &&
        validInt(session.blasts, 0, 2) && validInt(session.maxCombo, 0, LIMITS.combo)) {
      try { engine.Game.fromState(session.game); migratedOldSession = true; } catch { /* Damaged old state still needs preservation. */ }
    }
    const profileKeys = [...new Set([...Object.keys(defaults().profile), ...Object.keys(data.profile), 'playTimes'])];
    const optional = new Set(['journey', 'garden', 'wardrobe', 'cultivation', 'daily', 'playTimes', 'competition']);
    return profileKeys.some(key => Object.prototype.hasOwnProperty.call(data.profile, key) && !(optional.has(key) && data.profile[key] == null) &&
      (key==='competition'&&data.profile[key]?.recordsPacked!==undefined
        ? competition.comparisonValue(data.profile[key],normalized.profile[key])===null||losesStoredValue(competition.comparisonValue(data.profile[key],normalized.profile[key]),normalized.profile[key],'profile.'+key)
        : losesStoredValue(data.profile[key], normalized.profile[key], 'profile.' + key))) ||
      data.settings != null && losesStoredValue(data.settings, normalized.settings, 'settings') ||
      session != null && !migratedOldSession && losesStoredValue(session, normalized.session, 'session');
  }

  // Backup validation is read-only. Optional fields absent from an older
  // profile acquire defaults, while damaged or future fields are never
  // silently normalized away during an explicit account restore.
  function inspectEnvelope(data) {
    if(!record(data)||!supportsEnvelopeVersion(data.version)||!record(data.profile)||!record(data.settings)||
       Object.keys(data).some(key=>!['version','profile','settings','session'].includes(key)))return {valid:false,unsupported:record(data)&&data.version>VERSION};
    if(hasUnsupportedNestedVersion(data))return {valid:false,unsupported:true};
    try {const normalized=normalize(data);return {valid:!hasDamagedNestedValue(data,normalized),unsupported:false,normalized};}
    catch {return {valid:false,unsupported:false};}
  }

  function validateGameSnapshot(saved,gameplay) {
    if(!record(saved))throw new TypeError('Invalid game checkpoint');
    const competitionGame=gameplay===competition.REVISION;
    const campaignGame=gameplay==='campaign-v2';
    if(competitionGame)return competition.restoreGame(saved).exportState();
    if(gameplay!==undefined&&gameplay!==null&&!['legacy','campaign-v2'].includes(gameplay))throw new TypeError('Unsupported checkpoint rules');
    if(campaignGame)return engineV2.Game.fromState(saved).exportState();
    return engine.Game.fromState(saved).exportState();
  }

  /** Inject a Storage-like object for isolated tests or other local containers. */
  function createStore(storage, options = {}) {
    const useBrowserStorage = arguments.length === 0;
    let memory = null;
    let memoryIsNewer = false;
    let baseline = null, baselineKnown = false, loadAttempted = false, lastError = null;
    const clearRecovery = () => ({ blocked: false, kind: null, preserved: false, archiveKey: null });
    let recovery = clearRecovery();
    const canWrite = () => {
      const guard = options.writeGuard || root.LumiSession?.current;
      return !guard || (typeof guard === 'function' ? guard() : guard.canWrite());
    };
    const conflict = code => {
      lastError = code;
      memoryIsNewer = false;
      options.onConflict?.(code);
      if (typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
        root.dispatchEvent(new root.CustomEvent('lumi:storage-conflict', { detail: { code, source: 'progress' } }));
      }
      return false;
    };
    const resolveStorage = () => {
      const current = useBrowserStorage ? root.localStorage : storage;
      if (!current || typeof current.getItem !== 'function' || typeof current.setItem !== 'function') throw new Error('Local storage unavailable');
      return current;
    };
    const fromMemory = () => memory === null ? defaults() : normalize(JSON.parse(memory));
    const serialize = data => JSON.stringify({ version: VERSION, profile: {...data.profile,competition:competition.forStorage(data.profile.competition)}, settings: data.settings, session: data.session });
    const isPendingRestore = current => current.getItem(RESTORE_KEY) != null;
    const recoveryError = () => recovery.kind === 'unsupported' ? 'STORAGE_VERSION_UNSUPPORTED'
      : recovery.kind === 'restore-pending' ? 'RESTORE_PENDING'
      : recovery.kind === 'unavailable' ? 'STORAGE_UNAVAILABLE' : 'STORAGE_RECOVERY_REQUIRED';

    // A corrupt save is evidence, not an empty account. Keep the exact bytes in
    // a separate key before a new default save can replace the active envelope.
    // Stable names make repeated loads idempotent; collisions never overwrite
    // an earlier recovery record. Normal saves still use one atomic setItem.
    function preserveCorrupt(current, raw, sourceKey) {
      if (sourceKey !== KEY) return sourceKey; // Old migration sources are never written.
      if (!canWrite()) throw Error('Session is not writable');
      let hash = 2166136261;
      for (let i = 0; i < raw.length; i++) hash = Math.imul(hash ^ raw.charCodeAt(i), 16777619) >>> 0;
      const prefix = KEY + '.recovery.v1.' + hash.toString(16) + '.' + raw.length;
      for (let suffix = 0; suffix < 100; suffix++) {
        const archiveKey = prefix + (suffix ? '.' + suffix : '');
        const previous = current.getItem(archiveKey);
        if (previous === raw) return archiveKey;
        if (previous != null) continue;
        current.setItem(archiveKey, raw);
        if (current.getItem(archiveKey) !== raw) throw Error('Recovery record was not saved');
        return archiveKey;
      }
      throw Error('Recovery record unavailable');
    }
    function readEnvelope(current, raw, sourceKey) {
      let parsed;
      try { parsed = JSON.parse(raw); } catch { parsed = null; }
      const supportedVersion = record(parsed) && (parsed.version === undefined || parsed.version === 2 || sourceKey === KEY && supportsEnvelopeVersion(parsed.version));
      if (record(parsed) && parsed.version !== undefined && !supportedVersion) {
        recovery = { blocked: true, kind: 'unsupported', preserved: true, archiveKey: sourceKey };
        lastError = recoveryError();
        return defaults();
      }
      if (!record(parsed) || !record(parsed.profile)) {
        recovery = { blocked: true, kind: 'corrupt', preserved: false, archiveKey: null };
        try {
          recovery.archiveKey = preserveCorrupt(current, raw, sourceKey);
          recovery.preserved = true;
          recovery.blocked = false;
        } catch { /* Keep the active original untouched if its copy cannot be verified. */ }
        lastError = recovery.blocked ? recoveryError() : null;
        const data = defaults();
        data.recoveryNotice = recovery.blocked
          ? '저장 기록을 읽지 못했어요. 원본을 보호하고 있으니 저장 공간을 확인한 뒤 다시 불러와 주세요.'
          : '읽지 못한 저장 기록은 복구용으로 보관했어요. 보관한 백업 파일이 있다면 설정에서 복원해 주세요.';
        return data;
      }
      if (hasUnsupportedNestedVersion(parsed)) {
        recovery = { blocked: true, kind: 'unsupported', preserved: true, archiveKey: sourceKey };
        lastError = recoveryError();
        return defaults();
      }
      const data = normalize(sourceKey === PREVIOUS_KEY ? { ...parsed, version: 2 } : parsed);
      if (hasDamagedNestedValue(parsed, data, sourceKey === PREVIOUS_KEY || parsed.version === 2)) {
        recovery = { blocked: true, kind: 'corrupt', preserved: false, archiveKey: null };
        try {
          recovery.archiveKey = preserveCorrupt(current, raw, sourceKey);
          recovery.preserved = true; recovery.blocked = false;
        } catch { /* A failed archive must prevent every later automatic write. */ }
        lastError = recovery.blocked ? recoveryError() : null;
        data.recoveryNotice = recovery.blocked
          ? '저장 기록의 일부를 읽지 못했어요. 원본을 보호하고 있으니 저장 공간을 확인한 뒤 다시 불러와 주세요.'
          : '읽지 못한 기록의 원본은 복구용으로 보관했어요. 확인된 게임 기록은 그대로 이어가요.';
      }
      return data;
    }

    function load() {
      loadAttempted = true;
      // A failed write leaves the previous persistent value intact. Never let
      // that older value replace the newer in-memory turn on a subsequent load.
      if (memoryIsNewer) return fromMemory();
      try {
        const current = resolveStorage();
        if (isPendingRestore(current)) {
          recovery = { blocked: true, kind: 'restore-pending', preserved: true, archiveKey: RESTORE_KEY };
          lastError = recoveryError();
          return fromMemory();
        }
        const stored = current.getItem(KEY);
        baseline = stored ?? null; baselineKnown = true; lastError = null; recovery = clearRecovery();
        let data;
        if (stored !== null && stored !== undefined) {
          data = readEnvelope(current, stored, KEY);
        } else {
          const previous = current.getItem(PREVIOUS_KEY);
          if (previous !== null && previous !== undefined) {
            data = readEnvelope(current, previous, PREVIOUS_KEY);
            if (!recovery.kind) {
              const old = JSON.parse(previous);
              data.migrationNotice = old.session && !data.session
                ? '기존 별과 친구 기록을 가져왔어요. 새로워진 정원은 처음부터 시작해요.'
                : '기존 정원과 친구 기록을 그대로 가져왔어요.';
            }
          } else {
            data = defaults();
            const legacy = current.getItem(LEGACY_KEY);
            if (typeof legacy === 'string' && legacy.trim() !== '') {
              const parsed = Number(legacy);
              data.profile.bestScore = boundedInt(parsed, 0, 0, LIMITS.score);
            }
          }
        }
        memory = serialize(data);
        return data;
      } catch (_) {
        recovery = { blocked: true, kind: 'unavailable', preserved: false, archiveKey: null };
        lastError = recoveryError();
        return fromMemory();
      }
    }

    function save(data) {
      let serialized;
      if(record(data)&&(data.version!==undefined&&data.version!==2&&!supportsEnvelopeVersion(data.version)||hasUnsupportedNestedVersion(data))){lastError='STORAGE_VERSION_UNSUPPORTED';return false;}
      try {
        const normalized=normalize(data,{reuseCompetitionRecords:true});
        if(record(data?.profile?.competition)&&Object.prototype.hasOwnProperty.call(data.profile.competition,'recordsPacked')&&competition.comparisonValue(data.profile.competition,normalized.profile.competition)===null){lastError='STORAGE_RECOVERY_REQUIRED';return false;}
        serialized=serialize(normalized);
      }
      catch (_) { return false; }
      memory = serialized;
      if (recovery.blocked) {
        lastError = recoveryError();
        memoryIsNewer = true;
        return false;
      }
      try {
        if (!canWrite()) return conflict('SESSION_NOT_OWNER');
        const current = resolveStorage();
        if (isPendingRestore(current)) {
          recovery = { blocked: true, kind: 'restore-pending', preserved: true, archiveKey: RESTORE_KEY };
          return conflict('RESTORE_PENDING');
        }
        const existing = current.getItem(KEY) ?? null;
        if (baselineKnown && existing !== baseline) return conflict('STORAGE_CONFLICT');
        if (!baselineKnown && (memoryIsNewer || loadAttempted) && existing !== null) return conflict('STORAGE_CONFLICT');
        if (!baselineKnown && existing !== null) {
          readEnvelope(current, existing, KEY);
          if (recovery.blocked) { lastError = recoveryError(); memoryIsNewer = true; return false; }
        }
        baseline = existing; baselineKnown = true;
        // One key and one setItem: profile, settings, and stable game commit
        // together. The session guard serializes browser writers; the baseline
        // check also rejects stale pagehide and independently loaded containers.
        current.setItem(KEY, serialized);
        if(useBrowserStorage) root.LumiDeviceProgress?.queue(serialized);
        baseline = serialized; baselineKnown = true; lastError = null;
        memoryIsNewer = false;
        return true;
      } catch (_) {
        lastError = 'STORAGE_UNAVAILABLE';
        memoryIsNewer = true;
        return false;
      }
    }

    return { load, save, getLastError: () => lastError, getRecoveryState: () => ({ ...recovery }) };
  }

  const store = createStore();
  return { KEY, PREVIOUS_KEY, RESTORE_KEY, VERSION, supportsEnvelopeVersion, BONDS, defaults, normalize, inspectEnvelope,validateGameSnapshot, bond, buddyTotal, memoryLevel, rememberMemories, applyCompanions, mergeWeekly, createStore, load: store.load, save: store.save, getLastError: store.getLastError, getRecoveryState: store.getRecoveryState };
});

