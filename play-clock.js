/* Active play time only. The app owns running/paused gates and persistence.
 * This clock has no countdown, expiry, game outcome, DOM, or scheduled work. */
(function(root,factory){
  'use strict';
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.LumiPlayClock=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
  'use strict';
  const VERSION=1,MAX_ELAPSED_MS=Number.MAX_SAFE_INTEGER;
  const elapsedValue=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0
    ?Math.floor(Math.min(value,MAX_ELAPSED_MS)):0;
  const defaultNow=()=>typeof root?.performance?.now==='function'
    ?root.performance.now():Date.now();
  function optionsObject(value){
    if(!value||typeof value!=='object'||Array.isArray(value))throw new TypeError('Play clock options must be an object.');
    if(value.running!==undefined&&typeof value.running!=='boolean')throw new TypeError('Play clock running must be boolean.');
    return value;
  }
  function create(options={}){
    optionsObject(options);
    const now=options.now===undefined?defaultNow:options.now;
    if(typeof now!=='function')throw new TypeError('Play clock now must be a function.');
    let elapsed=elapsedValue(options.elapsedMs),running=options.running===true;
    let lastNow=null,anchor=null;
    function readNow(){
      let value;
      try{value=now();}catch{return null;}
      if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>MAX_ELAPSED_MS)return null;
      // A backward reading must never create a second copy of elapsed time
      // when the source catches up. Keep the same high-water mark across pauses.
      lastNow=lastNow===null?value:Math.max(lastNow,value);
      return lastNow;
    }
    function advance(){
      const time=readNow();
      if(time===null)return null;
      if(running&&anchor!==null)elapsed=Math.min(MAX_ELAPSED_MS,elapsed+(time-anchor));
      anchor=time;
      return time;
    }
    const state=()=>Object.freeze({version:VERSION,elapsedMs:Math.floor(elapsed),running});
    // Sampling accounts for actual elapsed time, not the number of callbacks.
    // Fractions stay internal so frequent rendering does not lose milliseconds.
    function sample(){advance();return state();}
    function setRunning(value){
      if(typeof value!=='boolean')throw new TypeError('Play clock running must be boolean.');
      const time=advance();
      if(value!==running){
        running=value;
        // If the transition's reading failed, wait for a fresh valid anchor.
        // Reusing a pre-pause anchor would charge time spent outside gameplay.
        anchor=time;
      }
      return state();
    }
    function reset(value={}){
      optionsObject(value);
      elapsed=elapsedValue(value.elapsedMs);running=value.running===true;
      anchor=readNow();
      return state();
    }
    anchor=readNow();
    return Object.freeze({setRunning,sample,snapshot:sample,reset});
  }
  return Object.freeze({VERSION,MAX_ELAPSED_MS,create});
});
