/* Turn-based practice against a deterministic computer opponent.
 * Practice uses equal round supplies and preserves historical saved rules. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./engine-v2.js'):root.LumiEngineV2);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.LumiDuel=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
  'use strict';
  const TURN_LIMIT=15,VERSION=1,REVISION='cpu-duel-2';
  const ITEM_IDS=['leaf','drill','prism','bomb','boomerang','hammer'];
  const SIDES=['player','opponent'],ATTACKS=['vine','frost','shield'];
  const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  const copy=value=>JSON.parse(JSON.stringify(value));
  const point=p=>p&&integer(p.r,0,5)&&integer(p.c,0,5);
  const equal=(a,b)=>a.r===b.r&&a.c===b.c;
  const hash=value=>{let n=2166136261;for(const c of String(value))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return n;};
  const stock=(type,rulesRevision)=>Object.fromEntries([...ITEM_IDS.map((id,i)=>[id,(rulesRevision===REVISION?id==='hammer':i===type)?2:0]),['trap-tool',4],['vine',2],['frost',1],['shield',1]]);
  const initialSide=(type,rulesRevision)=>({type,supplies:stock(type,rulesRevision),shield:0,hazards:[],pending:[],attackSerial:0});
  const newGame=(seed,type)=>new E.Game({rows:6,cols:6,types:6,moves:TURN_LIMIT,target:1000000000000,requireScore:true,seed,buddy:{type,tier:1},rulesRevision:E.CULTIVATION_REVISION});

  class Duel{
    // New matches share neutral engine parameters and common tools. Historical
    // saved matches restore their exact original parameters in fromState.
    constructor({seed,type=0,opponentType=type}={}){
      if(!integer(type,0,5)||!integer(opponentType,0,5))throw new TypeError('Invalid duel player');
      this.seed=seed===undefined?'cpu-'+Date.now()+'-'+Math.floor(Math.random()*0xffffffff):seed;
      if(!(typeof this.seed==='string'&&this.seed.length>0&&this.seed.length<=128||typeof this.seed==='number'&&Number.isFinite(this.seed)))throw new TypeError('Invalid duel seed');
      this.rulesRevision=REVISION;
      this.playerGame=newGame(this.seed,0);this.opponentGame=newGame(this.seed,0);
      this.sides={player:initialSide(0,REVISION),opponent:initialSide(0,REVISION)};
      this.lastOpponentAction=null;
      this.endedReason=null;
    }

    _game(side){return side==='player'?this.playerGame:this.opponentGame;}
    _other(side){return side==='player'?'opponent':'player';}
    _turn(side){return TURN_LIMIT-this._game(side).moves;}
    get finished(){return this.endedReason==='time'||this.playerGame.moves===0&&this.opponentGame.moves===0;}
    _hazards(side){return this.sides[side].hazards.map(h=>({r:h.r,c:h.c,kind:h.kind,...(h.kind==='frost'?{turns:Math.max(0,h.expiresAfterTurn-this._turn(side))}:{})}));}
    _blocked(side,p){return point(p)&&this.sides[side].hazards.some(h=>equal(h,p));}
    _event(side,kind,extra={}){return {kind,...this._game(side).snapshot(),duelHazards:this._hazards(side),...extra};}

    snapshot(){
      const sideSnapshot=side=>({type:this.sides[side].type,itemId:this.rulesRevision===REVISION?'hammer':ITEM_IDS[this.sides[side].type],score:this._game(side).score,turnsLeft:this._game(side).moves,supplies:{...this.sides[side].supplies},shield:this.sides[side].shield});
      const result=this.finished?{outcome:this.playerGame.score>this.opponentGame.score?'win':this.playerGame.score<this.opponentGame.score?'loss':'draw',playerScore:this.playerGame.score,opponentScore:this.opponentGame.score}:null;
      return {mode:'cpu',opponentLabel:'컴퓨터',turn:this._turn('player'),totalTurns:TURN_LIMIT,remainingTurns:this.playerGame.moves,finished:this.finished,result,...(this.endedReason?{endedReason:this.endedReason}:{}),
        player:sideSnapshot('player'),opponent:sideSnapshot('opponent'),playerHazards:this._hazards('player'),opponentHazards:this._hazards('opponent'),
        pending:{player:copy(this.sides.player.pending),opponent:copy(this.sides.opponent.pending)},lastOpponentAction:this.lastOpponentAction?copy(this.lastOpponentAction):null};
    }

    exportState(){
      return {version:VERSION,mode:'cpu',...(this.rulesRevision?{rulesRevision:this.rulesRevision}:{}),seed:this.seed,playerGame:this.playerGame.exportState(),opponentGame:this.opponentGame.exportState(),sides:copy(this.sides),lastOpponentAction:this.lastOpponentAction?copy(this.lastOpponentAction):null,...(this.endedReason?{endedReason:this.endedReason}:{})};
    }

    static fromState(data){
      const fail=message=>{throw new TypeError('Invalid duel save: '+message);};
      if(!data||data.version!==VERSION||data.mode!=='cpu')fail('version');
      if(data.rulesRevision!==undefined&&data.rulesRevision!==REVISION)fail('rules');
      if(data.endedReason!==undefined&&data.endedReason!=='time')fail('end reason');
      if(!(typeof data.seed==='string'&&data.seed.length>0&&data.seed.length<=128||typeof data.seed==='number'&&Number.isFinite(data.seed)))fail('seed');
      const duel=Object.create(Duel.prototype);duel.seed=data.seed;duel.endedReason=data.endedReason||null;duel.rulesRevision=data.rulesRevision||null;
      duel.playerGame=E.Game.fromState(data.playerGame);duel.opponentGame=E.Game.fromState(data.opponentGame);
      if(duel.playerGame.moves!==duel.opponentGame.moves)fail('unequal turns');
      duel.sides={};
      for(const side of SIDES){
        const value=data.sides?.[side],g=duel._game(side);
        if(!value||!integer(value.type,0,5)||!integer(value.shield,0,1)||!integer(value.attackSerial,0,3))fail('side');
        if(duel.rulesRevision===REVISION&&value.type!==0)fail('neutral player');
        if(g.seed!==data.seed||g.rows!==6||g.cols!==6||g.types!==6||g.initialMoves!==TURN_LIMIT||g.target!==1000000000000||g.buddy.type!==value.type||g.buddy.tier!==1||g.rulesRevision!==E.CULTIVATION_REVISION||!g.requireScore||g.objectives.length||g.budsGoal||g.trapGoal||g._initialDelivery.length||Object.values(g.terrainGoal).some(Boolean))fail('game rules');
        const supplies={};for(const [id,max] of Object.entries(stock(value.type,duel.rulesRevision))){if(!integer(value.supplies?.[id],0,max))fail('supplies');supplies[id]=value.supplies[id];}
        const spent=Object.entries(stock(value.type,duel.rulesRevision)).reduce((n,[id,max])=>n+max-supplies[id],0);
        if(spent>duel._turn(side)||value.attackSerial!==3-supplies.vine-supplies.frost||value.shield&&supplies.shield)fail('action counters');
        if(!Array.isArray(value.hazards)||value.hazards.length>6||!Array.isArray(value.pending)||value.pending.length>3)fail('hazards');
        const seen=new Set(),hazards=value.hazards.map(h=>{
          if(!point(h)||!['vine','frost'].includes(h.kind)||typeof h.id!=='string'||h.id.length>80)fail('hazard');
          const k=h.r+','+h.c;if(seen.has(k))fail('duplicate hazard');seen.add(k);
          if(h.kind==='frost'&&h.expiresAfterTurn!==duel._turn(side)+1)fail('frost expiry');
          return {id:h.id,kind:h.kind,r:h.r,c:h.c,...(h.kind==='frost'?{expiresAfterTurn:h.expiresAfterTurn}:{})};
        });
        const pending=value.pending.map(p=>{
          if(!p||!['vine','frost'].includes(p.kind)||p.by!==duel._other(side)||typeof p.id!=='string'||p.id.length>80||!integer(p.dueTurn,duel._turn(side)+1,Math.min(TURN_LIMIT,duel._turn(side)+2))||!Array.isArray(p.targets)||p.targets.length!==2||p.targets.some(t=>!point(t))||equal(p.targets[0],p.targets[1]))fail('pending attack');
          return {id:p.id,by:p.by,kind:p.kind,dueTurn:p.dueTurn,targets:p.targets.map(p=>({r:p.r,c:p.c}))};
        });
        duel.sides[side]={type:value.type,supplies,shield:value.shield,hazards,pending,attackSerial:value.attackSerial};
      }
      const last=data.lastOpponentAction;
      if(last!==null&&last!==undefined&&(!last||!['play','item','attack','pass'].includes(last.kind)||!integer(last.turn,1,TURN_LIMIT)||last.id!==undefined&&![...ITEM_IDS,'trap-tool',...ATTACKS].includes(last.id)||last.target!==undefined&&!point(last.target)))fail('last action');
      if(last?.scoreGain!==undefined&&!integer(last.scoreGain,0,duel.opponentGame.score))fail('last score gain');
      if(last?.reason!==undefined&&(last.kind!=='pass'||!['no-legal-move','locked-cells','action-unavailable'].includes(last.reason)))fail('last pass reason');
      if(duel._turn('player')?(last?.turn!==duel._turn('player')):Boolean(last))fail('last turn');
      duel.lastOpponentAction=last?{kind:last.kind,turn:last.turn,...(last.id?{id:last.id}:{}),...(last.target?{target:{r:last.target.r,c:last.target.c}}:{}),...(last.scoreGain!==undefined?{scoreGain:last.scoreGain}:{}),...(last.reason?{reason:last.reason}:{})}:null;
      return duel;
    }

    _applyDue(side){
      const own=this.sides[side],turn=this._turn(side)+1,events=[];
      const due=own.pending.filter(p=>p.dueTurn<=turn);own.pending=own.pending.filter(p=>p.dueTurn>turn);
      for(const attack of due){
        if(own.shield){own.shield--;events.push(this._event(side,'duelBlocked',{attack:attack.kind}));continue;}
        for(const p of attack.targets){
          if(own.hazards.some(h=>equal(h,p)))continue;
          own.hazards.push({id:attack.id+'-'+p.r+'-'+p.c,kind:attack.kind,r:p.r,c:p.c,...(attack.kind==='frost'?{expiresAfterTurn:turn+1}:{})});
        }
        events.push(this._event(side,'duelImpact',{attack:attack.kind}));
      }
      return events;
    }

    _pickTargets(side,kind){
      const other=this._other(side),target=this.sides[other],serial=this.sides[side].attackSerial;
      const reserved=[...target.hazards,...target.pending.flatMap(p=>p.targets)];
      const points=Array.from({length:36},(_,i)=>({r:Math.floor(i/6),c:i%6})).filter(p=>!reserved.some(q=>equal(p,q)));
      return points.sort((a,b)=>hash(this.seed+':'+side+':'+serial+':'+kind+':'+a.r+','+a.c)-hash(this.seed+':'+side+':'+serial+':'+kind+':'+b.r+','+b.c)||a.r-b.r||a.c-b.c).slice(0,2);
    }

    _runAction(side,action){
      const g=this._game(side),own=this.sides[side],other=this._other(side);
      if(g.moves<=0)return {valid:false,events:[],reason:'finished'};
      const beforeEvents=this._applyDue(side);let events=[];
      if(action.kind==='play'){
        if(this._blocked(side,action.from)||this._blocked(side,action.to))return {valid:false,events:[],reason:'blocked'};
        const result=g.play(action.from,action.to);if(!result.valid)return result;events=result.events;
      }else if(action.kind==='item'){
        if(![...ITEM_IDS,'trap-tool'].includes(action.id)||!own.supplies[action.id])return {valid:false,events:[],reason:'empty'};
        if(!point(action.target))return {valid:false,events:[],reason:'invalid-target'};
        if(action.id==='trap-tool'){
          const index=own.hazards.findIndex(h=>equal(h,action.target));if(index<0)return {valid:false,events:[],reason:'no-trap'};
          own.hazards.splice(index,1);events.push(this._event(side,'duelItem',{itemId:action.id,itemTarget:{...action.target}}));
        }else{
          const cells=g.itemCells(action.id,1,action.target);
          own.hazards=own.hazards.filter(h=>!cells.some(p=>equal(p,h)));
          const result=g.useItem(action.id,1,action.target);if(!result.valid)return result;events=result.events;
        }
        own.supplies[action.id]--;
      }else if(action.kind==='attack'){
        if(!ATTACKS.includes(action.id)||!own.supplies[action.id])return {valid:false,events:[],reason:'empty'};
        if(action.id==='shield'){
          if(own.shield)return {valid:false,events:[],reason:'shield-active'};
          own.shield=1;
        }else{
          if(this._game(other).moves<=1)return {valid:false,events:[],reason:'too-late'};
          const targets=this._pickTargets(side,action.id);if(targets.length<2)return {valid:false,events:[],reason:'no-space'};
          own.attackSerial++;
          this.sides[other].pending.push({id:side+'-'+own.attackSerial,by:side,kind:action.id,dueTurn:this._turn(other)+2,targets});
        }
        own.supplies[action.id]--;events.push(this._event(side,'duelAttack',{attack:action.id}));
      }else if(action.kind==='pass')events.push(this._event(side,'duelPass'));
      else return {valid:false,events:[],reason:'unknown-action'};
      if(action.kind!=='play'){g.moves--;g._finishTurn(events);}
      for(const event of events)event.duelHazards=this._hazards(side);
      own.hazards=own.hazards.filter(h=>h.kind!=='frost'||h.expiresAfterTurn>this._turn(side));
      events=[...beforeEvents,...events,this._event(side,'duelTurn',{turn:this._turn(side)})];
      return {valid:true,events};
    }

    _cpuAction(){
      const side='opponent',g=this.opponentGame,own=this.sides[side],turn=this._turn(side)+1;
      const scoreBefore=g.score;
      // Resolve announced attacks before choosing: no invisible illegal CPU move.
      const arrivals=this._applyDue(side);
      let action;
      const vine=own.hazards.find(h=>h.kind==='vine'),frost=own.hazards.find(h=>h.kind==='frost');
      if((vine||frost)&&own.supplies['trap-tool'])action={kind:'item',id:'trap-tool',target:{r:(vine||frost).r,c:(vine||frost).c}};
      else if(own.pending.length&&!own.shield&&own.supplies.shield)action={kind:'attack',id:'shield'};
      else if([3,7,11].includes(turn)){
        const id=turn===7?'frost':'vine';if(own.supplies[id]&&this.playerGame.moves>1)action={kind:'attack',id};
      }
      const item=this.rulesRevision===REVISION?'hammer':ITEM_IDS[own.type];
      if(!action&&[5,10].includes(turn)&&own.supplies[item]){
        let target={r:0,c:0},best=-1;
        for(let r=0;r<6;r++)for(let c=0;c<6;c++){
          const cells=g.itemCells(item,1,{r,c});const value=cells.length+cells.filter(p=>g.board[p.r][p.c].special).length*4;
          if(value>best){best=value;target={r,c};}
        }
        action={kind:'item',id:item,target};
      }
      if(!action){
        const candidates=g.legalMoves(),moves=candidates.filter(m=>!this._blocked(side,m.from)&&!this._blocked(side,m.to));
        const hint=g.hint(),move=hint&&moves.find(m=>equal(m.from,hint.from)&&equal(m.to,hint.to))||moves[0];
        action=move?{kind:'play',from:move.from,to:move.to}:{kind:'pass',reason:candidates.length?'locked-cells':'no-legal-move'};
      }
      let result=this._runAction(side,action);
      if(!result.valid){action={kind:'pass',reason:'action-unavailable'};result=this._runAction(side,action);}
      this.lastOpponentAction={kind:action.kind,turn,...(action.id?{id:action.id}:{}),...(action.target?{target:{...action.target}}:{}),scoreGain:g.score-scoreBefore,...(action.reason?{reason:action.reason}:{})};
      result.events=[...arrivals,...result.events];return result;
    }

    _perform(action){
      if(this.finished)return {valid:false,events:[],opponentEvents:[],reason:'finished',finished:true,result:this.snapshot().result};
      // Run transactionally so even an attack arriving on a rejected input cannot
      // spend supplies, tick a hazard, advance the CPU, or change the saved round.
      const draft=Duel.fromState(this.exportState()),result=draft._runAction('player',action);
      if(!result.valid)return {valid:false,events:[],opponentEvents:[],reason:result.reason,finished:false};
      const opponent=draft._cpuAction();
      Object.assign(this.playerGame,draft.playerGame);Object.assign(this.opponentGame,draft.opponentGame);
      this.sides=draft.sides;this.lastOpponentAction=draft.lastOpponentAction;
      const status=this.snapshot();
      return {valid:true,events:result.events,opponentEvents:opponent.events,finished:status.finished,result:status.result};
    }

    play(from,to){return this._perform({kind:'play',from,to});}
    useItem(id,target){return this._perform({kind:'item',id,target});}
    attack(kind){return this._perform({kind:'attack',id:kind});}
    pass(){return this._perform({kind:'pass'});}
    // Time expiry belongs to the duel, not either puzzle's move counter. Keeping
    // both engine saves intact makes interrupted and expired rounds resumable.
    timeout(){if(!this.finished)this.endedReason='time';return this.snapshot();}
    legalMoves(){
      if(this.finished)return [];
      const own=this.sides.player,blocked=own.hazards.slice();let shields=own.shield;
      for(const incoming of own.pending.filter(p=>p.dueTurn<=this._turn('player')+1)){
        if(shields){shields--;continue;}blocked.push(...incoming.targets);
      }
      return this.playerGame.legalMoves().filter(move=>![move.from,move.to].some(p=>blocked.some(h=>equal(h,p))));
    }
    hint(){const moves=this.legalMoves(),hint=this.playerGame.hint();return hint&&moves.find(m=>equal(m.from,hint.from)&&equal(m.to,hint.to))||moves[0]||null;}
  }
  const create=options=>new Duel(options);
  const fromState=value=>Duel.fromState(value);
  const normalize=value=>{try{return fromState(value).exportState();}catch{return null;}};
  return Object.freeze({Duel,create,fromState,normalize,TURN_LIMIT,VERSION,REVISION});
});
