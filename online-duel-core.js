/* Server-authoritative two-human match model. No CPU, network, wall clock,
 * account identity or local cultivation inventory is used by this module. */
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports
    ? require('./engine-v2.js') : root.LumiEngineV2);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LumiOnlineDuel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (E) {
  'use strict';
  const VERSION = 1, REVISION = 'online-duel-2', LEGACY_REVISION = 'online-duel-1', TURN_LIMIT = 15;
  const TARGET = 1000000000000, MAX_STATE_CHARS = 131072;
  const ITEM_IDS = Object.freeze(['leaf', 'drill', 'prism', 'bomb', 'boomerang', 'hammer']);
  const ATTACKS = Object.freeze(['vine', 'frost', 'shield']);
  const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const copy = value => JSON.parse(JSON.stringify(value));
  const same = (a, b) => a.r === b.r && a.c === b.c;
  const point = p => object(p) && integer(p.r, 0, 5) && integer(p.c, 0, 5)
    && Object.keys(p).every(key => key === 'r' || key === 'c');
  const keys = (value, allowed) => object(value) && Object.keys(value).every(key => allowed.includes(key));
  function hash(value) {
    let n = 2166136261;
    for (const c of String(value)) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
    return n;
  }
  function canonical(value) {
    if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
    if (object(value)) return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
    return JSON.stringify(value);
  }
  function supplies(type, rulesRevision) {
    return Object.fromEntries([
      ...ITEM_IDS.map((id, i) => [id, (rulesRevision === LEGACY_REVISION ? i === type : id === 'hammer') ? 2 : 0]),
      ['trap-tool', 4], ['vine', 2], ['frost', 1], ['shield', 1]
    ]);
  }
  function actionValue(action) {
    if (!object(action)) return null;
    if (action.kind === 'play' && keys(action, ['kind', 'from', 'to'])
      && point(action.from) && point(action.to)) {
      return {kind: 'play', from: {r: action.from.r, c: action.from.c}, to: {r: action.to.r, c: action.to.c}};
    }
    if (action.kind === 'item' && keys(action, ['kind', 'id', 'target'])
      && [...ITEM_IDS, 'trap-tool'].includes(action.id) && point(action.target)) {
      return {kind: 'item', id: action.id, target: {r: action.target.r, c: action.target.c}};
    }
    if (action.kind === 'attack' && keys(action, ['kind', 'id']) && ATTACKS.includes(action.id)) {
      return {kind: 'attack', id: action.id};
    }
    if (action.kind === 'pass' && keys(action, ['kind'])) return {kind: 'pass'};
    return null;
  }
  const game = (seed, type) => new E.Game({
    rows: 6, cols: 6, types: 6, moves: TURN_LIMIT, target: TARGET,
    requireScore: true, seed, buddy: {type, tier: 1}, rulesRevision: E.CULTIVATION_REVISION
  });

  class Match {
    constructor({seed, types = [0, 0], rulesRevision = REVISION} = {}) {
      if (!(typeof seed === 'string' && seed.length > 0 && seed.length <= 128
        || typeof seed === 'number' && Number.isFinite(seed))) throw new TypeError('Invalid online duel seed');
      if (!Array.isArray(types) || types.length !== 2 || !integer(types[0], 0, 5) || !integer(types[1], 0, 5)) {
        throw new TypeError('Invalid online duel players');
      }
      if (![REVISION, LEGACY_REVISION].includes(rulesRevision)) throw new TypeError('Invalid online duel rules');
      this.seed = seed;
      this.rulesRevision = rulesRevision;
      // Historical matches retain their original tools. Every new match uses
      // neutral engine parameters and the same five tools on both sides.
      this.types = rulesRevision === LEGACY_REVISION ? types.slice() : [0, 0];
      this.games = this.types.map(type => game(seed, type));
      this.sides = this.types.map(type => ({
        type, supplies: supplies(type, rulesRevision), shield: 0, hazards: [], pending: [], attackSerial: 0, lastAction: null
      }));
      this.history = [];
      this.revision = 0;
      this.endedReason = null;
      this.forfeitedSide = null;
    }

    _turn(side) { return TURN_LIMIT - this.games[side].moves; }
    get finished() { return this.endedReason !== null || this.games.every(value => value.moves === 0); }
    get result() {
      if (!this.finished) return null;
      const scores = this.games.map(value => value.score);
      const winner = this.endedReason === 'forfeit' ? 1 - this.forfeitedSide
        : scores[0] > scores[1] ? 0 : scores[1] > scores[0] ? 1 : null;
      return {winner, scores, reason: this.endedReason || 'turns', forfeitedSide: this.forfeitedSide};
    }

    _hazards(side) {
      return this.sides[side].hazards.map(h => ({
        id: h.id, r: h.r, c: h.c, kind: h.kind,
        ...(h.kind === 'frost' ? {turns: Math.max(0, h.expiresAfterTurn - this._turn(side))} : {})
      }));
    }
    _event(side, kind, fields = {}) {
      return {kind, ...this.games[side].snapshot(), sideIndex: side, duelHazards: this._hazards(side), ...fields};
    }
    _sideSnapshot(side) {
      const value = this.sides[side], g = this.games[side];
      return {
        ...g.snapshot(), sideIndex: side, type: value.type, tier: 1,
        itemId: this.rulesRevision === LEGACY_REVISION ? ITEM_IDS[value.type] : 'hammer',
        turnsLeft: g.moves, turnsUsed: this._turn(side), supplies: {...value.supplies},
        shield: value.shield, hazards: this._hazards(side), duelHazards: this._hazards(side),
        pending: value.pending.map(p => ({...copy(p), turnsUntil: Math.max(0, p.dueTurn - this._turn(side) - 1)})),
        lastAction: value.lastAction ? copy(value.lastAction) : null,
        canAct: !this.finished && g.moves > 0,
        canPass: !this.finished && g.moves > 0 && this.legalMoves(side).length === 0
      };
    }
    snapshot(side = 0) {
      if (!integer(side, 0, 1)) throw new TypeError('Invalid online duel side');
      const result = this.result;
      return {
        mode: 'online', version: VERSION, rulesRevision: this.rulesRevision, revision: this.revision,
        totalTurns: TURN_LIMIT, finished: this.finished,
        self: this._sideSnapshot(side), opponent: this._sideSnapshot(1 - side),
        result: result ? {
          ...result, outcome: result.winner === null ? 'draw' : result.winner === side ? 'win' : 'loss',
          selfScore: result.scores[side], opponentScore: result.scores[1 - side]
        } : null
      };
    }

    exportState() {
      return {
        version: VERSION, mode: 'online', rulesRevision: this.rulesRevision, seed: this.seed,
        types: this.types.slice(), games: this.games.map(value => value.exportState()),
        sides: copy(this.sides), history: copy(this.history), revision: this.revision,
        endedReason: this.endedReason, forfeitedSide: this.forfeitedSide
      };
    }
    _clone() {
      const next = Object.create(Match.prototype);
      next.seed = this.seed;
      next.rulesRevision = this.rulesRevision;
      next.types = this.types.slice();
      next.games = this.games.map(value => E.Game.fromState(value.exportState()));
      next.sides = copy(this.sides);
      next.history = copy(this.history);
      next.revision = this.revision;
      next.endedReason = this.endedReason;
      next.forfeitedSide = this.forfeitedSide;
      return next;
    }
    static fromState(data) {
      const fail = detail => { throw new TypeError('Invalid online duel save: ' + detail); };
      if (!object(data) || data.version !== VERSION || data.mode !== 'online' || ![REVISION, LEGACY_REVISION].includes(data.rulesRevision)) fail('version');
      let encoded;
      try { encoded = JSON.stringify(data); } catch { fail('serializable state'); }
      if (encoded.length > MAX_STATE_CHARS) fail('state size');
      if (!Array.isArray(data.history) || data.history.length > TURN_LIMIT * 2) fail('history size');
      if (!integer(data.revision, 0, TURN_LIMIT * 2 + 1)) fail('revision');
      if (![null, 'time', 'forfeit'].includes(data.endedReason)) fail('end reason');
      if (data.endedReason === 'forfeit' ? !integer(data.forfeitedSide, 0, 1) : data.forfeitedSide !== null) fail('forfeit');
      const match = new Match({seed: data.seed, types: data.types, rulesRevision: data.rulesRevision});
      // At most 30 accepted actions. Replaying trusted server persistence also
      // detects corrupted boards, supplies, deadlines and fabricated scores.
      for (const entry of data.history) {
        if (!keys(entry, ['side', 'action']) || !integer(entry.side, 0, 1)) fail('history entry');
        const action = actionValue(entry.action);
        if (!action || !match.act(entry.side, action).valid) fail('history action');
      }
      if (data.endedReason) match.finish(data.endedReason, data.forfeitedSide);
      if (canonical(match.exportState()) !== canonical(data)) fail('state does not match accepted actions');
      return match;
    }

    _applyDue(side) {
      const own = this.sides[side], turn = this._turn(side) + 1, events = [];
      const due = own.pending.filter(p => p.dueTurn <= turn);
      own.pending = own.pending.filter(p => p.dueTurn > turn);
      for (const attack of due) {
        if (own.shield) {
          own.shield--;
          events.push(this._event(side, 'duelBlocked', {attack: attack.kind}));
          continue;
        }
        for (const p of attack.targets) {
          if (own.hazards.some(h => same(h, p))) continue;
          own.hazards.push({
            id: attack.id + '-' + p.r + '-' + p.c, kind: attack.kind, r: p.r, c: p.c,
            ...(attack.kind === 'frost' ? {expiresAfterTurn: turn + 1} : {})
          });
        }
        events.push(this._event(side, 'duelImpact', {attack: attack.kind}));
      }
      return events;
    }
    _targets(side, kind) {
      const other = this.sides[1 - side];
      const reserved = [...other.hazards, ...other.pending.flatMap(p => p.targets)];
      const candidates = Array.from({length: 36}, (_, index) => ({r: Math.floor(index / 6), c: index % 6}))
        .filter(p => !reserved.some(other => same(p, other)));
      const serial = this.sides[side].attackSerial;
      return candidates.sort((a, b) =>
        hash(this.seed + ':' + side + ':' + serial + ':' + kind + ':' + a.r + ',' + a.c)
        - hash(this.seed + ':' + side + ':' + serial + ':' + kind + ':' + b.r + ',' + b.c)
        || a.r - b.r || a.c - b.c).slice(0, 2);
    }
    legalMoves(side) {
      if (!integer(side, 0, 1)) throw new TypeError('Invalid online duel side');
      if (this.finished || this.games[side].moves === 0) return [];
      const own = this.sides[side], blocked = own.hazards.slice();
      let shields = own.shield;
      for (const incoming of own.pending.filter(p => p.dueTurn <= this._turn(side) + 1)) {
        if (shields) { shields--; continue; }
        blocked.push(...incoming.targets);
      }
      return this.games[side].legalMoves().filter(move =>
        ![move.from, move.to].some(p => blocked.some(h => same(h, p))));
    }

    _applyAction(side, action) {
      const g = this.games[side], own = this.sides[side], other = 1 - side;
      if (g.moves === 0) return {valid: false, reason: 'no-turns'};
      if (action.kind === 'pass' && this.legalMoves(side).length) return {valid: false, reason: 'legal-move-available'};
      const before = this._applyDue(side);
      let events = [];
      if (action.kind === 'play') {
        if ([action.from, action.to].some(p => own.hazards.some(h => same(h, p)))) return {valid: false, reason: 'blocked'};
        const result = g.play(action.from, action.to);
        if (!result.valid) return {valid: false, reason: result.reason};
        events = result.events;
      } else if (action.kind === 'item') {
        if (!own.supplies[action.id]) return {valid: false, reason: 'empty'};
        if (action.id === 'trap-tool') {
          const index = own.hazards.findIndex(h => same(h, action.target));
          if (index === -1) return {valid: false, reason: 'no-trap'};
          own.hazards.splice(index, 1);
          events.push(this._event(side, 'duelItem', {itemId: action.id, itemTarget: {...action.target}}));
        } else {
          const cells = g.itemCells(action.id, 1, action.target);
          own.hazards = own.hazards.filter(h => !cells.some(p => same(p, h)));
          const result = g.useItem(action.id, 1, action.target);
          if (!result.valid) return {valid: false, reason: result.reason};
          events = result.events;
        }
        own.supplies[action.id]--;
      } else if (action.kind === 'attack') {
        if (!own.supplies[action.id]) return {valid: false, reason: 'empty'};
        if (action.id === 'shield') {
          if (own.shield) return {valid: false, reason: 'shield-active'};
          own.shield = 1;
        } else {
          if (this.games[other].moves <= 1) return {valid: false, reason: 'too-late'};
          const targets = this._targets(side, action.id);
          if (targets.length !== 2) return {valid: false, reason: 'no-space'};
          own.attackSerial++;
          this.sides[other].pending.push({
            id: side + '-' + own.attackSerial, by: side, kind: action.id,
            dueTurn: this._turn(other) + 2, targets
          });
        }
        own.supplies[action.id]--;
        events.push(this._event(side, 'duelAttack', {attack: action.id}));
      } else {
        events.push(this._event(side, 'duelPass'));
      }
      if (action.kind !== 'play') { g.moves--; g._finishTurn(events); }
      for (const event of events) event.duelHazards = this._hazards(side);
      own.hazards = own.hazards.filter(h => h.kind !== 'frost' || h.expiresAfterTurn > this._turn(side));
      return {valid: true, events: [...before, ...events, this._event(side, 'duelTurn', {turn: this._turn(side)})]};
    }

    act(side, rawAction) {
      const invalid = reason => ({
        valid: false, reason, revision: this.revision, events: [],
        finished: this.finished, result: this.result
      });
      if (!integer(side, 0, 1)) return invalid('invalid-side');
      const action = actionValue(rawAction);
      if (!action) return invalid('invalid-action');
      if (this.finished) return invalid('finished');
      if (this.games[side].moves === 0) return invalid('no-turns');
      const draft = this._clone(), scoreBefore = draft.games[side].score;
      const applied = draft._applyAction(side, action);
      // Incoming attacks, shields, inventory and RNG remain untouched if the
      // intended action is invalid. A valid action never moves the other board.
      if (!applied.valid) return invalid(applied.reason);
      draft.history.push({side, action});
      draft.revision++;
      draft.sides[side].lastAction = {
        ...copy(action), turn: draft._turn(side), scoreGain: draft.games[side].score - scoreBefore
      };
      this.games = draft.games;
      this.sides = draft.sides;
      this.history = draft.history;
      this.revision = draft.revision;
      return {
        valid: true, revision: this.revision, events: applied.events,
        finished: this.finished, result: this.result, snapshot: this.snapshot(side)
      };
    }

    finish(reason, forfeitedSide = null) {
      if (!['time', 'forfeit'].includes(reason)) throw new TypeError('Invalid online duel finish reason');
      if (reason === 'forfeit' ? !integer(forfeitedSide, 0, 1) : forfeitedSide !== null) {
        throw new TypeError('Invalid online duel forfeiting side');
      }
      if (this.finished) return this.result;
      this.endedReason = reason;
      this.forfeitedSide = forfeitedSide;
      this.revision++;
      return this.result;
    }
  }

  return Object.freeze({
    Match, create: options => new Match(options), fromState: data => Match.fromState(data),
    normalize: data => { try { return Match.fromState(data).exportState(); } catch { return null; } },
    VERSION, REVISION, LEGACY_REVISION, TURN_LIMIT, ITEM_IDS, MAX_STATE_CHARS
  });
});
