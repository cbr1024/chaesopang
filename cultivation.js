/* Veggiepang cultivation: one device-local, pure state transition per action.
 * The caller owns persistence, the run identifier, the clock and optional RNG.
 * Existing garden decorations and companion XP remain in their original stores.
 */
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./rewards.js') : root.LumiRewards);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LumiCultivation = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Rewards) {
  'use strict';

  const VERSION = 1;
  const LIMITS = Object.freeze({ fertilizer: 1000000, seeds: 100000, items: 100000, storedPlants: 256,
    receipts: 100000, pendingClears: 1000, counter: 1000000000, plots: 9, levels: 50 });
  const freeze = value => {
    if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
    return value;
  };
  const ITEMS = freeze([
    { id: 'leaf', type: 0, name: '정화 잎', description: '잎의 힘으로 선택한 곳의 함정을 정리해요.', role: '정화', color: '#59b875' },
    { id: 'drill', type: 1, name: '당근 드릴', description: '선택한 세로줄을 시원하게 뚫어요.', role: '세로 관통', color: '#f3903d' },
    { id: 'prism', type: 2, name: '반짝 사과', description: '같은 색 친구들을 함께 반짝이게 해요.', role: '색상 정리', color: '#df4e60' },
    { id: 'bomb', type: 3, name: '토마 폭탄', description: '선택한 곳 주변에 커다란 팡빛을 만들어요.', role: '넓은 폭발', color: '#f46b50' },
    { id: 'boomerang', type: 4, name: '바나나 부메랑', description: '가로로 날아가며 친구들과 함정을 정리해요.', role: '가로 정리', color: '#edc83f' },
    { id: 'hammer', type: 5, name: '포테 망치', description: '단단한 함정을 콕 집어 두드려요.', role: '집중 파괴', color: '#cca476' }
  ]);
  const CHARACTERS = freeze([
    { type: 0, name: '포포', species: '양배추', itemId: 'leaf' },
    { type: 1, name: '캐로', species: '당근', itemId: 'drill' },
    { type: 2, name: '루비', species: '사과', itemId: 'prism' },
    { type: 3, name: '토마', species: '토마토', itemId: 'bomb' },
    { type: 4, name: '나나', species: '바나나', itemId: 'boomerang' },
    { type: 5, name: '포테', species: '감자', itemId: 'hammer' }
  ]);
  const ATTENDANCE = freeze([
    { day: 1, fertilizer: 10, seeds: 0, items: 0, label: '비료 10' },
    { day: 2, fertilizer: 0, seeds: 1, items: 0, label: '내 친구 씨앗 1' },
    { day: 3, fertilizer: 15, seeds: 0, items: 0, label: '비료 15' },
    { day: 4, fertilizer: 0, seeds: 0, items: 1, label: '내 친구 아이템 1' },
    { day: 5, fertilizer: 20, seeds: 0, items: 0, label: '비료 20' },
    { day: 6, fertilizer: 0, seeds: 2, items: 0, label: '내 친구 씨앗 2' },
    { day: 7, fertilizer: 25, seeds: 0, items: 2, label: '비료 25 · 내 친구 아이템 2' }
  ]);
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
  const count = (value, max = LIMITS.counter) => integer(value, 0, max) ? value : 0;
  const validType = value => integer(value, 0, 5);
  // Match progress.normalizeSession so a persisted run never loses its receipt key.
  const validRunId = value => typeof value === 'string' && /^[A-Za-z0-9:_-]{1,120}$/.test(value);
  const itemById = new Map(ITEMS.map(item => [item.id, item]));
  const itemCounts = value => Object.fromEntries(ITEMS.map(item => [item.id, count(value?.[item.id], LIMITS.items)]));
  const clearFlags = value => Array.from({ length: LIMITS.levels }, (_, i) => value?.[i] === true);
  const reward = value => ({ fertilizer: 0, seedType: null, seedCount: 0, itemId: null, itemCount: 0, ...value });

  function create() {
    return { version: VERSION, initialized: false, fertilizer: 0, seeds: Array(6).fill(0), items: itemCounts(),
      plots: Array(LIMITS.plots).fill(null), storedPlants: [], nextPlantId: 1,
      clearedLevels: clearFlags(), receipts: [], pendingClears: [], attendance: { lastDay: null, claims: 0 },
      stats: { clears: 0, harvests: 0, planted: 0, fertilizerSpent: 0 } };
  }

  function validDay(value) {
    if (typeof value !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  // Pass Date.now() (or a test instant) explicitly. Nothing reads the clock here.
  function dayKey(instant) {
    const time = instant instanceof Date ? instant.getTime() : instant;
    if (typeof time !== 'number' || !Number.isFinite(time)) return null;
    const date = new Date(time + 9 * 60 * 60 * 1000);
    if (!Number.isFinite(date.getTime())) return null;
    const day = date.toISOString().slice(0, 10);
    return validDay(day) ? day : null;
  }

  function normalizePlant(raw) {
    if (!record(raw) || typeof raw.id !== 'string' || !/^plant-[1-9]\d{0,8}$/.test(raw.id) ||
        !validType(raw.type) || !integer(raw.stage, 0, 3)) return null;
    return { id: raw.id, type: raw.type, stage: raw.stage, ready: raw.stage === 3 && raw.ready === true,
      harvests: count(raw.harvests) };
  }

  function normalize(raw) {
    const state = create();
    if (!record(raw) || raw.version !== VERSION || raw.initialized !== true) return state;
    state.initialized = true;
    state.fertilizer = count(raw.fertilizer, LIMITS.fertilizer);
    state.seeds = Array.from({ length: 6 }, (_, i) => count(raw.seeds?.[i], LIMITS.seeds));
    state.items = itemCounts(raw.items);
    state.clearedLevels = clearFlags(raw.clearedLevels);
    const seen = new Set();
    let lastId = 0;
    const keep = rawPlant => {
      const plant = normalizePlant(rawPlant);
      if (!plant || seen.has(plant.id)) return null;
      seen.add(plant.id); lastId = Math.max(lastId, Number(plant.id.slice(6)));
      return plant;
    };
    state.plots = Array.from({ length: LIMITS.plots }, (_, i) => keep(raw.plots?.[i]));
    state.storedPlants = (Array.isArray(raw.storedPlants) ? raw.storedPlants.slice(0, LIMITS.storedPlants) : []).map(keep).filter(Boolean);
    state.nextPlantId = Math.max(lastId + 1, integer(raw.nextPlantId, 1, 999999999) ? raw.nextPlantId : 1);
    state.receipts = [...new Set((Array.isArray(raw.receipts) ? raw.receipts.slice(0, LIMITS.receipts) : []).filter(validRunId))];
    const runs = new Set(state.receipts);
    for (const pending of (Array.isArray(raw.pendingClears) ? raw.pendingClears.slice(0, LIMITS.pendingClears) : [])) {
      const value = pending?.reward;
      if (!record(pending) || !validRunId(pending.runId) || runs.has(pending.runId) ||
          !integer(pending.level, 1, LIMITS.levels) || !record(value) || !validType(value.seedType) ||
          value.seedCount !== 1 || typeof value.firstClear !== 'boolean' || value.fertilizer !== (value.firstClear ? 15 : 10)) continue;
      runs.add(pending.runId);
      state.pendingClears.push({ runId: pending.runId, level: pending.level,
        reward: reward({ fertilizer: value.fertilizer, seedType: value.seedType, seedCount: 1, firstClear: value.firstClear }) });
      state.clearedLevels[pending.level - 1] = true;
    }
    const claims = count(raw.attendance?.claims);
    if (claims > 0 && validDay(raw.attendance?.lastDay)) state.attendance = { lastDay: raw.attendance.lastDay, claims };
    const plants = [...state.plots.filter(Boolean), ...state.storedPlants];
    state.stats = { clears: state.receipts.length + state.pendingClears.length, harvests: Math.min(LIMITS.counter, Math.max(count(raw.stats?.harvests), plants.reduce((sum, p) => sum + p.harvests, 0))),
      planted: Math.max(count(raw.stats?.planted), plants.length), fertilizerSpent: count(raw.stats?.fertilizerSpent) };
    return state;
  }

  const fail = (state, reason) => ({ ok: false, state, reason });
  const success = (state, extra = {}) => ({ ok: true, state, ...extra });
  const unlocked = state => {
    const clears = state.clearedLevels.filter(Boolean).length;
    return clears >= 20 ? 9 : clears >= 10 ? 6 : clears >= 3 ? 4 : 3;
  };
  const hasPlot = (state, plot) => integer(plot, 0, unlocked(state) - 1);
  const addStat = (state, key, amount) => { state.stats[key] = Math.min(LIMITS.counter, state.stats[key] + amount); };
  const canAward = (state, value) => state.fertilizer + value.fertilizer <= LIMITS.fertilizer &&
    (!value.seedCount || state.seeds[value.seedType] + value.seedCount <= LIMITS.seeds) &&
    (!value.itemCount || state.items[value.itemId] + value.itemCount <= LIMITS.items);
  const award = (state, value) => {
    state.fertilizer += value.fertilizer;
    if (value.seedCount) state.seeds[value.seedType] += value.seedCount;
    if (value.itemCount) state.items[value.itemId] += value.itemCount;
  };

  function setup(raw, options = {}) {
    options = record(options) ? options : {};
    const state = normalize(raw);
    if (state.initialized) return fail(state, 'ALREADY_SETUP');
    if (!validType(options.type)) return fail(state, 'INVALID_TYPE');
    state.initialized = true;
    state.clearedLevels = clearFlags(options.clearedLevels);
    const value = reward({ fertilizer: 15, seedType: options.type, seedCount: 1 });
    award(state, value);
    return success(state, { reward: value });
  }

  function rollForRun(runId) {
    let hash = 2166136261;
    for (const char of runId) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
    return hash / 4294967296;
  }

  function settleClear(raw, options = {}) {
    options = record(options) ? options : {};
    const state = normalize(raw);
    if (!state.initialized) return fail(state, 'NEEDS_SETUP');
    if (!validRunId(options.runId) || !integer(options.level, 1, LIMITS.levels)) return fail(state, 'INVALID_RUN');
    if (state.receipts.includes(options.runId)) return fail(state, 'ALREADY_SETTLED');
    if (state.pendingClears.some(pending => pending.runId === options.runId)) return { ...fail(state, 'PENDING_REWARD'), queued: true };
    const roll = options.seedRoll === undefined ? rollForRun(options.runId) : options.seedRoll;
    if (typeof roll !== 'number' || !Number.isFinite(roll) || roll < 0 || roll >= 1) return fail(state, 'INVALID_ROLL');
    const firstClear = !state.clearedLevels[options.level - 1] && options.firstClear !== false;
    const value = reward({ fertilizer: 10 + (firstClear ? 5 : 0), seedType: Math.floor(roll * 6), seedCount: 1, firstClear });
    const blocked = state.receipts.length >= LIMITS.receipts ? 'RECEIPTS_FULL' : !canAward(state, value) ? 'INVENTORY_FULL' : null;
    if (blocked) {
      if (state.pendingClears.length >= LIMITS.pendingClears) return fail(state, 'PENDING_FULL');
      state.pendingClears.push({ runId: options.runId, level: options.level, reward: value });
      state.clearedLevels[options.level - 1] = true;
      state.stats.clears = state.receipts.length + state.pendingClears.length;
      return { ...fail(state, blocked), queued: true };
    }
    award(state, value);
    state.clearedLevels[options.level - 1] = true;
    state.receipts.push(options.runId); state.stats.clears = state.receipts.length + state.pendingClears.length;
    return success(state, { reward: value, unlockedPlots: unlocked(state) });
  }

  function claimPending(raw) {
    const state = normalize(raw), rewards = [], remaining = [];
    if (!state.initialized) return { ...fail(state, 'NEEDS_SETUP'), claimed: 0, rewards };
    if (!state.pendingClears.length) return { ...fail(state, 'NO_PENDING_REWARDS'), claimed: 0, rewards };
    for (const pending of state.pendingClears) {
      if (state.receipts.length >= LIMITS.receipts || !canAward(state, pending.reward)) { remaining.push(pending); continue; }
      award(state, pending.reward);
      state.receipts.push(pending.runId);
      rewards.push({ runId: pending.runId, level: pending.level, reward: { ...pending.reward } });
    }
    state.pendingClears = remaining;
    state.stats.clears = state.receipts.length + state.pendingClears.length;
    if (!rewards.length) return { ...fail(state, state.receipts.length >= LIMITS.receipts ? 'RECEIPTS_FULL' : 'INVENTORY_FULL'), claimed: 0, rewards, remaining: remaining.length };
    return success(state, { claimed: rewards.length, rewards, remaining: remaining.length });
  }

  function plant(raw, options = {}) {
    options = record(options) ? options : {};
    const state = normalize(raw);
    if (!state.initialized) return fail(state, 'NEEDS_SETUP');
    if (!validType(options.type)) return fail(state, 'INVALID_TYPE');
    if (!hasPlot(state, options.plot)) return fail(state, 'PLOT_LOCKED');
    if (state.plots[options.plot]) return fail(state, 'PLOT_OCCUPIED');
    if (!state.seeds[options.type]) return fail(state, 'NO_SEED');
    if (state.nextPlantId > 999999999) return fail(state, 'PLANT_LIMIT');
    const planted = { id: 'plant-' + state.nextPlantId, type: options.type, stage: 0, ready: false, harvests: 0 };
    state.seeds[options.type]--; state.nextPlantId++;
    state.plots[options.plot] = planted; addStat(state, 'planted', 1);
    return success(state, { plant: { ...planted } });
  }

  function fertilizeCost(planted) {
    const valid = normalizePlant(planted);
    return !valid || valid.ready ? 0 : valid.stage < 3 ? 5 : 10;
  }

  function fertilize(raw, options = {}) {
    options = record(options) ? options : {};
    const state = normalize(raw);
    if (!state.initialized) return fail(state, 'NEEDS_SETUP');
    if (!hasPlot(state, options.plot)) return fail(state, 'PLOT_LOCKED');
    const planted = state.plots[options.plot];
    if (!planted) return fail(state, 'EMPTY_PLOT');
    if (planted.ready) return fail(state, 'HARVEST_READY');
    const cost = fertilizeCost(planted);
    if (state.fertilizer < cost) return fail(state, 'NO_FERTILIZER');
    state.fertilizer -= cost; addStat(state, 'fertilizerSpent', cost);
    if (planted.stage < 3) planted.stage++;
    if (planted.stage === 3) planted.ready = true;
    return success(state, { cost, plant: { ...planted } });
  }

  function harvest(raw, options = {}) {
    options = record(options) ? options : {};
    const state = normalize(raw);
    if (!state.initialized) return fail(state, 'NEEDS_SETUP');
    if (!hasPlot(state, options.plot)) return fail(state, 'PLOT_LOCKED');
    const planted = state.plots[options.plot];
    if (!planted) return fail(state, 'EMPTY_PLOT');
    if (!planted.ready) return fail(state, 'NOT_READY');
    const value = reward({ itemId: ITEMS[planted.type].id, itemCount: 1 });
    if (!canAward(state, value)) return fail(state, 'INVENTORY_FULL');
    award(state, value);
    planted.ready = false; planted.harvests = Math.min(LIMITS.counter, planted.harvests + 1);
    addStat(state, 'harvests', 1);
    return success(state, { reward: value, plant: { ...planted } });
  }

  function storePlant(raw, options = {}) {
    options = record(options) ? options : {};
    const state = normalize(raw);
    if (!state.initialized) return fail(state, 'NEEDS_SETUP');
    if (!hasPlot(state, options.plot)) return fail(state, 'PLOT_LOCKED');
    const planted = state.plots[options.plot];
    if (!planted) return fail(state, 'EMPTY_PLOT');
    if (state.storedPlants.length >= LIMITS.storedPlants) return fail(state, 'STORAGE_FULL');
    state.storedPlants.push(planted); state.plots[options.plot] = null;
    return success(state, { plant: { ...planted } });
  }

  function placePlant(raw, options = {}) {
    options = record(options) ? options : {};
    const state = normalize(raw);
    if (!state.initialized) return fail(state, 'NEEDS_SETUP');
    if (!hasPlot(state, options.plot)) return fail(state, 'PLOT_LOCKED');
    const index = state.storedPlants.findIndex(planted => planted.id === options.plantId);
    if (index < 0) return fail(state, 'PLANT_NOT_STORED');
    const planted = state.storedPlants[index], previous = state.plots[options.plot];
    // Replacing a planted friend swaps it into storage; growth is never discarded.
    if (previous) state.storedPlants[index] = previous;
    else state.storedPlants.splice(index, 1);
    state.plots[options.plot] = planted;
    return success(state, { plant: { ...planted }, swapped: previous ? { ...previous } : null });
  }

  function recycleSeed(raw, options = {}) {
    options = record(options) ? options : {};
    const state = normalize(raw), amount = options.count === undefined ? 1 : options.count;
    if (!state.initialized) return fail(state, 'NEEDS_SETUP');
    if (!validType(options.type)) return fail(state, 'INVALID_TYPE');
    if (!integer(amount, 1, LIMITS.seeds)) return fail(state, 'INVALID_COUNT');
    if (state.seeds[options.type] < amount) return fail(state, 'NO_SEED');
    const value = reward({ fertilizer: amount * 3 });
    if (!canAward(state, value)) return fail(state, 'INVENTORY_FULL');
    state.seeds[options.type] -= amount; award(state, value);
    return success(state, { reward: value, recycled: amount });
  }

  function attendanceInfo(state, day) {
    const claims = state.attendance.claims;
    return { eligible: state.initialized && validDay(day) && (!state.attendance.lastDay || day > state.attendance.lastDay) && claims < LIMITS.counter,
      claimedToday: validDay(day) && state.attendance.lastDay === day,
      lastDay: state.attendance.lastDay, claims, nextDay: claims % 7 + 1,
      cycle: Math.floor(claims / 7) + 1, reward: ATTENDANCE[claims % 7] };
  }

  function claimAttendance(raw, options = {}) {
    options = record(options) ? options : {};
    const state = normalize(raw);
    if (!state.initialized) return fail(state, 'NEEDS_SETUP');
    if (!validDay(options.day)) return fail(state, 'INVALID_DAY');
    if (!validType(options.type)) return fail(state, 'INVALID_TYPE');
    if (state.attendance.lastDay === options.day) return fail(state, 'ALREADY_CLAIMED');
    if (state.attendance.lastDay && options.day < state.attendance.lastDay) return fail(state, 'DATE_ROLLBACK');
    if (state.attendance.claims >= LIMITS.counter) return fail(state, 'ATTENDANCE_LIMIT');
    const info = attendanceInfo(state, options.day), daily = info.reward;
    const value = reward({ fertilizer: daily.fertilizer, seedType: daily.seeds ? options.type : null, seedCount: daily.seeds,
      itemId: daily.items ? ITEMS[options.type].id : null, itemCount: daily.items, day: daily.day, cycle: info.cycle });
    if (!canAward(state, value)) return fail(state, 'INVENTORY_FULL');
    award(state, value);
    state.attendance.lastDay = options.day; state.attendance.claims++;
    return success(state, { reward: value });
  }

  function consumeItem(raw, options = {}) {
    options = record(options) ? options : {};
    const state = normalize(raw), amount = options.count === undefined ? 1 : options.count;
    if (!state.initialized) return fail(state, 'NEEDS_SETUP');
    if (!itemById.has(options.id)) return fail(state, 'UNKNOWN_ITEM');
    if (!integer(amount, 1, LIMITS.items)) return fail(state, 'INVALID_COUNT');
    if (state.items[options.id] < amount) return fail(state, 'NO_ITEM');
    state.items[options.id] -= amount;
    return success(state, { itemId: options.id, consumed: amount });
  }

  function overview(raw, day) {
    const state = normalize(raw), plants = state.plots.filter(Boolean);
    return { state, initialized: state.initialized, unlockedPlots: unlocked(state), readyCount: plants.filter(p => p.ready).length,
      plantedCount: plants.length, storedCount: state.storedPlants.length,
      totalSeeds: state.seeds.reduce((sum, n) => sum + n, 0), totalItems: Object.values(state.items).reduce((sum, n) => sum + n, 0),
      uniqueFriends: new Set([...plants, ...state.storedPlants].map(p => p.type)).size,
      clearedCount: state.clearedLevels.filter(Boolean).length, attendance: attendanceInfo(state, day),
      pendingCount: state.pendingClears.length, pendingFertilizer: state.pendingClears.reduce((sum, pending) => sum + pending.reward.fertilizer, 0),
      receiptLimitReached: state.receipts.length >= LIMITS.receipts, pendingLimitReached: state.pendingClears.length >= LIMITS.pendingClears };
  }

  function characterProgress(profile, type, xpReader) {
    if (!validType(type)) return null;
    const read = typeof xpReader === 'function' ? xpReader(profile, type) : 0;
    const xp = typeof read === 'number' && Number.isFinite(read) ? Math.max(0, Math.min(LIMITS.counter, Math.floor(read))) : 0;
    return { ...Rewards.bond(xp), xp, type, item: ITEMS[type] };
  }

  const characterLevel = (profile, type, xpReader) => characterProgress(profile, type, xpReader)?.level || 1;

  return Object.freeze({ VERSION, LIMITS, ITEMS, CHARACTERS, ATTENDANCE, create, normalize, setup, settleClear, claimPending,
    plant, fertilize, fertilizeCost, harvest, storePlant, placePlant, recycleSeed, claimAttendance, consumeItem,
    overview, characterProgress, characterLevel, dayKey, validDay });
});
