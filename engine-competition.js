/* VeggiePang competition engine — separate, deterministic score rules.
 * State schemas 5/6 retain their published rules; schema 7 adds the paced campaign. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./rewards.js') : root.LumiRewards);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LumiCompetitionEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Rewards) {
  'use strict';

  if (!Rewards) throw new Error('LumiRewards must load before LumiEngine.');

  const cloneTile = tile => tile ? { id: tile.id, type: tile.type, special: tile.special || null, ...(tile.kind==='delivery'?{kind:'delivery',deliveryId:tile.deliveryId}:{}) } : null;
  const key = p => `${p.r},${p.c}`;
  const equal = (a, b) => a.r === b.r && a.c === b.c;
  const color = tile => tile && tile.kind!=='delivery' && tile.special !== 'rainbow' ? tile.type : null;
  const copyBoard = board => board.map(row => row.map(cloneTile));

  const STATE_VERSION = 7;
  const PREVIOUS_STATE_VERSION = 6;
  const LEGACY_STATE_VERSION = 5;
  const SUPPORTED_STATE_VERSIONS=Object.freeze([LEGACY_STATE_VERSION,PREVIOUS_STATE_VERSION,STATE_VERSION]);
  const isState=data=>Boolean(data&&SUPPORTED_STATE_VERSIONS.includes(data.version)&&data.rulesRevision==='competition-v1');
  const SPECIALS = [null, 'row', 'col', 'bomb', 'rainbow'];
  const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;

  const copyTerrain=grid=>grid.map(row=>row.map(t=>t?{kind:t.kind,hp:t.hp}:null));
  function normalizeTerrain(value,rows,cols) {
    const grid=Array.from({length:rows},()=>Array(cols).fill(null));
    if(value===undefined)return grid;
    if(!Array.isArray(value))throw new TypeError('Invalid terrain');
    const validate=t=>t&&['weed','frost','crate'].includes(t.kind)&&integer(t.hp,1,2);
    if(value.length&&Array.isArray(value[0])){
      if(value.length!==rows||value.some(row=>!Array.isArray(row)||row.length!==cols||row.some(t=>t!==null&&!validate(t))))throw new TypeError('Invalid terrain grid');
      for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(value[r][c])grid[r][c]={kind:value[r][c].kind,hp:value[r][c].hp};
    }else{
      for(const t of value){if(!validate(t)||!integer(t.r,0,rows-1)||!integer(t.c,0,cols-1)||grid[t.r][t.c])throw new TypeError('Invalid terrain cell');grid[t.r][t.c]={kind:t.kind,hp:t.hp};}
    }
    if(grid.flat().filter(t=>t?.kind==='frost'||t?.kind==='crate').length>Math.floor(rows*cols/4))throw new RangeError('Too many frozen cells');
    return grid;
  }
  const REVISION='competition-v1',FUN_REVISION=REVISION,CULTIVATION_REVISION=REVISION;
  const hasDelivery=revision=>revision===FUN_REVISION||revision===CULTIVATION_REVISION;
  const terrainCounts=(grid,revision=REVISION)=>Object.fromEntries((hasDelivery(revision)?['weed','frost','crate']:['weed','frost']).map(kind=>[kind,grid.flat().filter(t=>t?.kind===kind).length]));
  const copyTraps=grid=>grid.map(row=>row.slice());
  const countTraps=grid=>grid.reduce((sum,row)=>sum+row.filter(Boolean).length,0);
  function normalizeTraps(value,rows,cols){
    const grid=Array.from({length:rows},()=>Array(cols).fill(false));
    if(value===undefined)return grid;
    if(!Array.isArray(value))throw new TypeError('Invalid traps');
    if(value.length&&Array.isArray(value[0])){
      if(value.length!==rows||value.some(row=>!Array.isArray(row)||row.length!==cols||row.some(cell=>typeof cell!=='boolean')))throw new TypeError('Invalid trap grid');
      for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)grid[r][c]=value[r][c];
    }else{
      for(const cell of value){
        if(!cell||!integer(cell.r,0,rows-1)||!integer(cell.c,0,cols-1)||grid[cell.r][cell.c])throw new TypeError('Invalid trap cell');
        grid[cell.r][cell.c]=true;
      }
    }
    if(countTraps(grid)>Math.floor(rows*cols/3))throw new RangeError('Too many traps');
    return grid;
  }
  const ITEM_IDS=Object.freeze([]);
  const TOOL_LIMITS=Object.freeze({shuffle:2,blast:2});
  const copyMask=grid=>grid.map(row=>row.slice());
  const LAYOUT_REVISION='competition-v3',PREVIOUS_LAYOUT_REVISION='competition-v2';
  const LAYOUT_REVISIONS=Object.freeze([PREVIOUS_LAYOUT_REVISION,LAYOUT_REVISION]);
  const advancedLayout=revision=>LAYOUT_REVISIONS.includes(revision);
  const stateVersionForLayout=revision=>revision===undefined?LEGACY_STATE_VERSION:revision===PREVIOUS_LAYOUT_REVISION?PREVIOUS_STATE_VERSION:revision===LAYOUT_REVISION?STATE_VERSION:null;
  const MAX_OBSTACLES=4;
  const copyBlocker=value=>value?{kind:'crate',hp:value.hp,...(value.color!==undefined?{color:value.color}:{}),...(value.release!==undefined?{release:value.release}:{}),...(value.charge!==undefined?{charge:value.charge}:{}),...(value.contents!==undefined?{contents:value.contents}:{})}:null;
  const copyBlockers=grid=>grid.map(row=>row.map(copyBlocker));
  const blockerCount=grid=>grid.flat().filter(Boolean).length;
  const latentFrostCount=grid=>grid.flat().filter(crate=>crate?.contents==='frost').length;
  // Count objects, not occupied cells: a covered floor and its crate each use
  // one place, as does frost still inside a crate. Layers are one obstacle.
  const obstacleCount=(buds,terrain,traps,blockers,delivery)=>buds.flat().filter(Boolean).length+
    terrain.flat().filter(Boolean).length+countTraps(traps)+blockerCount(blockers)+
    delivery.filter(piece=>!piece.delivered).length+latentFrostCount(blockers);
  const goalTerrainCounts=(terrain,blockers,revision=REVISION)=>{const result=terrainCounts(terrain,revision);result.frost+=latentFrostCount(blockers);return result;};
  function normalizeMask(value,rows,cols){
    if(value===undefined)return Array.from({length:rows},()=>Array(cols).fill(true));
    if(!Array.isArray(value)||value.length!==rows)throw new TypeError('Invalid playable mask');
    const mask=value.map(row=>{
      if(typeof row==='string')row=Array.from(row,char=>char==='1'?true:char==='0'?false:null);
      if(!Array.isArray(row)||row.length!==cols||row.some(cell=>typeof cell!=='boolean'))throw new TypeError('Invalid mask row');
      return row.slice();
    });
    if(mask.flat().filter(Boolean).length<6)throw new RangeError('A board needs at least six playable cells');
    return mask;
  }
  function normalizeBlockers(value,rows,cols){
    const grid=Array.from({length:rows},()=>Array(cols).fill(null));
    if(value===undefined)return grid;
    if(!Array.isArray(value))throw new TypeError('Invalid blockers');
    const valid=cell=>cell&&cell.kind==='crate'&&integer(cell.hp,1,3)&&(cell.color===undefined||integer(cell.color,0,11))&&(cell.release===undefined||cell.release==='burst')&&
      (cell.charge===undefined||integer(cell.charge,0,1)&&cell.hp===1&&cell.release===undefined&&cell.contents===undefined)&&
      (cell.contents===undefined||['row','frost'].includes(cell.contents)&&cell.release===undefined&&cell.charge===undefined);
    if(value.length&&Array.isArray(value[0])){
      if(value.length!==rows||value.some(row=>!Array.isArray(row)||row.length!==cols||row.some(cell=>cell!==null&&!valid(cell))))throw new TypeError('Invalid blocker grid');
      return copyBlockers(value);
    }
    for(const cell of value){
      if(!valid(cell)||!integer(cell.r,0,rows-1)||!integer(cell.c,0,cols-1)||grid[cell.r][cell.c])throw new TypeError('Invalid blocker cell');
      grid[cell.r][cell.c]=copyBlocker(cell);
    }
    return grid;
  }
  function normalizeExits(value,mask,rows,cols){
    const entries=value===undefined?Array.from({length:cols},(_,c)=>({r:rows-1,c})).filter(p=>mask[p.r][p.c]):value;
    if(!Array.isArray(entries))throw new TypeError('Invalid delivery exits');
    const seen=new Set();
    return entries.map(p=>{
      if(!p||!integer(p.r,0,rows-1)||!integer(p.c,0,cols-1)||!mask[p.r][p.c]||p.r<rows-1&&mask[p.r+1][p.c]||seen.has(key(p)))throw new TypeError('Invalid delivery exit');
      seen.add(key(p));return {r:p.r,c:p.c};
    });
  }
  function normalizeDelivery(value,rows,cols,initial=false){
    if(value===undefined)return [];
    if(!Array.isArray(value)||value.length>3)throw new TypeError('Invalid seed delivery');
    const seen=new Set();
    const positions=new Set();
    return value.map((s,index)=>{
      const id=s?.id??'parcel-'+(index+1),delivered=initial?false:s?.delivered;
      if(!s||!integer(s.c,0,cols-1)||!integer(s.r,0,rows-1)||typeof id!=='string'||!/^parcel-[1-9][0-9]*$/.test(id)||seen.has(id)||typeof delivered!=='boolean'||!delivered&&positions.has(key(s)))throw new TypeError('Invalid delivery piece');
      seen.add(id);if(!delivered)positions.add(key(s));return {id,c:s.c,r:s.r,delivered};
    });
  }
  const deliveryRemaining=seeds=>seeds.filter(s=>!s.delivered).length;
  function randomGenerator(seed, restoredState) {
    let value = typeof seed === 'number' ? seed >>> 0 : 2166136261;
    if (typeof seed !== 'number') {
      for (const char of String(seed)) value = Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0;
    }
    if (restoredState !== undefined) value = restoredState >>> 0;
    const next = function () {
      value = (value + 0x6D2B79F5) >>> 0;
      let t = value;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    next.getState = () => value >>> 0;
    return next;
  }

  function normalizeObjectives(objectives, types) {
    if (objectives === undefined) return [];
    if (!Array.isArray(objectives) || objectives.length > types) throw new TypeError('Objectives must be a bounded array.');
    const seen = new Set();
    return objectives.map(objective => {
      if (!objective || !integer(objective.type, 0, types - 1) || !integer(objective.target, 1, 1000000) || seen.has(objective.type)) {
        throw new TypeError('Each objective needs a unique valid type and a positive integer target.');
      }
      seen.add(objective.type);
      return { type: objective.type, target: objective.target };
    });
  }

  function normalizeBuds(buds, rows, cols) {
    const grid = Array.from({ length: rows }, () => Array(cols).fill(0));
    if (buds === undefined) return grid;
    if (!Array.isArray(buds)) throw new TypeError('Buds must be a grid or coordinate array.');
    if (buds.length && Array.isArray(buds[0])) {
      if (buds.length !== rows || buds.some(row => !Array.isArray(row) || row.length !== cols || row.some(hp => !integer(hp, 0, 2)))) throw new TypeError('Invalid bud grid.');
      return buds.map(row => row.slice());
    }
    if (buds.length > rows * cols) throw new TypeError('Too many buds.');
    for (const bud of buds) {
      if (!bud || !integer(bud.r, 0, rows - 1) || !integer(bud.c, 0, cols - 1) || !integer(bud.hp, 1, 2) || grid[bud.r][bud.c]) throw new TypeError('Invalid or duplicate bud coordinate.');
      grid[bud.r][bud.c] = bud.hp;
    }
    return grid;
  }

  /** Return connected match groups. Intersecting horizontal/vertical runs merge. */
  function findMatches(board) {
    const rows = board.length;
    const cols = rows ? board[0].length : 0;
    const runs = [];
    for (const direction of ['row', 'col']) {
      const outer = direction === 'row' ? rows : cols;
      const inner = direction === 'row' ? cols : rows;
      for (let a = 0; a < outer; a++) {
        let start = 0;
        while (start < inner) {
          const at = n => direction === 'row' ? { r: a, c: n } : { r: n, c: a };
          const p = at(start);
          const type = color(board[p.r][p.c]);
          let end = start + 1;
          if (type !== null) while (end < inner) {
            const q = at(end);
            if (color(board[q.r][q.c]) !== type) break;
            end++;
          }
          if (type !== null && end - start >= 3) {
            runs.push({ direction, type, cells: Array.from({ length: end - start }, (_, n) => at(start + n)) });
          }
          start = end;
        }
      }
    }
    const groups = [];
    for (const run of runs) {
      const keys = new Set(run.cells.map(key));
      const joined = groups.filter(group => group.type === run.type && group.cells.some(p => keys.has(key(p))));
      if (!joined.length) {
        groups.push({ type: run.type, cells: run.cells.map(p => ({ ...p })), runs: [run] });
      } else {
        const group = joined[0];
        group.runs.push(run);
        for (const other of joined.slice(1)) {
          group.runs.push(...other.runs);
          group.cells.push(...other.cells);
          groups.splice(groups.indexOf(other), 1);
        }
        group.cells.push(...run.cells);
        group.cells = Array.from(new Map(group.cells.map(p => [key(p), p])).values());
      }
    }
    return groups;
  }

  class Game {
    constructor(options = {}) {
      this.rows = options.rows ?? 6;
      this.cols = options.cols ?? 6;
      this.types = options.types ?? 6;
      if (![this.rows, this.cols].every(n => Number.isInteger(n) && n >= 3 && n <= 12)) throw new RangeError('Board dimensions must be integers from 3 to 12.');
      if (!Number.isInteger(this.types) || this.types < 3 || this.types > 12) throw new RangeError('Use 3–12 tile types.');
      this.layoutRevision=options.layoutRevision;
      if(this.layoutRevision!==undefined&&!advancedLayout(this.layoutRevision))throw new TypeError('Unknown competition content revision');
      this.level=options.id??options.level??1;
      if(!integer(this.level,1,1000000))throw new RangeError('Invalid competition level');
      this.mask=normalizeMask(options.mask,this.rows,this.cols);
      this.blockers=normalizeBlockers(options.blockers,this.rows,this.cols);
      this._initialBlockers=copyBlockers(this.blockers);
      this.tools={...TOOL_LIMITS};
      this.moves = Number.isFinite(options.moves) ? Math.max(0, Math.floor(options.moves)) : 24;
      this.target = Number.isFinite(options.target) ? Math.max(1, Math.floor(options.target)) : 3500;
      if (!integer(this.moves, 0, 10000) || !integer(this.target, 1, 1000000000000)) throw new RangeError('Moves or score target are out of range.');
      this.initialMoves = this.moves;
      this.scoringVersion = options.scoringVersion ?? Rewards.SCORING_VERSION;
      if (this.scoringVersion!==Rewards.SCORING_VERSION) throw new TypeError('Unsupported V2 scoring version.');
      this._schemaVersion = stateVersionForLayout(this.layoutRevision);
      this.buddy = Rewards.normalizeBuddy(this.scoringVersion === 2 ? undefined : options.buddy);
      if (this.buddy.type!==0||this.buddy.tier!==1) throw new TypeError('Competition uses identical neutral scoring.');
      this.perks = Rewards.perks(this.buddy, this.target);
      this.requireScore = options.requireScore === undefined ? true : options.requireScore;
      if (typeof this.requireScore !== 'boolean') throw new TypeError('requireScore must be boolean.');
      this.objectives = normalizeObjectives(options.objectives, this.types);
      this.collected = Array(this.types).fill(0);
      this.buds = normalizeBuds(options.buds, this.rows, this.cols);
      this._initialBuds = this.buds.map(row => row.slice());
      this.budsGoal = this.buds.flat().filter(hp => hp > 0).length;
      this.bloomed = 0;
      this.rulesRevision=options.rulesRevision||REVISION;
      if(![REVISION,FUN_REVISION,CULTIVATION_REVISION].includes(this.rulesRevision))throw new TypeError('Unknown campaign revision');
      this.terrain=normalizeTerrain(options.terrain,this.rows,this.cols);
      if(this.terrain.flat().some(t=>t?.kind==='crate'))throw new TypeError('Solid crates belong in blockers.');
      this._initialTerrain=copyTerrain(this.terrain);
      this.terrainGoal=goalTerrainCounts(this._initialTerrain,this._initialBlockers,this.rulesRevision);
      this.delivery=normalizeDelivery(options.delivery,this.rows,this.cols,true);
      this._initialDelivery=this.delivery.map(s=>({...s}));
      this.deliveryExits=normalizeExits(options.deliveryExits,this.mask,this.rows,this.cols);
      if(this.delivery.length&&!this.deliveryExits.length)throw new TypeError('Delivery pieces require exits');
      this.traps=normalizeTraps(options.traps,this.rows,this.cols);
      this._initialTraps=copyTraps(this.traps);
      this.trapGoal=countTraps(this.traps);
      this._validateGeometry();
      // Every authored trap is solvable without spending harvested inventory.
      this.trapTools=this.trapGoal;
      this.feverCharge = 0;
      this.feverTurns = 0;
      this.score = this.perks.startScore;
      this._scoreParts = { matchScore: 0, buddyStartBonus: this.perks.startScore, buddyMatchBonus: 0, buddyFeverBonus: 0,
        moveBonus: 0, efficiencyBonus: 0, settled: false };
      this.combo = 0;
      this.won = false;
      this.over = this.moves === 0;
      this.seed = options.seed ?? Math.floor(Math.random() * 0xffffffff);
      if (!(typeof this.seed === 'string' && this.seed.length <= 256 || typeof this.seed === 'number' && Number.isFinite(this.seed))) throw new TypeError('Seed must be a finite number or short string.');
      this._random = randomGenerator(this.seed);
      this._uid = 0;
      this.board = [];
      this._generateStableBoard();
      this.over=this.moves===0&&!this._awaitingTrapTools();
    }

    _tile(type) { return { id: `lumi-${++this._uid}`, type: type ?? Math.floor(this._random() * this.types), special: null }; }
    _within(p) { return p && Number.isInteger(p.r) && Number.isInteger(p.c) && p.r >= 0 && p.c >= 0 && p.r < this.rows && p.c < this.cols; }
    _inside(p) { return this._within(p)&&this.mask[p.r][p.c]; }
    _occupiable(p){return this._inside(p)&&!this.blockers[p.r][p.c];}
    _adjacent(a, b) { return this._inside(a) && this._inside(b) && Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1; }
    _frozen(p){return !this._occupiable(p)||this.terrain[p.r][p.c]?.kind==='frost';}
    _swap(a, b) {
      [this.board[a.r][a.c], this.board[b.r][b.c]] = [this.board[b.r][b.c], this.board[a.r][a.c]];
      for(const p of [a,b])if(this.board[p.r][p.c]?.kind==='delivery'){
        const piece=this.delivery.find(value=>value.id===this.board[p.r][p.c].deliveryId);
        piece.r=p.r;piece.c=p.c;
      }
    }
    _event(kind, extra = {}) { return { kind, ...this.snapshot(), ...extra }; }
    _validateGeometry(){
      let available=0;
      for(let r=0;r<this.rows;r++)for(let c=0;c<this.cols;c++){
        if(!this.mask[r][c]&&(this.buds[r][c]||this.terrain[r][c]||this.traps[r][c]||this.blockers[r][c]))throw new TypeError('An absent cell cannot contain a goal or obstacle');
        if(!this.mask[r][c]&&(this._initialBuds[r][c]||this._initialTerrain[r][c]||this._initialTraps[r][c]||this._initialBlockers[r][c]))throw new TypeError('Initial goals require playable cells');
        const advanced=advancedLayout(this.layoutRevision),initial=this._initialBlockers[r][c];
        if(initial&&(this._initialTerrain[r][c]||!advanced&&this._initialBuds[r][c]||this._initialTraps[r][c]))throw new TypeError('A solid blocker cannot overlap another goal');
        for(const crate of [initial,this.blockers[r][c]])if(crate){
          if(!advanced&&(crate.hp>2||crate.color!==undefined||crate.release!==undefined||crate.charge!==undefined||crate.contents!==undefined))throw new TypeError('Advanced blockers require the current layout revision');
          if(crate.color!==undefined&&!integer(crate.color,0,this.types-1))throw new TypeError('Crate color is not available in this board');
        }
        if(initial?.charge!==undefined&&initial.charge!==0)throw new TypeError('An authored charge crate must start empty');
        if(this.blockers[r][c]&&this.terrain[r][c])throw new TypeError('A solid blocker cannot contain exposed terrain');
        if(this.mask[r][c]&&!this.blockers[r][c])available++;
      }
      if(available<6)throw new RangeError('Too few available cells');
      if(advancedLayout(this.layoutRevision)&&this._initialTerrain.flat().filter(t=>t?.kind==='frost').length+latentFrostCount(this._initialBlockers)>Math.floor(this.rows*this.cols/4))throw new RangeError('Too many future frozen cells');
      for(const piece of this._initialDelivery){
        if(!this._inside(piece)||this._initialBlockers[piece.r][piece.c]||this._initialTerrain[piece.r][piece.c])throw new TypeError('A delivery piece needs an open starting cell');
        if(!this.deliveryExits.some(exit=>exit.c===piece.c&&exit.r>piece.r&&Array.from({length:exit.r-piece.r+1},(_,i)=>{const r=piece.r+i;return this.mask[r][piece.c]&&(advancedLayout(this.layoutRevision)||!this._initialBlockers[r][piece.c]&&this._initialTerrain[r][piece.c]?.kind!=='frost');}).every(Boolean)))throw new TypeError('A delivery piece needs a continuous open exit path');
      }
      if(this.layoutRevision===LAYOUT_REVISION){
        const initial=obstacleCount(this._initialBuds,this._initialTerrain,this._initialTraps,this._initialBlockers,this._initialDelivery);
        const current=obstacleCount(this.buds,this.terrain,this.traps,this.blockers,this.delivery);
        if(initial>MAX_OBSTACLES||current>MAX_OBSTACLES)throw new RangeError('A paced campaign board may contain at most four obstacles, including covered and latent obstacles');
      }
    }
    _placeDelivery(){
      for(const piece of this.delivery){
        if(piece.delivered)continue;
        const tile=this._fixedGeneration?.get(key(piece))||this._tile(0);
        this.board[piece.r][piece.c]={...tile,type:0,special:null,kind:'delivery',deliveryId:piece.id};
      }
    }
    _syncDelivery(){
      for(let r=0;r<this.rows;r++)for(let c=0;c<this.cols;c++){
        const tile=this.board[r][c];if(tile?.kind!=='delivery')continue;
        const piece=this.delivery.find(value=>value.id===tile.deliveryId);
        if(!piece||piece.delivered)throw new Error('Unexpected delivery piece');
        piece.r=r;piece.c=c;
      }
    }

    snapshot() {
      const remainingTerrain=goalTerrainCounts(this.terrain,this.blockers,this.rulesRevision);
      remainingTerrain.frost+=this._pendingFrost||0;
      return {
        board: copyBoard(this.board), score: this.score, moves: this.moves, target: this.target,level:this.level,
        ...(this.layoutRevision?{layoutRevision:this.layoutRevision}:{}),
        mask:copyMask(this.mask),blockers:copyBlockers(this.blockers),blockersGoal:blockerCount(this._initialBlockers),blockersRemaining:blockerCount(this.blockers),tools:{...this.tools},deliveryExits:this.deliveryExits.map(p=>({...p})),
        won: this.won, over: this.over, combo: this.combo, requireScore: this.requireScore,
        collected: this.collected.slice(), objectives: this.objectives.map(objective => ({ ...objective, current: this.collected[objective.type] })),
        buds: this.buds.map(row => row.slice()), budsGoal: this.budsGoal, bloomed: this.bloomed,
        terrain:copyTerrain(this.terrain),terrainGoal:{...this.terrainGoal},terrainRemaining:remainingTerrain,rulesRevision:this.rulesRevision,
        ...(hasDelivery(this.rulesRevision)?{delivery:this.delivery.map(s=>({...s})),deliveryGoal:this._initialDelivery.length,deliveryRemaining:deliveryRemaining(this.delivery,this.rows)}:{}),
        ...(this.rulesRevision===CULTIVATION_REVISION?{traps:copyTraps(this.traps),trapGoal:this.trapGoal,trapsRemaining:countTraps(this.traps),trapTools:this.trapTools,awaitingTrapTools:this._awaitingTrapTools()}:{}),
        feverCharge: this.feverCharge, feverTurns: this.feverTurns, stars: this.stars,
        scoringVersion: this.scoringVersion, buddy: { ...this.buddy }, perks: { ...this.perks },
        starThresholds: Rewards.starThresholds(this.target), nextStar: Rewards.nextStar(this.score, this.target),
        scoreBreakdown: { ...this._scoreParts, total: this.score, moveValue: this.scoringVersion === 2 ? 0 : Rewards.moveValue(this.target), remainingMoves: this.moves }
      };
    }

    get stars() {
      if (!this.won) return 0;
      return Math.max(1, this.scoringVersion === 2
        ? [0.55, 1, 1.65].filter(ratio => this.score >= this.target * ratio).length
        : Rewards.starThresholds(this.target).filter(threshold => this.score >= threshold).length);
    }

    _puzzleGoalsMet() {
      const collectionDone = this.objectives.every(objective => this.collected[objective.type] >= objective.target);
      const budsDone = this.bloomed >= this.budsGoal;
      const terrainDone=!this._pendingFrost&&this.terrain.every(row=>row.every(t=>!t));
      const deliveryDone=deliveryRemaining(this.delivery,this.rows)===0;
      const scoreRequired = this.requireScore || (!this.objectives.length && !this.budsGoal && !Object.values(this.terrainGoal).some(Boolean)&&!this._initialDelivery.length&&!this.trapGoal&&!blockerCount(this._initialBlockers));
      return collectionDone && budsDone && terrainDone && deliveryDone && !blockerCount(this.blockers) && (!scoreRequired || this.score >= this.target);
    }

    _goalsMet(){return this._puzzleGoalsMet()&&countTraps(this.traps)===0;}

    _awaitingTrapTools(){
      const remaining=countTraps(this.traps);
      return this.rulesRevision===CULTIVATION_REVISION&&this.moves===0&&remaining>0&&this.trapTools>=remaining&&this._puzzleGoalsMet();
    }

    /** Only stable model states are saved. Playback frames are never resumable. */
    exportState() {
      const data = {
        version: this._schemaVersion, rows: this.rows, cols: this.cols, types: this.types,
        level:this.level,mask:copyMask(this.mask),initialBlockers:copyBlockers(this._initialBlockers),blockers:copyBlockers(this.blockers),tools:{...this.tools},deliveryExits:this.deliveryExits.map(p=>({...p})),
        initialMoves: this.initialMoves, moves: this.moves, target: this.target,
        requireScore: this.requireScore, objectives: this.objectives.map(objective => ({ ...objective })),
        board: copyBoard(this.board), score: this.score, combo: this.combo,
        collected: this.collected.slice(), initialBuds: this._initialBuds.map(row => row.slice()),
        buds: this.buds.map(row => row.slice()), budsGoal: this.budsGoal, bloomed: this.bloomed,
        initialTerrain:copyTerrain(this._initialTerrain),terrain:copyTerrain(this.terrain),rulesRevision:this.rulesRevision,
        ...(hasDelivery(this.rulesRevision)?{initialDelivery:this._initialDelivery.map(s=>({...s})),delivery:this.delivery.map(s=>({...s}))}:{}),
        ...(this.rulesRevision===CULTIVATION_REVISION?{initialTraps:copyTraps(this._initialTraps),traps:copyTraps(this.traps),trapTools:this.trapTools}:{}),
        feverCharge: this.feverCharge, feverTurns: this.feverTurns,
        won: this.won, over: this.over, stars: this.stars,
        seed: this.seed, rngState: this._random.getState(), uid: this._uid
      };
      // Competition saves never reinterpret a campaign checkpoint.
      if (SUPPORTED_STATE_VERSIONS.includes(this._schemaVersion)) Object.assign(data, {
        scoringVersion: this.scoringVersion, buddy: { ...this.buddy },
        scoreBreakdown: { ...this._scoreParts }
      });
      if(this.layoutRevision)data.layoutRevision=this.layoutRevision;
      Game.fromState(data);
      return data;
    }

    static fromState(data) {
      const fail=message=>{throw new TypeError(`Invalid competition save: ${message}`);};
      if(!data||typeof data!=='object'||Array.isArray(data)||!isState(data)||data.version!==stateVersionForLayout(data.layoutRevision))fail('unsupported version');
      if(!integer(data.rows,3,12)||!integer(data.cols,3,12)||!integer(data.types,3,12)||!integer(data.level,1,1000000))fail('dimensions/level');
      if(!integer(data.initialMoves,0,10000)||!integer(data.moves,0,data.initialMoves)||!integer(data.target,1,1000000000000))fail('moves/target');
      if(!integer(data.score,0,Number.MAX_SAFE_INTEGER)||!integer(data.combo,0,65)||!integer(data.uid,1,1000000000))fail('score/counter');
      if(!integer(data.rngState,0,0xffffffff)||!(typeof data.seed==='string'&&data.seed.length<=256||typeof data.seed==='number'&&Number.isFinite(data.seed)))fail('random state');
      if(typeof data.requireScore!=='boolean'||typeof data.won!=='boolean'||typeof data.over!=='boolean')fail('status');
      if(!Array.isArray(data.collected)||data.collected.length!==data.types||data.collected.some(n=>!integer(n,0,1000000000)))fail('collection counts');
      if(!integer(data.feverCharge,0,100)||!integer(data.feverTurns,0,3)||(data.feverTurns>0?data.feverCharge!==100:data.feverCharge===100))fail('fever state');
      if(!data.tools||typeof data.tools!=='object'||Object.keys(data.tools).length!==2||!integer(data.tools.shuffle,0,TOOL_LIMITS.shuffle)||!integer(data.tools.blast,0,TOOL_LIMITS.blast))fail('tool stock');
      const game=Object.create(Game.prototype);
      Object.assign(game,{rows:data.rows,cols:data.cols,types:data.types,level:data.level,initialMoves:data.initialMoves,moves:data.moves,target:data.target,_schemaVersion:data.version,rulesRevision:REVISION,scoringVersion:data.scoringVersion,requireScore:data.requireScore,tools:{...data.tools}});
      if(game.scoringVersion!==Rewards.SCORING_VERSION)fail('scoring version');
      if(!data.buddy||data.buddy.type!==0||data.buddy.tier!==1)fail('neutral scoring');
      game.buddy=Rewards.normalizeBuddy(data.buddy);game.perks=Rewards.perks(game.buddy,game.target);
      if(data.layoutRevision!==undefined&&!advancedLayout(data.layoutRevision))fail('content revision');
      game.layoutRevision=data.layoutRevision;
      game.mask=normalizeMask(data.mask,game.rows,game.cols);
      if(!Array.isArray(data.mask))fail('missing playable mask');
      const grid=(name,normalize)=>{
        const value=data[name];
        if(!Array.isArray(value)||value.length!==game.rows||value.some(row=>!Array.isArray(row)||row.length!==game.cols))fail(name+' grid');
        return normalize(value,game.rows,game.cols);
      };
      game._initialBlockers=grid('initialBlockers',normalizeBlockers);game.blockers=grid('blockers',normalizeBlockers);
      game._initialBuds=grid('initialBuds',normalizeBuds);game.buds=grid('buds',normalizeBuds);
      game.budsGoal=game._initialBuds.flat().filter(Boolean).length;game.bloomed=0;
      game._initialTerrain=grid('initialTerrain',normalizeTerrain);game.terrain=grid('terrain',normalizeTerrain);
      if(game._initialTerrain.flat().some(t=>t?.kind==='crate')||game.terrain.flat().some(t=>t?.kind==='crate'))fail('crates must be solid blockers');
      game.terrainGoal=goalTerrainCounts(game._initialTerrain,game._initialBlockers,REVISION);
      game._initialTraps=grid('initialTraps',normalizeTraps);game.traps=grid('traps',normalizeTraps);
      game.trapGoal=countTraps(game._initialTraps);game.trapTools=data.trapTools;
      if(!integer(game.trapTools,0,game.trapGoal)||game.trapTools!==countTraps(game.traps))fail('trap tools');
      if(!Array.isArray(data.initialDelivery)||!Array.isArray(data.delivery)||!Array.isArray(data.deliveryExits))fail('delivery metadata');
      if(data.initialDelivery.some(piece=>piece?.delivered!==false))fail('initial delivery state');
      game._initialDelivery=normalizeDelivery(data.initialDelivery,game.rows,game.cols,true);
      game.delivery=normalizeDelivery(data.delivery,game.rows,game.cols);
      game.deliveryExits=normalizeExits(data.deliveryExits,game.mask,game.rows,game.cols);
      if(game.delivery.length!==game._initialDelivery.length||game.delivery.some((piece,i)=>piece.id!==game._initialDelivery[i].id))fail('delivery identities');
      if(game.delivery.some(piece=>!game._inside(piece)||piece.delivered&&!game.deliveryExits.some(exit=>equal(piece,exit))||!piece.delivered&&(game.deliveryExits.some(exit=>equal(piece,exit))||game.terrain[piece.r][piece.c]?.kind==='frost')))fail('delivery position');
      game.objectives=normalizeObjectives(data.objectives,game.types);
      if(!Array.isArray(data.objectives))fail('missing objectives');
      game.collected=data.collected.slice();
      const collectedTotal=game.collected.reduce((sum,n)=>sum+n,0);
      let weedHits=0,frostHits=0,budHits=0;
      for(let r=0;r<game.rows;r++)for(let c=0;c<game.cols;c++){
        const initialBlocker=game._initialBlockers[r][c],blocker=game.blockers[r][c];
        const initial=game._initialTerrain[r][c],current=game.terrain[r][c];
        const emergedFrost=advancedLayout(game.layoutRevision)&&initialBlocker?.contents==='frost'&&!blocker;
        const expectedTerrain=initial||(emergedFrost?{kind:'frost',hp:1}:null);
        if(current&&(!expectedTerrain||expectedTerrain.kind!==current.kind||current.hp>expectedTerrain.hp))fail('terrain increased or changed');
        if(expectedTerrain){const delta=expectedTerrain.hp-(current?.hp||0);if(expectedTerrain.kind==='weed')weedHits+=delta;else frostHits+=delta;}
        if(blocker&&(!initialBlocker||blocker.hp>initialBlocker.hp||blocker.color!==initialBlocker.color||blocker.release!==initialBlocker.release||blocker.contents!==initialBlocker.contents||(blocker.charge!==undefined)!==(initialBlocker.charge!==undefined)))fail('blockers increased or changed');
        if(advancedLayout(game.layoutRevision)&&game.moves===game.initialMoves&&game.tools.blast===TOOL_LIMITS.blast&&((blocker?.hp||0)!==(initialBlocker?.hp||0)||(blocker?.charge||0)>0))fail('blocker changed without a hit');
        if(game.buds[r][c]>game._initialBuds[r][c])fail('bud layers increased');
        if(advancedLayout(game.layoutRevision)&&blocker&&game.buds[r][c]!==game._initialBuds[r][c])fail('covered bud changed');
        budHits+=game._initialBuds[r][c]-game.buds[r][c];
        if(game._initialBuds[r][c]&&!game.buds[r][c])game.bloomed++;
        if(game.traps[r][c]&&!game._initialTraps[r][c])fail('traps increased');
      }
      if(data.budsGoal!==game.budsGoal||data.bloomed!==game.bloomed)fail('bud counters');
      if(budHits>collectedTotal||frostHits>collectedTotal||weedHits>collectedTotal*5)fail('goal hits exceed matches');
      game._validateGeometry();
      const fields=['matchScore','buddyStartBonus','buddyMatchBonus','buddyFeverBonus','moveBonus','efficiencyBonus'],parts=data.scoreBreakdown;
      if(!parts||typeof parts!=='object'||Array.isArray(parts)||fields.some(name=>!integer(parts[name],0,Number.MAX_SAFE_INTEGER))||typeof parts.settled!=='boolean')fail('score breakdown');
      if(fields.reduce((sum,name)=>sum+parts[name],0)!==data.score||parts.buddyStartBonus||parts.buddyMatchBonus||parts.buddyFeverBonus)fail('score breakdown total');
      if(parts.matchScore<collectedTotal*60||parts.matchScore>collectedTotal*2400)fail('collection/score consistency');
      if(parts.settled!==data.won||!parts.settled&&(parts.moveBonus||parts.efficiencyBonus))fail('completion payment state');
      game._scoreParts=Object.fromEntries(fields.map(name=>[name,parts[name]]));game._scoreParts.settled=parts.settled;
      if(parts.settled){
        const expected=Rewards.completionBonus({score:parts.matchScore,target:game.target,moves:game.moves});
        if(parts.moveBonus!==expected.moveBonus||parts.efficiencyBonus!==expected.efficiencyBonus)fail('completion bonus');
        const scoreRequired=game.requireScore||(!game.objectives.length&&!game.budsGoal&&!Object.values(game.terrainGoal).some(Boolean)&&!game._initialDelivery.length&&!game.trapGoal&&!blockerCount(game._initialBlockers));
        if(scoreRequired&&expected.scoreBefore<game.target)fail('bonus cannot complete a score objective');
      }
      const ids=new Set(),deliveryIds=new Set();
      if(!Array.isArray(data.board)||data.board.length!==game.rows)fail('board rows');
      game.board=data.board.map((row,r)=>{
        if(!Array.isArray(row)||row.length!==game.cols)fail('board columns');
        return row.map((tile,c)=>{
          if(!game._occupiable({r,c})){if(tile!==null)fail('occupied absent/blocked cell');return null;}
          if(!tile||typeof tile!=='object'||typeof tile.id!=='string'||!/^lumi-[1-9][0-9]*$/.test(tile.id)||!integer(Number(tile.id.slice(5)),1,data.uid)||ids.has(tile.id))fail('tile IDs');
          if(!integer(tile.type,0,game.types-1)||!SPECIALS.includes(tile.special))fail('tile value');
          if(tile.kind==='delivery'){
            const piece=game.delivery.find(value=>value.id===tile.deliveryId);
            if(tile.type!==0||tile.special!==null||!piece||piece.delivered||piece.r!==r||piece.c!==c||deliveryIds.has(piece.id))fail('physical delivery tile');
            deliveryIds.add(piece.id);
          }else if(tile.kind!==undefined||tile.deliveryId!==undefined)fail('unknown tile kind');
          ids.add(tile.id);return cloneTile(tile);
        });
      });
      if(deliveryIds.size!==deliveryRemaining(game.delivery))fail('missing delivery tile');
      Object.assign(game,{score:data.score,combo:data.combo,feverCharge:data.feverCharge,feverTurns:data.feverTurns,seed:data.seed,_uid:data.uid,_random:randomGenerator(data.seed,data.rngState)});
      game.won=game._goalsMet();game.over=!game.won&&game.moves===0&&!game._awaitingTrapTools();
      if(game.won!==data.won||game.over!==data.over||game.stars!==data.stars)fail('inconsistent outcome');
      if(game.findMatches().length||(!game.won&&!game.over&&!game._awaitingTrapTools()&&!game._legalMoves().length))fail('board is not settled/playable');
      return game;
    }

    findMatches() { return findMatches(this.board); }

    _generateStableBoard() {
      for (let attempt = 0; attempt < 500; attempt++) {
        this.board = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
        for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
          if(!this._occupiable({r,c}))continue;
          if(this._fixedGeneration?.has(key({r,c}))){this.board[r][c]=cloneTile(this._fixedGeneration.get(key({r,c})));continue;}
          const forbidden = new Set();
          if (c > 1 && color(this.board[r][c - 1]) === color(this.board[r][c - 2])) forbidden.add(color(this.board[r][c - 1]));
          if (r > 1 && color(this.board[r - 1][c]) === color(this.board[r - 2][c])) forbidden.add(color(this.board[r - 1][c]));
          const choices = Array.from({ length: this.types }, (_, t) => t).filter(t => !forbidden.has(t));
          this.board[r][c] = this._tile(choices[Math.floor(this._random() * choices.length)]);
        }
        this._placeDelivery();
        if (!this.findMatches().length&&this._legalMoves().length) return;
      }
      // Seed a legal three-match at an unfrozen swap pair before filling
      // the remaining cells. Never leave an invalid or permanently dead board.
      const triples=(r,c,type)=>[[0,1],[1,0]].some(([dr,dc])=>[-2,-1,0].some(offset=>{
        const points=[0,1,2].map(i=>({r:r+(offset+i)*dr,c:c+(offset+i)*dc}));
        return points.every(p=>this._inside(p))&&points.every(p=>p.r===r&&p.c===c||color(this.board[p.r][p.c])===type);
      }));
      for(let r=0;r<this.rows-1;r++)for(let c=0;c<this.cols;c++){
        if(this._frozen({r,c})||this._frozen({r:r+1,c}))continue;
        const left=Math.max(0,Math.min(this.cols-3,c-1)),idx=c-left;
        const pattern=[0,1].flatMap(dr=>[0,1,2].map(dc=>({r:r+dr,c:left+dc})));
        if(pattern.some(p=>this._frozen(p)||this._fixedGeneration?.has(key(p))||this.delivery.some(d=>!d.delivered&&equal(d,p))))continue;
        this.board=Array.from({length:this.rows},()=>Array(this.cols).fill(null));
        for(const [position,tile] of this._fixedGeneration||[]){const [rr,cc]=position.split(',').map(Number);this.board[rr][cc]=cloneTile(tile);}
        for(let k=0;k<3;k++){
          this.board[r][left+k]=this._tile(k===idx?1:0);
          this.board[r+1][left+k]=this._tile(k===idx?0:2);
        }
        let failed=false;
        for(let rr=0;rr<this.rows;rr++)for(let cc=0;cc<this.cols;cc++){
          if(!this._occupiable({r:rr,c:cc}))continue;
          if(this.board[rr][cc])continue;
          const choices=Array.from({length:this.types},(_,i)=>(rr+cc+i)%this.types).filter(t=>!triples(rr,cc,t));
          if(!choices.length){failed=true;break;}
          this.board[rr][cc]=this._tile(choices[0]);
        }
        this._placeDelivery();
        if(!failed&&!this.findMatches().length&&this._legalMoves().length)return;
      }
      throw new Error('No safe board can be generated for this terrain.');
    }

    _legalMoves() {
      const moves = [];
      for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
        const from = { r, c };
        for (const to of [{ r: r + 1, c }, { r, c: c + 1 }]) {
          if (!this._inside(to)||this._frozen(from)||this._frozen(to)) continue;
          const first = this.board[r][c];
          const second = this.board[to.r][to.c];
          if (!first || !second) continue;
          if (first.special || second.special) {
            moves.push({ from: { ...from }, to: { ...to } });
            continue;
          }
          this._swap(from, to);
          const matched = this.findMatches().some(group => group.cells.some(p => equal(p, from) || equal(p, to)));
          this._swap(from, to);
          if (matched) moves.push({ from: { ...from }, to: { ...to } });
        }
      }
      return moves;
    }

    legalMoves() { return this.won || this.over || this.moves<=0 ? [] : this._legalMoves(); }

    hint() {
      let best = null;
      let maximum = -1;
      for (const move of this.legalMoves()) {
        const first = this.board[move.from.r][move.from.c];
        const second = this.board[move.to.r][move.to.c];
        this._swap(move.from, move.to);
        const groups = this.findMatches();
        let value = groups.reduce((sum, group) => sum + group.cells.length * group.cells.length, 0);
        // Hints favour unfinished collection goals and unopened ground, while
        // still rewarding larger matches and special-piece opportunities.
        for (const group of groups) {
          const objective = this.objectives.find(goal => goal.type === group.type);
          if (objective) value += Math.min(group.cells.length, Math.max(0, objective.target - this.collected[group.type])) * 10;
          for (const p of group.cells) if (this.buds[p.r][p.c]) value += 12;
        }
        const terrainPoints=groups.flatMap(g=>g.cells);
        const combined=this._specialCombo(move.from,move.to,this.board[move.from.r][move.from.c],this.board[move.to.r][move.to.c]);
        if(combined)terrainPoints.push(...combined.cells);
        else if(first.special||second.special){const p=first.special?move.to:move.from,t=first.special?first:second;terrainPoints.push(p);if(t.special==='row')for(let c=0;c<this.cols;c++)terrainPoints.push({r:p.r,c});else if(t.special==='col')for(let r=0;r<this.rows;r++)terrainPoints.push({r,c:p.c});else if(t.special==='bomb')for(let r=p.r-1;r<=p.r+1;r++)for(let c=p.c-1;c<=p.c+1;c++)terrainPoints.push({r,c});else if(t.special==='rainbow'){const target=this._rainbowTarget(first.special?second:first);for(let r=0;r<this.rows;r++)for(let c=0;c<this.cols;c++)if(this.board[r][c]?.kind!=='delivery'&&this.board[r][c]?.type===target)terrainPoints.push({r,c});}}
        for(const {r,c} of this._terrainHitsFor(terrainPoints).values()){
          const kind=this.terrain[r][c].kind;
          value+=kind==='frost'?22:kind==='crate'?24:16;
          // 가장자리의 겹서리는 접근 방향이 적으므로 맞힐 수 있을 때 먼저 안내합니다.
          const atEdge=r===0||r===this.rows-1||c===0||c===this.cols-1;
          if(kind==='frost'&&atEdge&&(this._initialTerrain[r][c]?.hp||1)>1)value+=26;
        }
        const unique=new Set(terrainPoints.filter(p=>this._inside(p)).map(key));
        for(const s of this.delivery.filter(s=>!s.delivered))for(let r=s.r+1;r<this.rows;r++)if(unique.has(key({r,c:s.c})))value+=25;
        for(const p of terrainPoints)for(const q of [p,{r:p.r-1,c:p.c},{r:p.r+1,c:p.c},{r:p.r,c:p.c-1},{r:p.r,c:p.c+1}])if(this._inside(q)&&this.blockers[q.r][q.c]){
          const crate=this.blockers[q.r][q.c];
          if(crate.color!==undefined&&!first.special&&!second.special&&this.board[p.r]?.[p.c]?.type!==crate.color)continue;
          value+=20+(crate.release==='burst'?12:0)+(crate.charge!==undefined?(crate.charge?65:14):0)+(crate.contents==='row'?16:0);
        }
        if (first.special === 'rainbow' || second.special === 'rainbow') value += 80;
        else if (first.special || second.special) value += 40;
        this._swap(move.from, move.to);
        if (value > maximum) { maximum = value; best = move; }
      }
      return best;
    }

    play(from, to) {
      if (this.won || this.over || !this._adjacent(from, to)) return { valid: false, events: [], reason: this.won || this.over ? 'finished' : 'not-adjacent' };
      if(this.moves<=0)return {valid:false,events:[],reason:'no-moves'};
      if(this._frozen(from)||this._frozen(to))return {valid:false,events:[],reason:[from,to].some(p=>this.blockers[p.r][p.c])?'crate':'frozen'};
      if(!this.board[from.r][from.c]||!this.board[to.r][to.c])return {valid:false,events:[],reason:'blocked'};
      const a = { r: from.r, c: from.c };
      const b = { r: to.r, c: to.c };
      const feverWasActive = this.feverTurns > 0;
      const previousCombo = this.combo;
      this.combo = 0;
      this._swap(a, b);
      const events = [this._event('swap', { from: a, to: b })];
      const first = this.board[a.r][a.c];
      const second = this.board[b.r][b.c];
      const groups = this.findMatches();
      const special = first.special || second.special;
      if (!special && !groups.some(group => group.cells.some(p => equal(p, a) || equal(p, b)))) {
        this._swap(a, b);
        // Rejected input must preserve the complete stable checkpoint. Ranked
        // action journals intentionally record only accepted game actions.
        this.combo = previousCombo;
        events.push(this._event('invalid', { from: a, to: b }));
        return { valid: false, events, reason: 'no-match' };
      }
      this.moves--;
      this._beginObstacleAction();
      if (special) {
        const combo=this._specialCombo(a,b,first,second);
        if(combo){
          this._clear(combo.cells,[],events,combo.rainbow,combo.suppressed);
          const impact=events.find(e=>e.kind==='clear');impact.specialCombo=combo.kind;impact.specialComboOrigin={...b};impact.specialComboIngredients=[{...a},{...b}];
        }else{
        const initial = [a, b];
        const rainbow = new Map();
        if (first.special === 'rainbow' && second.special === 'rainbow') {
          for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) initial.push({ r, c });
          rainbow.set(key(a), null);
          rainbow.set(key(b), null);
        } else {
          if (first.special === 'rainbow') rainbow.set(key(a), this._rainbowTarget(second));
          if (second.special === 'rainbow') rainbow.set(key(b), this._rainbowTarget(first));
        }
        this._clear(initial, [], events, rainbow);
        }
        this._fall(events);
        this._cascade(events);
      } else {
        this._cascade(events, [b, a]);
      }
      this._endObstacleAction(events);
      this._finishTurn(events, feverWasActive);
      return { valid: true, events };
    }

    _specialCombo(a,b,first,second){
      if(!first.special||!second.special)return null;
      const cells=[a,b],rainbow=new Map(),suppressed=new Set([key(a),key(b)]);
      const area=(p,radius)=>{for(let r=p.r-radius;r<=p.r+radius;r++)for(let c=p.c-radius;c<=p.c+radius;c++)cells.push({r,c});};
      const row=r=>{for(let c=0;c<this.cols;c++)cells.push({r,c});};
      const col=c=>{for(let r=0;r<this.rows;r++)cells.push({r,c});};
      const line=t=>t==='row'||t==='col';
      let kind;
      if(first.special==='rainbow'&&second.special==='rainbow'){kind='rainbow-rainbow';for(let r=0;r<this.rows;r++)row(r);}
      else if(first.special==='rainbow'||second.special==='rainbow'){
        kind='rainbow-special';const other=first.special==='rainbow'?second:first;
        for(let r=0;r<this.rows;r++)for(let c=0;c<this.cols;c++)if(color(this.board[r][c])===other.type){
          cells.push({r,c});if(other.special==='row')row(r);else if(other.special==='col')col(c);else if(other.special==='bomb')area({r,c},1);
        }
      }else if(line(first.special)&&line(second.special)){kind='line-line';row(b.r);col(b.c);}
      else if(first.special==='bomb'&&second.special==='bomb'){kind='bomb-bomb';area(b,2);}
      else {kind='line-bomb';for(let d=-1;d<=1;d++){row(b.r+d);col(b.c+d);}}
      return {kind,cells,rainbow,suppressed};
    }
    _terrainHitsFor(points){
      const hits=new Map();
      for(const p of points){
        if(!this._inside(p))continue;
        if(this.terrain[p.r][p.c])hits.set(key(p),p);
        for(const q of [{r:p.r-1,c:p.c},{r:p.r+1,c:p.c},{r:p.r,c:p.c-1},{r:p.r,c:p.c+1}]){
          if(this._inside(q)&&['weed','crate'].includes(this.terrain[q.r][q.c]?.kind))hits.set(key(q),q);
        }
      }
      return hits;
    }
    _creationFor(group, preferred) {
      const longest = Math.max(...group.runs.map(run => run.cells.length));
      const directions = new Set(group.runs.map(run => run.direction));
      const special = longest >= 5 ? 'rainbow' : directions.size > 1 ? 'bomb' : longest === 4 ? group.runs[0].direction : null;
      if (!special) return null;
      const eligible = group.cells.filter(p => this.board[p.r][p.c] && !this.board[p.r][p.c].special);
      if (!eligible.length) return null;
      let position = preferred.find(p => eligible.some(q => equal(p, q)));
      if (!position && directions.size > 1) position = eligible.find(p => group.runs.filter(run => run.cells.some(q => equal(p, q))).length > 1);
      position = position || eligible[Math.floor(eligible.length / 2)];
      return { r: position.r, c: position.c, tile: { ...this.board[position.r][position.c], special } };
    }

    _cascade(events, preferred = []) {
      for (let chain = 0; chain < 64; chain++) {
        const groups = this.findMatches();
        if (!groups.length) return;
        const created = groups.map(group => this._creationFor(group, preferred)).filter(Boolean);
        this._clear(groups.flatMap(group => group.cells), created, events);
        this._fall(events);
        preferred = [];
      }
      // Guard against pathological RNG/cascade loops without leaving a matched board.
      this._reshuffle(events);
    }

    _beginObstacleAction() {
      if(advancedLayout(this.layoutRevision))this._chargeHits=new Set();
    }

    _endObstacleAction(events) {
      if(!this._chargeHits)return;
      const reset=[];
      for(let r=0;r<this.rows;r++)for(let c=0;c<this.cols;c++){
        const crate=this.blockers[r][c];
        if(crate?.charge>0&&!this._chargeHits.has(key({r,c}))){reset.push({r,c,before:crate.charge,after:0});crate.charge=0;}
      }
      delete this._chargeHits;
      if(reset.length)events.push(this._event('chargeReset',{reset}));
    }

    _spawnCrateContents(pending,events) {
      if(!pending.length)return;
      const spawns=[];
      for(const p of pending){
        if(this.blockers[p.r][p.c]||this.board[p.r][p.c])throw new Error('A removed crate must have an empty spawn cell');
        const tile=this._tile();
        if(p.contents==='row')tile.special='row';
        else {this.terrain[p.r][p.c]={kind:'frost',hp:1};this._pendingFrost--;}
        this.board[p.r][p.c]=tile;
        spawns.push({...p,tile:cloneTile(tile),...(p.contents==='frost'?{terrain:{kind:'frost',hp:1}}:{})});
      }
      if(!this._pendingFrost)delete this._pendingFrost;
      events.push(this._event('crateSpawn',{spawns}));
    }

    _clear(initial, created, events, rainbowTargets = new Map(), suppressed = new Set(), spawnQueue = null) {
      const pendingSpawns=spawnQueue||[];
      const protectedCells = new Set(created.map(key));
      const queue = initial.map(p => ({ r: p.r, c: p.c }));
      const removed = new Set();
      const cells = [];
      const activated = [];
      const blockerHits=new Map(),releasedCrates=[];
      for (let i = 0; i < queue.length; i++) {
        const p = queue[i];
        const id = key(p);
        if (!this._inside(p) || removed.has(id) || protectedCells.has(id)) continue;
        if(this.blockers[p.r][p.c]){blockerHits.set(id,p);continue;}
        const tile = this.board[p.r][p.c];
        if (!tile||tile.kind==='delivery') continue;
        removed.add(id);
        cells.push({ ...p, tile: cloneTile(tile) });
        if (!tile.special) continue;
        activated.push({ ...p, tile: cloneTile(tile) });
        if(suppressed.has(id))continue;
        if (tile.special === 'row') {
          for (let c = 0; c < this.cols; c++) queue.push({ r: p.r, c });
        } else if (tile.special === 'col') {
          for (let r = 0; r < this.rows; r++) queue.push({ r, c: p.c });
        } else if (tile.special === 'bomb') {
          for (let r = p.r - 1; r <= p.r + 1; r++) for (let c = p.c - 1; c <= p.c + 1; c++) queue.push({ r, c });
        } else if (tile.special === 'rainbow') {
          const type = rainbowTargets.has(id) ? rainbowTargets.get(id) : this._rainbowTarget(null);
          if (type !== null) for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
            if (this.board[r][c]?.kind!=='delivery'&&this.board[r][c]?.type===type) queue.push({ r, c });
          }
        }
      }
      const budsHit = [];
      const bloomedCells = [];
      // Transforming a matched spirit into a special still collects that spirit
      // and hits the ground once. The new special survives on top of the bud.
      for (const p of [...cells, ...created]) {
        this.collected[p.tile.type]++;
        const before = this.buds[p.r][p.c];
        if (before > 0) {
          const after = before - 1;
          this.buds[p.r][p.c] = after;
          budsHit.push({ r: p.r, c: p.c, before, after });
          if (!after) {
            this.bloomed++;
            bloomedCells.push({ r: p.r, c: p.c });
          }
        }
      }
      const terrainHit=[];
      for(const p of this._terrainHitsFor([...cells,...created]).values()){
        const t=this.terrain[p.r][p.c],after=t.hp-1;
        terrainHit.push({r:p.r,c:p.c,kind:t.kind,before:t.hp,after});
        this.terrain[p.r][p.c]=after?{kind:t.kind,hp:after}:null;
      }
      // Direct rays pass absent cells. Each solid crate loses at most one
      // layer per clear wave, whether hit directly or beside a matched tile.
      for(const p of [...cells,...created])for(const q of [{r:p.r-1,c:p.c},{r:p.r+1,c:p.c},{r:p.r,c:p.c-1},{r:p.r,c:p.c+1}]){
        if(!this._inside(q))continue;const crate=this.blockers[q.r][q.c];
        // Normal neighbouring matches must match the marked vegetable. A ray,
        // explosion or the common hammer hits a crate directly regardless of color.
        const hitColor=advancedLayout(this.layoutRevision)&&!protectedCells.has(key(p))?color(p.tile):p.tile.type;
        if(crate&&(crate.color===undefined||crate.color===hitColor))blockerHits.set(key(q),q);
      }
      const blockerHit=[];
      for(const p of blockerHits.values()){
        const crate=this.blockers[p.r][p.c],before=crate.hp;
        let after=before-1,chargeAfter=crate.charge;
        if(crate.charge!==undefined){
          if(!this._chargeHits||this._chargeHits.has(key(p)))continue;
          this._chargeHits.add(key(p));chargeAfter=crate.charge+1;after=chargeAfter>=2?0:1;
        }
        this.blockers[p.r][p.c]=after?{...copyBlocker(crate),hp:after,...(crate.charge!==undefined?{charge:chargeAfter}:{})}:null;
        blockerHit.push({...p,kind:'crate',before,after,...(crate.color!==undefined?{color:crate.color}:{}),...(crate.release?{release:crate.release}:{}),
          ...(crate.charge!==undefined?{chargeBefore:crate.charge,chargeAfter}:{}),...(crate.contents?{contents:crate.contents}:{})});
        if(!after&&crate.release==='burst')releasedCrates.push({...p});
        if(!after&&crate.contents){pendingSpawns.push({...p,contents:crate.contents});if(crate.contents==='frost')this._pendingFrost=(this._pendingFrost||0)+1;}
      }
      for (const p of cells) this.board[p.r][p.c] = null;
      for (const p of created) this.board[p.r][p.c] = cloneTile(p.tile);
      this.combo=advancedLayout(this.layoutRevision)?Math.min(65,this.combo+1):this.combo+1;
      const multiplier = Math.min(this.combo, 8);
      const feverMultiplier = this.feverTurns > 0 ? 2 : 1;
      const baseScoreDelta = (cells.length * 60 + created.length * 120 + activated.length * 90) * multiplier * feverMultiplier;
      const selectedBase = cells.filter(cell => cell.tile.type === this.buddy.type).length * 60 +
        created.filter(cell => cell.tile.type === this.buddy.type).length * 120;
      const buddyScoreDelta = Math.floor(selectedBase * multiplier * feverMultiplier * this.perks.matchPercent / 100);
      const buddyFeverDelta = feverMultiplier > 1 ? Math.floor(baseScoreDelta * this.perks.feverScorePercent / 100) : 0;
      const scoreDelta = baseScoreDelta + buddyScoreDelta + buddyFeverDelta;
      this.score += scoreDelta;
      this._scoreParts.matchScore += baseScoreDelta;
      this._scoreParts.buddyMatchBonus += buddyScoreDelta;
      this._scoreParts.buddyFeverBonus += buddyFeverDelta;
      let startedFever = false;
      if (!this.feverTurns) {
        this.feverCharge = Math.min(100, this.feverCharge + cells.length * 4 + created.length * 8);
        if (this.feverCharge === 100) { this.feverTurns = 3; startedFever = true; }
      }
      events.push(this._event('clear', {
        cells, created: created.map(p => ({ r: p.r, c: p.c, tile: cloneTile(p.tile) })),
        activated, scoreDelta, baseScoreDelta, buddyScoreDelta, buddyFeverDelta, combo: this.combo, budsHit, bloomedCells, terrainHit,blockerHit,deliveryHit:[], feverMultiplier,
        ...(releasedCrates.length?{releasedCrates:releasedCrates.map(p=>({...p}))}:{})
      }));
      if (startedFever) events.push(this._event('feverStart'));
      if(releasedCrates.length){
        const affected=new Map();for(const p of releasedCrates)for(let r=p.r-1;r<=p.r+1;r++)for(let c=p.c-1;c<=p.c+1;c++){const q={r,c};if(this._inside(q))affected.set(key(q),q);}
        // Each released crate is already removed. A following wave can release
        // adjacent crates, so the chain is finite and each one explodes once.
        this._clear([...affected.values()],[],events,new Map(),new Set(),pendingSpawns);
      }
      // New contents survive all waves in this clearing group; gravity and a
      // subsequent cascade may then interact with the now-visible new block.
      if(spawnQueue===null)this._spawnCrateContents(pendingSpawns,events);
    }

    // A delivery piece has a display type, but no match color. Hint previews
    // and actual clears must resolve that partner through this same rule.
    _rainbowTarget(partner) {
      const type=color(partner);
      return type===null?this._mostCommonColor():type;
    }

    _mostCommonColor() {
      const totals = Array(this.types).fill(0);
      for (const row of this.board) for (const tile of row) if (color(tile)!==null) totals[tile.type]++;
      return totals.indexOf(Math.max(...totals));
    }

    _fall(events) {
      const before=new Map(this.delivery.filter(piece=>!piece.delivered).map(piece=>[piece.id,{r:piece.r,c:piece.c}]));
      // Each disconnected segment has its own supply. Void, solid crates and
      // frozen tiles are boundaries; surviving tile IDs never cross them.
      const compact=()=>{
        for(let c=0;c<this.cols;c++){
          let segment=[];
          const fill=()=>{
            if(!segment.length)return;
            const survivors=segment.map(r=>this.board[r][c]).filter(Boolean);
            const supply=segment.length-survivors.length;
            const tiles=[...Array.from({length:supply},()=>this._tile()),...survivors];
            segment.forEach((r,index)=>{this.board[r][c]=tiles[index];});segment=[];
          };
          for(let r=0;r<this.rows;r++){
            const p={r,c};
            if(!this._occupiable(p)){fill();this.board[r][c]=null;}
            else if(this.terrain[r][c]?.kind==='frost'){fill();if(!this.board[r][c])this.board[r][c]=this._tile();}
            else segment.push(r);
          }
          fill();
        }
      };
      for(let pass=0;pass<=this.delivery.length;pass++){
        compact();this._syncDelivery();
        let delivered=false;
        for(const exit of this.deliveryExits){
          const tile=this.board[exit.r][exit.c];
          if(tile?.kind!=='delivery')continue;
          const piece=this.delivery.find(value=>value.id===tile.deliveryId);
          piece.delivered=true;piece.r=exit.r;piece.c=exit.c;
          this.board[exit.r][exit.c]=null;delivered=true;
        }
        if(!delivered)break;
      }
      this._syncDelivery();
      const deliveryHit=this.delivery.filter(piece=>before.has(piece.id)&&(piece.delivered||piece.r!==before.get(piece.id).r||piece.c!==before.get(piece.id).c)).map(piece=>({id:piece.id,c:piece.c,fromC:before.get(piece.id).c,before:before.get(piece.id).r,after:piece.r,delivered:piece.delivered}));
      events.push(this._event('fall',{deliveryHit}));
    }

    _reshuffle(events) {
      const positions=[],fixed=new Map();
      for(let r=0;r<this.rows;r++)for(let c=0;c<this.cols;c++){
        const tile=this.board[r][c];if(!tile)continue;
        const p={r,c};
        if(this._frozen(p)||tile.kind==='delivery')fixed.set(key(p),cloneTile(tile));
        else positions.push(p);
      }
      const original=positions.map(p=>cloneTile(this.board[p.r][p.c]));
      for(let attempt=0;attempt<250;attempt++){
        const tiles=original.slice();
        for(let i=tiles.length-1;i>0;i--){const j=Math.floor(this._random()*(i+1));[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}
        positions.forEach((p,index)=>{this.board[p.r][p.c]=tiles[index];});
        if(!this.findMatches().length&&this._legalMoves().length){events.push(this._event('shuffle'));return;}
      }
      const specials=original.filter(tile=>tile.special).map(tile=>tile.special);
      this._fixedGeneration=fixed;
      try{this._generateStableBoard();}finally{delete this._fixedGeneration;}
      const safe=this._legalMoves().flatMap(move=>[move.from,move.to]).find(p=>!fixed.has(key(p)));
      const targets=safe?[safe,...positions.filter(p=>!equal(p,safe))]:positions;
      for(let n=0;n<specials.length;n++){const p=targets[n];this.board[p.r][p.c].special=specials[n];}
      if(this.findMatches().length||!this._legalMoves().length)throw new Error('Reshuffle produced an invalid board.');
      this._syncDelivery();events.push(this._event('shuffle'));
    }

    _finishTurn(events, consumeFever = false) {
      if (consumeFever && this.feverTurns > 0) {
        this.feverTurns--;
        if (!this.feverTurns) {
          this.feverCharge = 0;
          events.push(this._event('feverEnd'));
        }
      }
      this.won = this._goalsMet();
      this.over = !this.won && this.moves <= 0&&!this._awaitingTrapTools();
      if (this.won && this.scoringVersion !== 2 && !this._scoreParts.settled) {
        const bonus = Rewards.completionBonus({ score: this.score, target: this.target, moves: this.moves });
        this._scoreParts.moveBonus = bonus.moveBonus;
        this._scoreParts.efficiencyBonus = bonus.efficiencyBonus;
        this._scoreParts.settled = true;
        this.score = bonus.total;
        events.push(this._event('completionBonus', { ...bonus, scoreDelta: bonus.totalBonus }));
      }
      if (this.won || this.over) events.push(this._event('finish'));
      else if (!this._legalMoves().length) this._reshuffle(events);
    }

    shuffle() {
      if(this.won||this.over)return {valid:false,events:[],reason:'finished'};
      if(!this.tools.shuffle)return {valid:false,events:[],reason:'no-tools'};
      const events=[];this.tools.shuffle--;this.combo=0;
      this._reshuffle(events);return {valid:true,events};
    }

    // The fixed competition hammer affects exactly its selected cell. A
    // special at that cell still activates normally; an adjacent crate may
    // lose one layer through the same adjacency rule as a normal clear.
    blast(position) {
      if(this.won||this.over)return {valid:false,events:[],reason:'finished'};
      if(!this.tools.blast)return {valid:false,events:[],reason:'no-tools'};
      if(!this._inside(position)||this.board[position.r][position.c]?.kind==='delivery')return {valid:false,events:[],reason:'invalid-target'};
      if(!this.blockers[position.r][position.c]&&!this.board[position.r][position.c])return {valid:false,events:[],reason:'invalid-target'};
      const events=[];this.tools.blast--;this.combo=0;this._beginObstacleAction();
      this._clear([{r:position.r,c:position.c}],[],events);
      this._fall(events);this._cascade(events);this._endObstacleAction(events);this._finishTurn(events);
      return {valid:true,events};
    }

    itemCells(id,level=1,target){
      return id==='trap-tool'&&level===1&&this._inside(target)&&this.traps[target.r][target.c]?[{r:target.r,c:target.c}]:[];
    }

    useItem(id,level=1,target){
      if(this.won||this.over)return {valid:false,events:[],reason:'finished'};
      if(id!=='trap-tool')return {valid:false,events:[],reason:'unknown-item'};
      if(level!==1||!this._inside(target))return {valid:false,events:[],reason:'invalid-target'};
      if(!this.trapTools||!this.traps[target.r][target.c])return {valid:false,events:[],reason:'no-trap'};
      this.traps[target.r][target.c]=false;this.trapTools--;
      const cell={r:target.r,c:target.c},events=[this._event('itemUsed',{itemId:id,itemLevel:1,itemTarget:cell,trapsHit:[cell]})];
      this._finishTurn(events);return {valid:true,events};
    }

  }

  return { Game, findMatches, normalizeMask, normalizeBlockers, normalizeTerrain, normalizeDelivery, normalizeTraps, ITEM_IDS, TOOL_LIMITS, REVISION, FUN_REVISION, CULTIVATION_REVISION, LAYOUT_REVISION, PREVIOUS_LAYOUT_REVISION, LAYOUT_REVISIONS, STATE_VERSION, PREVIOUS_STATE_VERSION, LEGACY_STATE_VERSION, SUPPORTED_STATE_VERSIONS, MAX_OBSTACLES, isState };
});

