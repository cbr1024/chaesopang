/* Read-only HUD summaries. This module never changes a game or its rules. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.LumiPlayStatus=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const finite=value=>typeof value==='number'&&Number.isFinite(value);
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  const positive=value=>finite(value)&&value>0;
  const kinds=Object.freeze({weed:'잡초',frost:'서리',crate:'상자'});
  const countGrid=(grid,predicate)=>Array.isArray(grid)&&grid.every(Array.isArray)
    ?grid.reduce((sum,row)=>sum+row.filter(predicate).length,0):null;

  function turns(snapshot,options){
    const duel=options.duel&&typeof options.duel==='object'?options.duel:snapshot;
    const requested=options.totalTurns??(options.mode==='duel'?duel.totalTurns:undefined)??snapshot.initialMoves;
    const total=Number.isSafeInteger(requested)&&requested>0?requested:15;
    let done;
    if(options.mode==='duel'&&finite(duel.turn))done=Math.floor(duel.turn);
    else{
      const remaining=options.mode==='duel'&&finite(duel.remainingTurns)?duel.remainingTurns:snapshot.moves;
      done=finite(remaining)?total-Math.ceil(remaining):0;
    }
    done=clamp(done,0,total);
    const ratio=done/total,complete=done===total;
    const label=options.mode==='duel'?'대결 진행':'도전 진행';
    const text=done+'/'+total+'턴',percent=complete?100:Math.min(99,Math.floor(ratio*100));
    return {kind:'turns',label,text,detail:complete?'모든 턴 완료':(total-done)+'턴 남음',
      percent,ratio,complete,completedTurns:done,totalTurns:total,
      ariaText:label+', '+total+'턴 중 '+done+'턴 완료, '+percent+'%'};
  }

  function progress(value,options={}){
    const snapshot=value&&typeof value==='object'?value:{};
    if(options.mode==='daily'||options.mode==='duel')return turns(snapshot,options);
    const goals=[];
    const add=(id,label,target,current)=>{
      if(!positive(target))return;
      const done=clamp(finite(current)?current:0,0,target),ratio=done/target;
      goals.push({id,label,current:done,target,ratio,complete:done>=target});
    };
    const fromRemaining=(id,label,target,remaining)=>{
      // Missing remaining counters mean unknown, not zero remaining.
      add(id,label,target,finite(remaining)?target-Math.max(0,remaining):0);
    };
    const objectives=Array.isArray(snapshot.objectives)?snapshot.objectives:[];
    for(const goal of objectives){
      if(!goal||typeof goal!=='object')continue;
      add('collection-'+goal.type,'친구 모으기',goal.target,
        finite(goal.current)?goal.current:snapshot.collected?.[goal.type]);
    }
    if(positive(snapshot.budsGoal)){
      const remaining=countGrid(snapshot.buds,hp=>finite(hp)&&hp>0);
      add('buds','꽃봉오리',snapshot.budsGoal,finite(snapshot.bloomed)?snapshot.bloomed:
        remaining===null?0:snapshot.budsGoal-remaining);
    }
    for(const [kind,label] of Object.entries(kinds)){
      const target=snapshot.terrainGoal?.[kind];if(!positive(target))continue;
      const counted=countGrid(snapshot.terrain,cell=>cell?.kind===kind);
      const remaining=finite(snapshot.terrainRemaining?.[kind])?snapshot.terrainRemaining[kind]:counted;
      fromRemaining('terrain-'+kind,label,target,remaining);
    }
    if(positive(snapshot.blockersGoal))fromRemaining('blockers','고정 상자',snapshot.blockersGoal,snapshot.blockersRemaining);
    if(positive(snapshot.deliveryGoal)){
      const rows=Array.isArray(snapshot.board)?snapshot.board.length:0;
      const counted=rows>0&&Array.isArray(snapshot.delivery)
        ?snapshot.delivery.filter(seed=>!finite(seed?.r)||seed.r<rows-1).length:null;
      fromRemaining('delivery','씨앗 운반',snapshot.deliveryGoal,
        finite(snapshot.deliveryRemaining)?snapshot.deliveryRemaining:counted);
    }
    if(positive(snapshot.trapGoal)){
      const counted=countGrid(snapshot.traps,Boolean);
      fromRemaining('traps','함정 해제',snapshot.trapGoal,
        finite(snapshot.trapsRemaining)?snapshot.trapsRemaining:counted);
    }
    // Both shipped engines fall back to a score goal when no puzzle goal
    // exists, even when requireScore is false. Bonus star thresholds are not
    // completion goals and must never dilute this progress indicator.
    if(snapshot.requireScore!==false||goals.length===0)add('score','목표 점수',snapshot.target,snapshot.score);
    const totalGoals=goals.length,completedGoals=goals.filter(goal=>goal.complete).length;
    const ratio=totalGoals?goals.reduce((sum,goal)=>sum+goal.ratio,0)/totalGoals:0;
    // A frame can meet every numerical goal before its accepted move settles.
    // Only a completed game is shown as 100%; 99.9% must not round up early.
    const complete=totalGoals>0&&completedGoals===totalGoals&&snapshot.won===true;
    const percent=complete?100:Math.min(99,Math.floor(ratio*100));
    const label='목표 진행',text=percent+'%';
    const detail=!totalGoals?'목표를 준비하고 있어요':complete?'목표 달성':completedGoals+'/'+totalGoals+' 목표 완료';
    return {kind:'goals',label,text,detail,percent,ratio,complete,completedGoals,totalGoals,goals,
      ariaText:label+' '+percent+'%, '+detail};
  }

  function formatDuration(milliseconds,{countdown=false}={}){
    if(!finite(milliseconds))return '--:--';
    const seconds=(countdown?Math.ceil:Math.floor)(Math.max(0,milliseconds)/1000);
    const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds/60)%60;
    const tail=String(minutes).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
    return hours?hours+':'+tail:tail;
  }

  return Object.freeze({progress,formatDuration});
});
