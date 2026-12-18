/* Gradual competition curriculum. Every obstacle, including latent frost, shares
 * one four-instance budget. Layout randomness is seeded for resume and replay. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.LumiCompetitionLevelsV3=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const REVISION='competition-v1',CONTENT_REVISION='competition-v3',STATE_VERSION=7;
  const MAX_LEVEL=1000000,INTRO_LEVELS=100,MAX_OBSTACLES=4,FIRST_SHAPE_LEVEL=651,MAX_DIFFICULTY_BAND=10;
  const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
  const MECHANICS=freeze([
    {key:'floor',label:'바닥',unlock:101,cost:1},
    {key:'crate',label:'상자',unlock:151,cost:1},
    {key:'frost',label:'얼음',unlock:201,cost:1},
    {key:'trap',label:'덫',unlock:251,cost:1},
    {key:'delivery',label:'배송',unlock:301,cost:1},
    {key:'weed',label:'덩굴',unlock:351,cost:1},
    {key:'color-lock',label:'채소 상자',unlock:401,cost:1},
    {key:'burst-crate',label:'연쇄 상자',unlock:451,cost:1},
    {key:'charge-lock',label:'연속 타격 상자',unlock:501,cost:1},
    {key:'support-crate',label:'가로팡 상자',unlock:551,cost:1},
    {key:'frost-crate',label:'얼음 상자',unlock:601,cost:2}
  ]);
  const SHAPES=freeze([
    ['111111','111111','111111','111111','111111','111111'],
    ['011110','111111','111111','111111','111111','011110'],
    ['111111','111111','110011','110011','111111','111111'],
    ['011110','011110','111111','111111','011110','011110'],
    ['111111','111111','011110','011110','111111','111111'],
    ['001111','011111','111111','111111','111110','111100'],
    ['110011','111111','111111','111111','111111','111111'],
    ['111111','111111','111011','110111','111111','111111'],
    ['011111','011111','111111','111111','111110','111110'],
    ['111110','111110','011111','011111','111110','111110'],
    ['011111','111111','111101','111101','111111','011111'],
    ['110111','110111','111111','111111','111011','111011'],
    ['111111','011110','111111','111111','011110','111111'],
    ['011110','111111','111111','111111','111111','111111'],
    ['111000','111111','111111','111111','111111','000111'],
    ['111111','111111','111000','111000','111111','111111'],
    ['111111','111111','001111','111100','111111','111111'],
    ['111111','111111','111111','001111','001111','001111'],
    ['111111','111111','111111','111100','111100','111100'],
    ['011111','011111','011111','111110','111110','111110'],
    ['111111','111111','001111','001111','001111','111111'],
    ['111111','111111','110111','111011','111111','111111'],
    ['111110','111110','111111','111111','011111','011111'],
    ['111111','111111','001110','001110','111111','111111'],
    ['111111','111111','011100','011100','111111','111111'],
    ['111111','111111','110011','111111','111111','110011'],
    ['111100','111100','111111','111111','001111','001111'],
    ['001111','001111','111111','111111','111100','111100'],
    ['111111','111011','111011','110111','110111','111111'],
    ['111111','011111','011111','111110','111110','111111'],
    ['111111','111111','111111','011110','011110','011110'],
    ['111111','111111','111111','111011','111011','111111']
  ]);
  const checked=level=>{if(!Number.isSafeInteger(level)||level<1||level>MAX_LEVEL)throw new RangeError('Competition level must be an integer from 1 to '+MAX_LEVEL);return level;};
  const fixedSeed=level=>'veggie-competition-v3:'+checked(level);
  function random(seed){let n=2166136261;for(const char of String(seed))n=Math.imul(n^char.charCodeAt(0),16777619)>>>0;return()=>{n=(n+0x6D2B79F5)>>>0;let t=Math.imul(n^n>>>15,n|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
  const key=p=>p.r+','+p.c;
  const neighbors=p=>[{r:p.r-1,c:p.c},{r:p.r+1,c:p.c},{r:p.r,c:p.c-1},{r:p.r,c:p.c+1}];
  const shuffle=(list,rng)=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list;};
  function transform(source,orientation){let grid=source.map(row=>Array.from(row,c=>c==='1'));if(orientation>=4)grid=grid.map(row=>row.slice().reverse());for(let i=0;i<orientation%4;i++)grid=grid.map((row,r)=>row.map((_,c)=>grid[5-c][r]));return grid;}
  function lanesFor(mask){const lanes=[];for(let c=0;c<6;c++){let start=0;while(start<6){while(start<6&&!mask[start][c])start++;if(start===6)break;let end=start;while(end+1<6&&mask[end+1][c])end++;if(end-start>=3)lanes.push({c,start,end});start=end+1;}}return lanes;}
  // At most 249 orientations, arranged into four shape pools × four cargo
  // counts. Reuse immutable geometry, never a stage's shuffled candidates.
  const pools=[[0],[0,1,8,13],[0,1,8,13,2,7],SHAPES.map((_,i)=>i)];
  const orientationCache=new Map(),geometryCache=new Map();
  function geometriesFor(level,deliveryCount){
    const pool=level<FIRST_SHAPE_LEVEL?0:level<701?1:level<751?2:3;
    const cacheKey=pool*4+deliveryCount;
    if(geometryCache.has(cacheKey))return geometryCache.get(cacheKey);
    const choices=[];
    for(const shapeId of pools[pool])for(let orientation=0;orientation<(shapeId===0?1:8);orientation++){
      const id=shapeId*8+orientation;
      if(!orientationCache.has(id)){
        const mask=transform(SHAPES[shapeId],orientation),lanes=lanesFor(mask);
        const positions=[],patches=[];
        for(let r=0;r<6;r++)for(let c=0;c<6;c++)if(mask[r][c])positions.push({r,c});
        for(let r=0;r<5;r++)for(let c=0;c<4;c++){
          const patch=[0,1].flatMap(dr=>[0,1,2].map(dc=>({r:r+dr,c:c+dc})));
          if(patch.every(p=>mask[p.r][p.c]))patches.push(patch);
        }
        orientationCache.set(id,freeze({shapeId,orientation,mask,lanes,positions,patches}));
      }
      const geometry=orientationCache.get(id);
      if(geometry.lanes.length>=deliveryCount)choices.push(geometry);
    }
    geometryCache.set(cacheKey,Object.freeze(choices));
    return choices;
  }
  function configuration(level){
    const rng=random(fixedSeed(level)+':configuration'),onboarding=level<=INTRO_LEVELS;
    const unlocked=MECHANICS.filter(m=>level>=m.unlock),band=onboarding?0:Math.min(MAX_DIFFICULTY_BAND,Math.floor((level-101)/100));
    const learning=!onboarding&&level<FIRST_SHAPE_LEVEL&&(level-101)%50<5;
    const roll=rng(),pace=onboarding?'onboarding':learning||roll<.2?'relief':roll>.8?'hard':'normal';
    let budget=0;
    if(!onboarding){
      // All weights stay positive: high stages can still contain one obstacle.
      const pressure=Math.min(1,band/MAX_DIFFICULTY_BAND);
      const weights=pace==='relief'?[.52,.28,.14,.06]:pace==='hard'?[.2-.08*pressure,.25-.04*pressure,.3,.25+.12*pressure]:[.4-.18*pressure,.3-.03*pressure,.2+.07*pressure,.1+.14*pressure];
      const pick=rng();let cumulative=0;budget=MAX_OBSTACLES;
      for(let i=0;i<weights.length;i++){cumulative+=weights[i];if(pick<cumulative){budget=i+1;break;}}
    }
    const selected=[];let remaining=budget;
    while(remaining>0){
      const eligible=unlocked.filter(m=>m.cost<=remaining&&(m.key!=='delivery'||selected.filter(x=>x.key==='delivery').length<3)&&(m.key!=='charge-lock'||!selected.some(x=>x.key==='charge-lock')));
      const mechanic=eligible[Math.floor(rng()*eligible.length)];
      if(!mechanic)throw new Error('Obstacle budget cannot be filled');
      selected.push(mechanic);remaining-=mechanic.cost;
    }
    const charge=selected.some(m=>m.key==='charge-lock');
    return {onboarding,unlocked,band,learning,pace,budget,selected,types:charge?5:level>=751&&pace==='hard'?6:level>=401?5:4};
  }
  function make(level,cfg,attempt){
    const rng=random(fixedSeed(level)+':layout:'+attempt),deliveryCount=cfg.selected.filter(m=>m.key==='delivery').length;
    const geometries=geometriesFor(level,deliveryCount);
    const geometry=geometries[Math.floor(rng()*geometries.length)];
    if(!geometry)throw new Error('No shape has enough delivery lanes');
    const {shapeId,orientation,mask,positions}=geometry;
    const inside=p=>p.r>=0&&p.r<6&&p.c>=0&&p.c<6&&mask[p.r][p.c];
    const delivery=[],deliveryExits=[],paths=new Set(),occupied=new Set();
    for(const lane of shuffle(geometry.lanes.slice(),rng).slice(0,deliveryCount)){
      const piece={id:'parcel-'+(delivery.length+1),r:lane.start,c:lane.c};delivery.push(piece);occupied.add(key(piece));
      deliveryExits.push({r:lane.end,c:lane.c});for(let r=lane.start;r<=lane.end;r++)paths.add(key({r,c:lane.c}));
    }
    const patches=geometry.patches.filter(patch=>patch.every(p=>!occupied.has(key(p))));
    if(!patches.length)throw new Error('No legal-swap reserve');
    const reserve=new Set(shuffle(patches,rng)[0].map(key));
    const blockers=[],terrain=[],buds=[],traps=[];
    const blockedSet=()=>new Set([...blockers.map(key),...delivery.map(key)]);
    const frostSet=()=>new Set(terrain.filter(p=>p.kind==='frost').map(key));
    const footprint=(p,solid,frozen,allowSelfFrost=false)=>inside(p)&&!solid.has(key(p))&&(!frozen.has(key(p))||allowSelfFrost)&&[[0,1],[1,0]].some(([dr,dc])=>[-2,-1,0].some(offset=>[0,1,2].every(i=>{const q={r:p.r+(offset+i)*dr,c:p.c+(offset+i)*dc};return inside(q)&&!solid.has(key(q))&&(!frozen.has(key(q))||allowSelfFrost&&key(q)===key(p));})));
    const approachable=(solid,frozen)=>blockers.every(p=>neighbors(p).filter(q=>footprint(q,solid,frozen)).length>=(p.charge!==undefined?3:1));
    const available=()=>shuffle(positions.filter(p=>!occupied.has(key(p))&&!reserve.has(key(p))&&!paths.has(key(p))),rng);
    const plainCrate=p=>p.kind==='crate'&&p.color===undefined&&p.release===undefined&&p.charge===undefined&&p.contents===undefined;
    // Advanced combinations only move existing budgeted objects. Separate
    // randomness leaves the rest of the curriculum independent of these rolls.
    const combine=random(fixedSeed(level)+':combination:'+attempt);
    const advanced=level>=751&&cfg.pace!=='relief';
    const gateKinds=cfg.selected.filter(m=>m.key==='crate'||m.key==='frost');
    const gateKind=advanced&&deliveryCount&&gateKinds.length&&combine()<.5?gateKinds[Math.floor(combine()*gateKinds.length)].key:null;
    const gateAt=p=>paths.has(key(p));
    const gateCount=()=>blockers.filter(gateAt).length+terrain.filter(gateAt).length;
    const candidatesFor=kind=>{
      const normal=available();
      if(kind!==gateKind||gateCount())return normal;
      const gates=shuffle(positions.filter(p=>gateAt(p)&&!occupied.has(key(p))&&!reserve.has(key(p))),combine);
      // A failed gate candidate falls back to a normal position.
      return gates.concat(normal);
    };
    const hp=(maximum=2)=>level<701||cfg.pace==='relief'?1:1+(rng()<(cfg.pace==='hard'?.45:.25)?1:0)+(maximum===3&&level>=1051&&cfg.pace==='hard'&&rng()<.18?1:0);
    const crateKinds=new Set(['crate','color-lock','burst-crate','charge-lock','support-crate','frost-crate']);
    const crates=cfg.selected.filter(m=>crateKinds.has(m.key)).sort((a,b)=>Number(b.key==='charge-lock')-Number(a.key==='charge-lock'));
    for(const mechanic of crates){
      let placed=false;
      for(const p of candidatesFor(mechanic.key)){
        const crate={...p,kind:'crate',hp:mechanic.key==='charge-lock'||gateAt(p)?1:hp(3)};
        if(mechanic.key==='color-lock')crate.color=Math.floor(rng()*cfg.types);
        if(mechanic.key==='burst-crate')crate.release='burst';
        if(mechanic.key==='charge-lock')crate.charge=0;
        if(mechanic.key==='support-crate')crate.contents='row';
        if(mechanic.key==='frost-crate')crate.contents='frost';
        blockers.push(crate);
        const solid=blockedSet();
        const valid=approachable(solid,new Set())&&blockers.every(b=>!b.contents||footprint(b,new Set([...solid].filter(k=>k!==key(b))),new Set()));
        if(valid){occupied.add(key(p));placed=true;break;}blockers.pop();
      }
      if(!placed)throw new Error('No approachable '+mechanic.key+' position');
    }
    for(const mechanic of cfg.selected.filter(m=>m.key==='frost'||m.key==='weed')){
      let placed=false;
      for(const p of candidatesFor(mechanic.key)){
        terrain.push({...p,kind:mechanic.key,hp:gateAt(p)?1:hp()});
        const solid=blockedSet(),frozen=frostSet();
        const valid=terrain.every(t=>footprint(t,solid,frozen,t.kind==='frost'))&&approachable(solid,frozen)&&blockers.every(b=>!b.contents||footprint(b,new Set([...solid].filter(k=>k!==key(b))),frozen));
        if(valid){occupied.add(key(p));placed=true;break;}terrain.pop();
      }
      if(!placed)throw new Error('No accessible '+mechanic.key+' position');
    }
    const layers=[...blockers.filter(plainCrate),...terrain].filter(p=>!gateAt(p));
    let overlapGoals=0;
    for(const mechanic of cfg.selected.filter(m=>m.key==='floor'||m.key==='trap')){
      const normal=available().find(p=>mechanic.key==='trap'||footprint(p,blockedSet(),frostSet()));
      let p=normal;
      if(advanced&&mechanic.key==='floor'&&layers.length&&!overlapGoals&&combine()<.5){
        // A floor under a crate must still form a match after opening it.
        // A floor under frost may be hit together with the ice.
        const layer=shuffle(layers.slice(),combine).find(cell=>{
          const solid=blockedSet(),frozen=frostSet();
          solid.delete(key(cell));frozen.delete(key(cell));
          return footprint(cell,solid,frozen);
        });
        if(layer){p={r:layer.r,c:layer.c};overlapGoals++;}
      }
      if(!p)throw new Error('No accessible '+mechanic.key+' position');
      occupied.add(key(p));if(mechanic.key==='floor')buds.push({...p,hp:hp()});else traps.push({...p});
    }
    const latentFrost=blockers.filter(p=>p.contents==='frost').length;
    const physicalObstacleCount=blockers.length+terrain.length+buds.length+traps.length+delivery.length;
    if(physicalObstacleCount+latentFrost!==cfg.budget||cfg.budget>MAX_OBSTACLES)throw new Error('Obstacle budget mismatch');
    const objectiveType=Math.floor(rng()*cfg.types),objectives=[{type:objectiveType,target:18}];
    const countKind=id=>cfg.selected.filter(m=>m.key===id).length;
    const gates=gateCount();
    const work=blockers.reduce((n,p)=>n+p.hp,0)+buds.reduce((n,p)=>n+p.hp*.5,0)+terrain.reduce((n,p)=>n+p.hp*.7,0)+delivery.length*3+countKind('charge-lock')*8+latentFrost*2+gates*2+overlapGoals;
    const moves=cfg.onboarding?34:Math.max(25,Math.min(40,Math.round(28+work*.5+(cfg.pace==='relief'?4:cfg.pace==='hard'?-2:0))));
    const instructions={floor:'바닥 지우기',crate:'상자 열기',frost:'얼음 지우기',trap:'도구로 덫 해제',delivery:'아래로 배송하기',weed:'덩굴 제거',
      'color-lock':'같은 채소로 상자 열기','burst-crate':'연쇄 상자 열기','charge-lock':'두 번 연속 맞혀 상자 열기','support-crate':'상자 속 가로팡 꺼내기','frost-crate':'상자 열고 얼음 지우기'};
    const features=Array.from(new Set(cfg.selected.map(m=>m.key)));
    if(gates)instructions.delivery='길을 열고 배송하기';
    if(overlapGoals)instructions.floor='겹친 바닥 지우기';
    const introduced=MECHANICS.find(m=>m.unlock===level),next=MECHANICS.find(m=>m.unlock>level);
    return freeze({id:level,name:level+'단계',rows:6,cols:6,types:cfg.types,moves,target:3600,requireScore:false,
      objectives,buds,terrain,traps,mask,blockers,delivery,deliveryExits,rulesRevision:REVISION,layoutRevision:CONTENT_REVISION,scoringVersion:4,buddy:{type:0,tier:1},seed:fixedSeed(level),
      shapeId,orientation,difficulty:cfg.band,difficultyLabel:cfg.onboarding?'적응':cfg.pace==='relief'?'쉬어가기':cfg.pace==='hard'?'어려움':'일반',
      instruction:features.length?features.map(id=>instructions[id]).join(' · '):'목표 채소 모으기',
      curriculum:{phase:cfg.onboarding?'onboarding':level<FIRST_SHAPE_LEVEL?'mechanics':'shapes',introduced:introduced?.key||null,nextUnlock:next?{key:next.key,level:next.unlock}:null,unlocked:cfg.unlocked.map(m=>m.key),shapesUnlocked:level>=FIRST_SHAPE_LEVEL},
      design:{profile:cfg.onboarding?'onboarding':'mixed-'+features.join('+'),band:cfg.band,pace:cfg.pace,learning:cfg.learning,
        obstacleCount:cfg.budget,physicalObstacleCount,latentObstacles:latentFrost,maxObstacles:MAX_OBSTACLES,unlockedMechanics:cfg.unlocked.map(m=>m.key),
        gateCount:gates,coloredCrates:countKind('color-lock'),burstCrates:countKind('burst-crate'),chargeCrates:countKind('charge-lock'),supportCrates:countKind('support-crate'),frostCrates:latentFrost,overlapGoals,work:Math.round(work*100)/100,attempt}
    });
  }
  const cache=new Map();
  function get(level){
    checked(level);if(cache.has(level))return cache.get(level);
    const cfg=configuration(level);let definition,lastError;
    for(let attempt=0;attempt<64;attempt++){try{definition=make(level,cfg,attempt);break;}catch(error){lastError=error;}}
    if(!definition)throw new Error('Stage '+level+' cannot be constructed: '+lastError?.message);
    if(cache.size>=128)cache.delete(cache.keys().next().value);cache.set(level,definition);return definition;
  }
  function revisionForState(state){if(!state||typeof state!=='object'||state.layoutRevision!==CONTENT_REVISION||state.seed!==fixedSeed(state.level))throw new TypeError('Unknown competition checkpoint content');return CONTENT_REVISION;}
  const grid=(entries,empty,map)=>{const result=Array.from({length:6},()=>Array.from({length:6},()=>empty));for(const p of entries)result[p.r][p.c]=map(p);return result;};
  function matchesState(state,level=state?.level){
    try{
      revisionForState(state);const d=forState(state),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
      if(state.version!==STATE_VERSION||state.level!==level||state.rulesRevision!==REVISION||state.scoringVersion!==4)return false;
      for(const [field,value]of Object.entries({rows:6,cols:6,types:d.types,initialMoves:d.moves,target:d.target,requireScore:false}))if(state[field]!==value)return false;
      if(!same(state.buddy,d.buddy)||!same(state.objectives,d.objectives)||!same(state.mask,d.mask)||!same(state.deliveryExits,d.deliveryExits))return false;
      if(!same(state.initialBuds,grid(d.buds,0,p=>p.hp))||!same(state.initialTerrain,grid(d.terrain,null,p=>({kind:p.kind,hp:p.hp})))||!same(state.initialTraps,grid(d.traps,false,()=>true)))return false;
      if(!same(state.initialBlockers,grid(d.blockers,null,p=>({kind:'crate',hp:p.hp,...(p.color!==undefined?{color:p.color}:{}),...(p.release?{release:p.release}:{}),...(p.charge!==undefined?{charge:p.charge}:{}),...(p.contents?{contents:p.contents}:{})}))))return false;
      return same(state.initialDelivery,d.delivery.map(p=>({id:p.id,c:p.c,r:p.r,delivered:false})));
    }catch{return false;}
  }
  function page(start,count=12){checked(start);if(!Number.isSafeInteger(count)||count<1||count>100)throw new RangeError('Page size must be 1–100');return Array.from({length:Math.min(count,MAX_LEVEL-start+1)},(_,i)=>get(start+i));}
  // Already issued v3 boards retain the exact move allowance used to score them.
  function beforeFixedMoves(level){
    const current=get(level);
    if(level>INTRO_LEVELS||level<=10)return current;
    return Object.freeze({...current,moves:34-Math.floor((level-1)/10)});
  }
  function forState(state){
    revisionForState(state);
    const current=get(state.level);
    if(current.moves===state.initialMoves)return current;
    const old=beforeFixedMoves(state.level);
    if(old.moves!==state.initialMoves)throw new TypeError('Unknown competition move allowance');
    return old;
  }
  return freeze({REVISION,CONTENT_REVISION,STATE_VERSION,MAX_LEVEL,INTRO_LEVELS,MAX_OBSTACLES,FIRST_SHAPE_LEVEL,MAX_DIFFICULTY_BAND,SHAPE_COUNT:SHAPES.length,PROFILE_COUNT:MECHANICS.length,MECHANICS,fixedSeed,get,beforeFixedMoves,options:get,page,matchesState,revisionForState,forState});
});
