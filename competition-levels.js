/* Version router: new starts use v3; issued runs and saved boards keep their rules. */
(function(root,factory){
  const node=typeof module==='object'&&module.exports;
  const api=factory(node?require('./competition-levels-v1.js'):root.LumiCompetitionLevelsV1,
    node?require('./competition-levels-v2.js'):root.LumiCompetitionLevelsV2,
    node?require('./competition-levels-v3.js'):root.LumiCompetitionLevelsV3);
  if(node)module.exports=api;if(root)root.LumiCompetitionLevels=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(V1,V2,V3){
  'use strict';
  if(!V1||!V2||!V3)throw new Error('All competition content revisions must load first');
  const CONTENT_REVISION='competition-v3',REVISION='competition-v1';
  const versions=Object.freeze({'competition-v1':V1,'competition-v2':V2,'competition-v3':V3});
  function select(version=CONTENT_REVISION){
    if(!Object.prototype.hasOwnProperty.call(versions,version))throw new RangeError('Unknown competition content revision');
    return versions[version];
  }
  const get=(level,version=CONTENT_REVISION)=>select(version).get(level,version);
  const fixedSeed=(level,version=CONTENT_REVISION)=>select(version).fixedSeed(level,version);
  function revisionForState(state){
    if(!state||typeof state!=='object')throw new TypeError('Missing competition state');
    if(state.layoutRevision===CONTENT_REVISION)return V3.revisionForState(state);
    return V2.revisionForState(state);
  }
  function matchesState(state,level=state?.level){
    try{return select(revisionForState(state)).matchesState(state,level);}catch{return false;}
  }
  const forState=state=>revisionForState(state)===CONTENT_REVISION?V3.forState(state):get(state.level,revisionForState(state));
  const page=(start,count=12,version=CONTENT_REVISION)=>select(version).page(start,count,version);
  return Object.freeze({...V3,REVISION,CONTENT_REVISION,LEGACY_REVISION:REVISION,
    PREVIOUS_CONTENT_REVISION:'competition-v2',SUPPORTED_CONTENT_REVISIONS:Object.freeze(Object.keys(versions)),
    get,options:get,fixedSeed,page,revisionForState,matchesState,forState});
});
