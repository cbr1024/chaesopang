/* Independent competition progress; legacy profile/session remain untouched. */
(function(root,factory){const node=typeof module==='object'&&module.exports;const api=factory(node?require('./competition-levels.js'):root.LumiCompetitionLevels,node?require('./engine-competition.js'):root.LumiCompetitionEngine);if(node)module.exports=api;if(root)root.LumiCompetitionProgress=api;})(globalThis,function(Levels,Engine){
'use strict';
const VERSION=1,MAX_SCORE=1000000000,RECORDS_CODEC_VERSION=1;
const record=x=>x&&typeof x==='object'&&!Array.isArray(x),int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b,own=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
const freeze=value=>{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
// Two safe BMP characters hold one score/stars pair. Neither character can
// need JSON escaping or be a surrogate. Missing levels use the zero pair.
// 63,230² > 3*(1,000,000,000)+3, so all supported scores fit exactly.
const FIRST_START=0x100,FIRST_END=0xd7ff,SECOND_START=0xe000,SECOND_END=0xfffd;
const FIRST_SIZE=FIRST_END-FIRST_START+1,RADIX=FIRST_SIZE+SECOND_END-SECOND_START+1;
const MAX_CODE=MAX_SCORE*3+3,ZERO_PAIR=String.fromCharCode(FIRST_START,FIRST_START);
const recordStates=new WeakMap();
const levelKey=key=>typeof key==='string'&&String(Number(key))===key&&int(Number(key),1,Levels.MAX_LEVEL)?Number(key):0;
const validEntry=item=>record(item)&&int(item.score,0,MAX_SCORE)&&int(item.stars,1,3)&&Object.keys(item).length===2&&own(item,'score')&&own(item,'stars');
const digit=value=>String.fromCharCode(value<FIRST_SIZE?FIRST_START+value:SECOND_START+value-FIRST_SIZE);
const undigit=value=>value>=FIRST_START&&value<=FIRST_END?value-FIRST_START:value>=SECOND_START&&value<=SECOND_END?FIRST_SIZE+value-SECOND_START:-1;
const pair=item=>{const value=item?item.score*3+item.stars:0;return digit(Math.floor(value/RADIX))+digit(value%RADIX);};
function trackedRecords(target={},packed=null,sourcePacked=null,summary=null,dirty=new Set()){
 const keys=summary?null:Object.keys(target);
 const state={target,count:summary?summary.count:keys.length,maxLevel:summary?summary.maxLevel:keys.length?Number(keys[keys.length-1]):0,packed,dirty,sourcePacked};
 Object.freeze(target);recordStates.set(target,state);return target;
}
function replaceRecord(records,level,item){
 if(!int(level,1,Levels.MAX_LEVEL)||!validEntry(item))throw new TypeError('Invalid competition record');
 const before=records[level];if(before&&before.score===item.score&&before.stars===item.stars)return records;
 const prior=recordStates.get(records),target={...records,[level]:Object.freeze({score:item.score,stars:item.stars})};
 const dirty=new Set(prior?.dirty||[]);dirty.add(level);
 const packed=prior&&dirty.size<=128?prior.packed:null;
 if(packed===null)dirty.clear();
 const summary=prior?{count:prior.count+Number(!own(records,String(level))),maxLevel:Math.max(prior.maxLevel,level)}:null;
 return trackedRecords(target,packed,null,summary,dirty);
}

function encodeRecords(records){
 const state=recordStates.get(records);
 if(!state)throw new TypeError('Records must be normalized before packing');
 const length=state.maxLevel*2;
 if(state.packed===null){
  const chunks=[];
  for(let start=1;start<=state.maxLevel;start+=4096){let chunk='';for(let level=start;level<=Math.min(state.maxLevel,start+4095);level++)chunk+=pair(state.target[level]);chunks.push(chunk);}
  state.packed=chunks.join('');state.dirty.clear();
 }else if(state.dirty.size){
  let content=state.packed;
  if(content.length<length)content+=ZERO_PAIR.repeat((length-content.length)/2);
  if(content.length>length)content=content.slice(0,length);
  const dirty=Array.from(state.dirty).filter(level=>level<=state.maxLevel).sort((a,b)=>a-b),chunks=[];let position=0;
  for(const level of dirty){const offset=(level-1)*2;chunks.push(content.slice(position,offset),pair(state.target[level]));position=offset+2;}
  chunks.push(content.slice(position));state.packed=chunks.join('');state.dirty.clear();
 }
 return {version:RECORDS_CODEC_VERSION,levels:state.maxLevel,content:state.packed};
}
function decodeRecords(packed,unlocked=Levels.MAX_LEVEL){
 if(!record(packed)||Object.keys(packed).length!==3||packed.version!==RECORDS_CODEC_VERSION||!int(packed.levels,0,Math.min(unlocked,Levels.MAX_LEVEL))||typeof packed.content!=='string'||packed.content.length!==packed.levels*2)throw new TypeError('Invalid competition records codec');
 const content=packed.content,target={};
 for(let index=0;index<content.length;index+=2){
  const high=undigit(content.charCodeAt(index)),low=undigit(content.charCodeAt(index+1));
  if(high<0||low<0)throw new TypeError('Invalid packed record character');
  const value=high*RADIX+low;
  if(value>MAX_CODE)throw new TypeError('Packed record is out of range');
  if(value){target[index/2+1]=Object.freeze({score:Math.floor((value-1)/3),stars:(value-1)%3+1});}
  else if(index===content.length-2)throw new TypeError('Packed records have trailing empty levels');
 }
 return trackedRecords(target,content,packed);
}
function defaults(){return {version:VERSION,unlocked:1,records:trackedRecords({},''),session:null,nickname:'',onboarded:false};}
function normalize(value,options={}){
 const out=defaults();if(!record(value)||value.version!==VERSION)return out;
 out.unlocked=int(value.unlocked,1,Levels.MAX_LEVEL)?value.unlocked:1;
 out.nickname=typeof value.nickname==='string'&&Array.from(value.nickname).length<=16?value.nickname:'';
 out.onboarded=value.onboarded===true;
 if(own(value,'recordsPacked')){
  if(!own(value,'records'))try{out.records=decodeRecords(value.recordsPacked,out.unlocked);}catch{}
 }else if(record(value.records)){
  const known=recordStates.get(value.records);
  if(options.reuseRecords===true&&known&&known.maxLevel<=out.unlocked)out.records=value.records;
  else{
   const target={};
   for(const key in value.records){if(!own(value.records,key))continue;const level=levelKey(key),item=value.records[key];
    if(!level||level>out.unlocked||!record(item)||!int(item.score,0,MAX_SCORE)||!int(item.stars,1,3))continue;
    target[key]=Object.freeze({score:item.score,stars:item.stars});
   }
   out.records=trackedRecords(target);
  }
 }
 const s=value.session;
 if(record(s)&&int(s.level,1,out.unlocked)&&int(s.maxCombo,0,65)){
  try{const game=Engine.Game.fromState(s.game);if(!game.won&&!game.over&&s.maxCombo>=game.combo&&Levels.matchesState(game.exportState(),s.level))out.session={level:s.level,game:freeze(game.exportState()),maxCombo:s.maxCombo};}catch{}
 }
 return out;
}
function forStorage(value){
 return {version:VERSION,unlocked:value.unlocked,recordsPacked:encodeRecords(value.records),session:value.session,nickname:value.nickname,onboarded:value.onboarded};
}
function comparisonValue(source,normalized){
 if(!record(source)||!own(source,'recordsPacked'))return source;
 const state=recordStates.get(normalized?.records);
 if(own(source,'records')||!record(source.recordsPacked)||!state||state.sourcePacked!==source.recordsPacked)return null;
 const copy={...source,records:normalized.records};delete copy.recordsPacked;return copy;
}
function hasFutureCodec(value){return record(value?.recordsPacked)&&int(value.recordsPacked.version,RECORDS_CODEC_VERSION+1,Number.MAX_SAFE_INTEGER);}
function checkpoint(profile,game,level,maxCombo){
 if(!record(profile?.competition))return false;
 if(!game){profile.competition.session=null;return true;}
 if(!int(level,1,profile.competition.unlocked)||!int(maxCombo,0,65))return false;
 let state;try{state=game.exportState();if(!Levels.matchesState(state,level))return false;}catch{return false;}
 profile.competition.session=!game.won&&!game.over?{level,game:freeze(state),maxCombo:Math.max(maxCombo,game.combo)}:null;
 return true;
}
function complete(profile,game,level){
 if(!record(profile?.competition)||!int(level,1,profile.competition.unlocked)||!game?.won)return {firstClear:false,newBest:false,valid:false};
 try{if(!Levels.matchesState(game.exportState(),level)||!int(game.score,0,MAX_SCORE))return {firstClear:false,newBest:false,valid:false};}catch{return {firstClear:false,newBest:false,valid:false};}
 const p=profile.competition,previous=p.records[level],stars=game.snapshot().stars;
 p.records=replaceRecord(p.records,level,{score:Math.max(previous?.score||0,game.score),stars:Math.max(previous?.stars||0,stars)});
 p.unlocked=Math.max(p.unlocked,Math.min(Levels.MAX_LEVEL,level+1));p.session=null;
 return {firstClear:!previous,newBest:game.score>(previous?.score||0)};
}
function summary(value){const known=recordStates.get(value.records);if(known)return{highestLevel:known.maxLevel,score:known.target[known.maxLevel]?.score||0,completedStages:known.count};const entries=Object.entries(value.records);let highestLevel=0;for(const [key] of entries)highestLevel=Math.max(highestLevel,Number(key));return{highestLevel,score:value.records[highestLevel]?.score||0,completedStages:entries.length};}
return Object.freeze({VERSION,RECORDS_CODEC_VERSION,STATE_VERSION:Engine.STATE_VERSION,REVISION:Levels.REVISION,defaults,normalize,forStorage,comparisonValue,hasFutureCodec,encodeRecords,decodeRecords,checkpoint,complete,summary,restoreGame:state=>Engine.Game.fromState(state)});
});

