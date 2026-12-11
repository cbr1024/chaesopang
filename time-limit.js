/* Countdown policy for active play. The app owns pause gates and completion;
 * this read-only model never changes the engine, runs a timer, or writes saves. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.LumiTimeLimit=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const DEFAULT_LIMIT_MS=120000,WARNING_MS=20000,CRITICAL_MS=10000,MAX_LIMIT_MS=604800000;
  const record=value=>value&&typeof value==='object'&&!Array.isArray(value);
  const validLimit=value=>Number.isSafeInteger(value)&&value>0&&value<=MAX_LIMIT_MS;
  const validElapsed=value=>Number.isSafeInteger(value)&&value>=0&&value<=MAX_LIMIT_MS;
  const limitValue=value=>validLimit(value)?value:DEFAULT_LIMIT_MS;

  // Each ten-stage band trims five seconds. Later puzzles keep the
  // 75-second base and allow extra time for each obstacle on the board.
  function stageLimitMs(definition){
    const level=Math.max(1,Number(definition?.id)||1);
    const extra=level>100?Math.min(4,Math.max(0,Number(definition?.design?.obstacleCount)||0))*5:0;
    return (120-5*Math.min(9,Math.floor((level-1)/10))+extra)*1000;
  }
  function remaining(profile,def,continuing){
    const key='competition:'+def.id;
    const saved=continuing?profile.playTimes?.competition:null;
    const clock=restore(saved,key,{limitMs:stageLimitMs(def)});
    return Math.max(0,clock.limitMs-clock.elapsedMs);
  }

  function restore(saved,key,options={}){
    if(typeof key!=='string'||!key.length||key.length>160)throw new TypeError('A time limit needs a round key.');
    const limitMs=limitValue(options?.limitMs);
    // Old saves measured elapsed time without a deadline. Introducing a limit
    // must not make their ongoing round fail retroactively. Start that round's
    // first countdown at zero, then persist limitMs to distinguish later resumes.
    if(record(saved)&&saved.key===key&&validLimit(saved.limitMs)&&validElapsed(saved.elapsedMs)){
      return Object.freeze({key,elapsedMs:saved.elapsedMs,limitMs:saved.limitMs});
    }
    return Object.freeze({key,elapsedMs:0,limitMs});
  }

  function status(clock,options={}){
    const limitMs=limitValue(options?.limitMs),value=clock?.elapsedMs;
    const elapsedMs=typeof value==='number'&&Number.isFinite(value)&&value>=0
      ?Math.min(MAX_LIMIT_MS,Math.floor(value)):0;
    const remainingMs=Math.max(0,limitMs-elapsedMs),seconds=Math.ceil(remainingMs/1000);
    const expired=remainingMs===0,ratio=remainingMs/limitMs,percent=ratio*100;
    const urgency=expired?'expired':remainingMs<=CRITICAL_MS?'critical':remainingMs<=WARNING_MS?'warning':'normal';
    const state=expired?'expired':clock?.running===true?'running':'paused';
    const minutes=Math.floor(seconds/60),tail=seconds%60;
    const duration=minutes?minutes+'분'+(tail?' '+tail+'초':''):seconds+'초';
    return Object.freeze({limitMs,elapsedMs,remainingMs,ratio,percent,seconds,urgency,state,expired,
      label:expired?'시간 종료':urgency==='critical'?'서둘러요':'남은 시간',
      ariaText:expired?'시간이 끝났어요':'남은 시간 '+duration});
  }

  return Object.freeze({DEFAULT_LIMIT_MS,WARNING_MS,CRITICAL_MS,MAX_LIMIT_MS,stageLimitMs,remaining,restore,status});
});
