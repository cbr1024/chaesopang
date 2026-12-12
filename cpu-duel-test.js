/* Local-only 1:1 CPU transport for the explicit ?cpuTest=1 QA entry.
 * The existing human duel engine and UI are used without any ranking writes.
 * No accounts, simulated human identities or test records reach the server. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./online-duel-core.js'):root.LumiOnlineDuel);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.LumiCpuDuelTest=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(Core){
  'use strict';
  const TURN_MS=5000,START_MS=3000,DURATION_MS=120000;
  const enabled=()=>typeof location!=='undefined'&&new URLSearchParams(location.search).get('cpuTest')==='1';
  function error(code,reason,status=400){return Object.assign(new Error(reason||code),{code,reason,status});}
  function cpuAction(game){
    const own=game.sides[1],turn=15-game.games[1].moves+1,other=game.games[0];
    const candidates=[];
    // Existing and incoming locks are tried transactionally by the shared engine.
    const incoming=own.pending.filter(p=>p.dueTurn<=turn).flatMap(p=>p.targets);
    if(own.supplies['trap-tool']){
      for(const p of [...own.hazards,...incoming])candidates.push({kind:'item',id:'trap-tool',target:{r:p.r,c:p.c}});
    }
    if(own.pending.length&&own.supplies.shield&&!own.shield)candidates.push({kind:'attack',id:'shield'});
    const attack=turn===7?'frost':[3,11].includes(turn)?'vine':null;
    if(attack&&own.supplies[attack]&&other.moves>1)candidates.push({kind:'attack',id:attack});
    if([5,10].includes(turn)&&own.supplies.hammer){
      const cells=game.games[1].board.flatMap((row,r)=>row.map((tile,c)=>({r,c,tile})));
      cells.sort((a,b)=>Number(Boolean(b.tile?.special))-Number(Boolean(a.tile?.special)));
      for(const p of cells)candidates.push({kind:'item',id:'hammer',target:{r:p.r,c:p.c}});
    }
    const moves=game.legalMoves(1),hint=game.games[1].hint();
    if(hint&&moves.some(m=>m.from.r===hint.from.r&&m.from.c===hint.from.c&&m.to.r===hint.to.r&&m.to.c===hint.to.c))candidates.push({kind:'play',from:hint.from,to:hint.to});
    for(const m of moves)candidates.push({kind:'play',from:m.from,to:m.to});
    candidates.push({kind:'pass'});
    for(const action of candidates){const result=game.act(1,action);if(result.valid)return result;}
    throw new Error('CPU has no valid action');
  }
  function create({nickname=()=>'',now=()=>Date.now(),seed=()=>globalThis.crypto?.randomUUID?.()||String(Math.random())}={}){
    let current=null;
    const name=()=>String(nickname()||'').trim();
    function update(){
      if(!current||current.status!=='active')return;
      const time=now(),m=current;
      // A sleeping/backgrounded tab catches up only the scheduled CPU turns
      // before the same fixed deadline. No CPU turn is granted past expiry.
      while(m.nextCpuAt<=time&&m.nextCpuAt<m.endsAt&&!m.game.finished&&m.game.games[1].moves>0){
        cpuAction(m.game);m.nextCpuAt+=TURN_MS;
      }
      if(time>=m.endsAt&&!m.game.finished)m.game.finish('time');
      if(m.game.finished)m.status='finished';
    }
    function view(){
      if(!current)return null;
      const m=current,g=m.game.snapshot(0);
      return {id:m.id,mode:'random',testCpu:true,status:m.status,version:m.game.revision,
        startsAt:new Date(m.startsAt).toISOString(),endsAt:new Date(m.endsAt).toISOString(),
        self:{nickname:m.nickname,buddyType:0,ready:true},opponent:{nickname:'컴퓨터',buddyType:0,ready:true},
        game:g,result:g.result};
    }
    async function request(route,options={}){
      const t=now(),method=String(options.method||'GET').toUpperCase(),body=options.data||{};
      update();
      const reply=(extra={})=>({match:view(),serverTime:new Date(now()).toISOString(),...extra});
      if(route==='/duels/current'&&method==='GET')return reply();
      if(route==='/duels/queue'&&method==='POST'){
        if(current?.status==='active')return reply();
        const key=String(seed()),start=t+START_MS;
        current={id:'cpu-test-'+key,nickname:name()||'나',status:'active',startsAt:start,endsAt:start+DURATION_MS,nextCpuAt:start+TURN_MS,game:Core.create({seed:key}),requests:new Map()};
        return reply();
      }
      const prefix=current?'/duels/'+encodeURIComponent(current.id):'';
      if(!prefix||!route.startsWith(prefix))throw error('DUEL_NOT_FOUND');
      if(route===prefix&&method==='GET')return reply();
      if(route===prefix+'/leave'&&method==='POST'){
        if(current.status==='active'){if(t<current.startsAt)current.status='cancelled';else{current.game.finish('forfeit',0);current.status='finished';}}
        return reply();
      }
      if(route===prefix+'/action'&&method==='POST'){
        if(typeof body.requestId!=='string'||!body.requestId)throw error('DUEL_INVALID_ACTION');
        const prior=current.requests.get(body.requestId),signature=JSON.stringify([body.expectedTurn,body.action]);
        if(prior){if(prior!==signature)throw error('DUEL_REQUEST_REUSED');return reply({duplicate:true,actionResult:{valid:true,events:[]}});}
        if(current.status!=='active')throw error('DUEL_NOT_FOUND','finished',409);
        if(t<current.startsAt)throw error('DUEL_NOT_STARTED',null,409);
        if(body.expectedTurn!==15-current.game.games[0].moves)throw error('DUEL_STALE_TURN',null,409);
        const result=current.game.act(0,body.action);
        if(!result.valid)throw error('DUEL_INVALID_ACTION',result.reason,422);
        current.requests.set(body.requestId,signature);
        if(current.game.finished)current.status='finished';
        return reply({actionResult:{valid:true,events:result.events}});
      }
      throw error('DUEL_NOT_FOUND');
    }
    return Object.freeze({request,nickname:name});
  }
  return Object.freeze({enabled,create,TURN_MS,START_MS,DURATION_MS});
});
