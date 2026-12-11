/* Versioned long-form competition layouts. Existing v1 checkpoints stay canonical. */
(function(root,factory){
  const node=typeof module==='object'&&module.exports;
  const api=factory(node?require('./competition-levels-v1.js'):root.LumiCompetitionLevelsV1);
  if(node)module.exports=api;if(root)root.LumiCompetitionLevelsV2=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(Legacy){
  'use strict';
  if(!Legacy)throw new Error('Competition v1 layouts must load first');
  const REVISION='competition-v1',CONTENT_REVISION='competition-v2',MAX_LEVEL=Legacy.MAX_LEVEL,MAX_DIFFICULTY_BAND=10;
  const SHAPES=[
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
  ];
  const PROFILES=[
    {key:'layered-floor',label:'겹친 바닥',floor:6,frost:3,overlap:true},
    {key:'crate-delivery',label:'상자 길 열기',crates:3,delivery:1,gate:'crate'},
    {key:'color-lock',label:'채소 상자',crates:4,colored:3},
    {key:'burst-chain',label:'연쇄 상자',crates:5,bursts:3},
    {key:'vine-floor',label:'덩굴과 바닥',weed:4,floor:6},
    {key:'twin-delivery',label:'두 갈래 운반',crates:3,frost:2,delivery:2,gate:'mixed'},
    {key:'buried-floor',label:'상자 아래 바닥',crates:4,floor:5,under:true},
    {key:'pocket-lock',label:'좁은 길 열기',crates:4,colored:2,frost:2},
    {key:'burst-gate',label:'연쇄로 길 열기',crates:4,bursts:2,delivery:1,gate:'crate'},
    {key:'color-collection',label:'두 채소 모으기',frost:3,floor:4,second:true},
    {key:'frost-delivery',label:'서리 길 열기',frost:4,floor:4,delivery:1,gate:'frost',overlap:true},
    {key:'color-burst',label:'채소와 연쇄 상자',crates:5,colored:3,bursts:2},
    {key:'cross-floor',label:'갈림길 바닥',floor:8,weed:3},
    {key:'lower-floor',label:'아래쪽 바닥',floor:8,frost:2,bottom:true},
    {key:'layered-vine',label:'겹친 덩굴',weed:5,floor:5,overlap:true},
    {key:'gate-floor',label:'운반과 바닥',crates:3,floor:5,delivery:1,gate:'crate',under:true},
    {key:'mixed-lock',label:'잠긴 구역',crates:4,colored:2,frost:3,floor:3,under:true},
    {key:'burst-floor',label:'연쇄로 바닥 열기',crates:4,bursts:3,floor:6,under:true},
    {key:'charge-lock',label:'연속으로 열기',crates:1,charges:1,floor:3},
    {key:'support-crate',label:'상자 속 가로팡',crates:3,contents:'row',floor:4},
    {key:'frost-crate',label:'상자 속 서리',crates:3,contents:'frost',floor:3,frost:2}
  ];
  const checked=level=>{if(!Number.isSafeInteger(level)||level<1||level>MAX_LEVEL)throw new RangeError('Competition level must be an integer from 1 to '+MAX_LEVEL);return level;};
  const revision=value=>{if(value!==REVISION&&value!==CONTENT_REVISION)throw new RangeError('Unknown competition content revision');return value;};
  const fixedSeed=(level,version=CONTENT_REVISION)=>{checked(level);revision(version);return version===REVISION||level<=20?Legacy.fixedSeed(level):'veggie-competition-v2:'+level;};
  const hash=value=>{let n=2166136261;for(const char of String(value))n=Math.imul(n^char.charCodeAt(0),16777619)>>>0;return n;};
  function random(seed){let n=hash(seed);return()=>{n=(n+0x6D2B79F5)>>>0;let t=Math.imul(n^n>>>15,n|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
  const key=p=>p.r+','+p.c;
  const freeze=value=>{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
  const neighbors=p=>[{r:p.r-1,c:p.c},{r:p.r+1,c:p.c},{r:p.r,c:p.c-1},{r:p.r,c:p.c+1}];
  function transform(source,orientation){
    let grid=source.map(row=>Array.from(row,c=>c==='1'));
    if(orientation>=4)grid=grid.map(row=>row.slice().reverse());
    for(let i=0;i<orientation%4;i++)grid=grid.map((row,r)=>row.map((_,c)=>grid[5-c][r]));
    return grid;
  }
  function lanesFor(mask){
    const lanes=[];
    for(let c=0;c<6;c++){
      let start=0;while(start<6){while(start<6&&!mask[start][c])start++;if(start===6)break;
        let end=start;while(end+1<6&&mask[end+1][c])end++;
        if(end-start>=3)lanes.push({c,start,end});
        start=end+1;
      }
    }
    return lanes;
  }
  // Content continues to vary at high levels; board size and input stay fixed.
  // Density and turn pressure are bounded so a larger ID cannot become an
  // impossible arithmetic escalation.
  function configuration(level){
    const age=level-21,cycle=Math.floor(age/12),slot=age%12;
    const band=Math.min(MAX_DIFFICULTY_BAND,Math.floor(Math.log2(1+age/60)));
    const unlocked=level<25?[0,4,9]:level<31?[0,1,9,10]:level<36?[0,1,4,6,9,10,13]:level<46?[0,1,2,4,6,7,9,10,13,14]:level<56?[0,1,2,3,4,6,7,8,9,10,13,14]:PROFILES.map((_,i)=>i).filter(i=>i<18||i===18&&level>=101||i===19&&level>=141||i===20&&level>=181);
    let profile=unlocked[(slot+cycle*5)%unlocked.length];
    if(level===21)profile=0;if(level===25)profile=1;if(level===31)profile=6;if(level===36)profile=2;if(level===46)profile=3;if(level===56)profile=11;
    if(level===101)profile=18;if(level===141)profile=19;if(level===181)profile=20;
    const relief=slot===11,hard=slot===3||slot===9,challenge=slot===9&&band>=2;
    // A recovery stage never asks for a consecutive-turn lock. Its replacement
    // is a normal profile selected by the same deterministic cycle, not a seed exception.
    if(relief&&PROFILES[profile].charges){const alternatives=unlocked.filter(i=>!PROFILES[i].charges);profile=alternatives[(cycle*5+slot)%alternatives.length];}
    const p={...PROFILES[profile]};
    if(level<61){for(const name of ['crates','frost','floor','weed'])if(p[name])p[name]=Math.max(2,p[name]-2);if(p.colored)p.colored=Math.min(2,p.colored);if(p.bursts)p.bursts=Math.min(2,p.bursts);}
    if(band>=4&&!relief&&!p.charges){if(p.crates)p.crates++;else if(p.floor)p.floor++;else if(p.frost)p.frost++;}
    if(relief){for(const name of ['crates','frost','floor','weed'])if(p[name])p[name]=Math.max(2,p[name]-2);p.colored=Math.min(p.colored||0,1);p.delivery=Math.min(p.delivery||0,1);}
    return {...p,profile,band,slot,cycle,relief,hard:hard&&!relief,challenge,
      types:p.charges?5:level<41?4:level<161||relief?5:6,
      crateHp:p.charges?1:level<61||relief?1:level<401?2:3,
      contentsCount:p.contents?(level<401||relief?1:2):0,
      frostHp:level>=91&&!relief?2:1,floorHp:level>=71&&!relief?2:1,weedHp:level>=111&&!relief?2:1,
      collect:(relief?10:12+Math.min(14,band*2))+(p.second?0:2),
      shape:(cycle*11+slot*7+hash('shape:'+Math.floor(cycle/SHAPES.length)))%SHAPES.length,
      orientation:(cycle+slot*3+hash('orientation:'+cycle))%8,
      traps:!p.charges&&level>80&&slot===6&&cycle%3===1?1:0};
  }
  function make(level,attempt=0){
    const cfg=configuration(level),rng=random(fixedSeed(level)+':layout:'+attempt);
    const shuffle=list=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list;};
    let shapeId=(cfg.shape+attempt*3)%SHAPES.length,orientation=cfg.orientation,mask,lanes;
    for(let rotation=0;rotation<8;rotation++){
      orientation=(cfg.orientation+rotation)%8;mask=transform(SHAPES[shapeId],orientation);lanes=lanesFor(mask);
      if(lanes.length>=(cfg.delivery||0))break;
    }
    if(lanes.length<(cfg.delivery||0))throw new Error('Insufficient delivery lanes');
    const inside=p=>p.r>=0&&p.r<6&&p.c>=0&&p.c<6&&mask[p.r][p.c];
    const positions=[];for(let r=0;r<6;r++)for(let c=0;c<6;c++)if(mask[r][c])positions.push({r,c});
    const footprint=(p,blocked)=>inside(p)&&!blocked.has(key(p))&&[[0,1],[1,0]].some(([dr,dc])=>[-2,-1,0].some(offset=>[0,1,2].every(i=>{const q={r:p.r+(offset+i)*dr,c:p.c+(offset+i)*dc};return inside(q)&&!blocked.has(key(q));})));
    const delivery=[],deliveryExits=[],starts=new Set(),paths=new Map();
    for(const lane of shuffle(lanes.slice()).slice(0,cfg.delivery||0)){
      const piece={id:'parcel-'+(delivery.length+1),r:lane.start,c:lane.c};delivery.push(piece);starts.add(key(piece));
      deliveryExits.push({r:lane.end,c:lane.c});paths.set(lane.c,lane);
    }
    // No cargo means no unused arrows cluttering the board.
    const patches=[];for(let r=0;r<5;r++)for(let c=0;c<4;c++){
      const patch=[0,1].flatMap(dr=>[0,1,2].map(dc=>({r:r+dr,c:c+dc})));
      if(patch.every(p=>inside(p)&&!starts.has(key(p))))patches.push(patch);
    }
    if(!patches.length)throw new Error('No legal-move reserve');
    const orderedPatches=shuffle(patches).sort((a,b)=>a.filter(p=>paths.has(p.c)).length-b.filter(p=>paths.has(p.c)).length);
    const reserve=new Set(orderedPatches[0].map(key));
    const blockers=[],terrain=[],buds=[],traps=[],occupied=new Set(starts);
    const allApproachable=list=>{const blocked=new Set(list.map(key));return list.every(p=>neighbors(p).some(q=>footprint(q,blocked)));};
    const crateCandidates=shuffle(positions.filter(p=>!occupied.has(key(p))&&!reserve.has(key(p))));
    const gates=[];
    for(let i=0;i<delivery.length&&cfg.gate;i++){
      const piece=delivery[i],lane=paths.get(piece.c),kind=cfg.gate==='mixed'?(i%2?'frost':'crate'):cfg.gate;
      const candidates=shuffle(Array.from({length:lane.end-lane.start},(_,j)=>({r:lane.start+j+1,c:lane.c}))).sort((a,b)=>Math.abs(a.r-(lane.end-1))-Math.abs(b.r-(lane.end-1)));
      const gate=candidates.find(p=>!reserve.has(key(p))&&!occupied.has(key(p))&&(kind==='crate'?allApproachable([...blockers,p]):footprint(p,new Set(blockers.map(key)))));
      if(!gate)throw new Error('No reachable delivery gate');
      if(kind==='crate')blockers.push({...gate,kind:'crate',hp:Math.min(2,cfg.crateHp)});
      else terrain.push({...gate,kind:'frost',hp:cfg.frostHp});
      occupied.add(key(gate));gates.push({...gate,kind});
    }
    for(const p of crateCandidates){
      if(blockers.length>=(cfg.crates||0))break;
      if(occupied.has(key(p))||!allApproachable([...blockers,p]))continue;
      if(cfg.charges&&neighbors(p).filter(q=>footprint(q,new Set([...blockers,p].map(key)))).length<3)continue;
      blockers.push({...p,kind:'crate',hp:cfg.crateHp});occupied.add(key(p));
    }
    if(blockers.length!==(cfg.crates||0))throw new Error('Crate layout has no complete match approaches');
    const blocked=new Set(blockers.map(key));
    // Distinct, fixed colors. They remain readable as vegetable silhouettes.
    const colored=shuffle(blockers.slice()).slice(0,Math.min(cfg.colored||0,blockers.length));
    colored.forEach((p,i)=>p.color=(Math.floor(rng()*cfg.types)+i)%cfg.types);
    const burst=shuffle(blockers.slice()).sort((a,b)=>neighbors(b).filter(q=>blocked.has(key(q))).length-neighbors(a).filter(q=>blocked.has(key(q))).length).slice(0,Math.min(cfg.bursts||0,blockers.length));
    burst.forEach(p=>p.release='burst');
    const charged=cfg.charges?blockers.slice(0,cfg.charges):[];
    charged.forEach(p=>{p.hp=1;p.charge=0;});
    if(charged.length!==(cfg.charges||0))throw new Error('Cannot place broadly accessible charge lock');
    const filled=cfg.contents?shuffle(blockers.filter(p=>p.charge===undefined&&!p.release&&footprint(p,new Set()))).slice(0,cfg.contentsCount):[];
    filled.forEach(p=>p.contents=cfg.contents);
    if(filled.length!==cfg.contentsCount)throw new Error('Cannot place accessible crate contents');
    const placeTerrain=(kind,count,hp)=>{
      const existing=terrain.filter(p=>p.kind===kind).length;
      const candidates=shuffle(positions.filter(p=>!occupied.has(key(p))&&!reserve.has(key(p))&&footprint(p,blocked)));
      for(const p of candidates.slice(0,Math.max(0,count-existing))){terrain.push({...p,kind,hp});occupied.add(key(p));}
      if(terrain.filter(p=>p.kind===kind).length!==count)throw new Error('Cannot place terrain');
    };
    placeTerrain('frost',cfg.frost||0,cfg.frostHp);placeTerrain('weed',cfg.weed||0,cfg.weedHp);
    const latentFrost=filled.filter(p=>p.contents==='frost').length;
    if(terrain.filter(p=>p.kind==='frost').length+latentFrost>9)throw new Error('Too many present and latent frost cells');
    const floors=new Map();
    if(cfg.overlap)for(const p of terrain.slice(0,Math.min(3,cfg.floor||0)))floors.set(key(p),{r:p.r,c:p.c,hp:cfg.floorHp});
    if(cfg.under)for(const p of blockers.slice(0,Math.min(3,cfg.floor||0)))if(footprint(p,new Set()))floors.set(key(p),{r:p.r,c:p.c,hp:cfg.floorHp});
    const floorCandidates=shuffle(positions.filter(p=>!starts.has(key(p))&&footprint(p,new Set())));
    if(cfg.bottom)floorCandidates.sort((a,b)=>b.r-a.r);
    for(const p of floorCandidates){if(floors.size>=(cfg.floor||0))break;if(!cfg.under&&blocked.has(key(p)))continue;floors.set(key(p),{...p,hp:cfg.floorHp});}
    if(floors.size!==(cfg.floor||0))throw new Error('Cannot place all floor goals');
    buds.push(...floors.values());
    const trapCandidates=shuffle(positions.filter(p=>!occupied.has(key(p))&&!floors.has(key(p))));
    traps.push(...trapCandidates.slice(0,cfg.traps));
    if(traps.length!==cfg.traps)throw new Error('Cannot place mandatory trap tool target');
    const first=Math.floor(rng()*cfg.types),second=(first+1+Math.floor(rng()*(cfg.types-1)))%cfg.types;
    const objectives=[{type:first,target:cfg.collect}];if(cfg.second)objectives.push({type:second,target:Math.max(9,cfg.collect-3)});
    const layers=list=>list.reduce((sum,p)=>sum+p.hp,0);
    const work=layers(blockers)*1.25+colored.reduce((sum,p)=>sum+p.hp,0)*.65+charged.length*10+latentFrost*2.5+layers(terrain.filter(p=>p.kind==='frost'))*.9+layers(terrain.filter(p=>p.kind==='weed'))*.5+layers(buds)*.5+delivery.length*3+gates.length+objectives.reduce((sum,p)=>sum+p.target,0)*.22;
    const moves=Math.max(24,Math.min(44,Math.round(23+work*.55-Math.min(5,cfg.band*.5)-(cfg.challenge?6:cfg.hard?3:0)+(cfg.relief?5:0))));
    const label=cfg.relief?'쉬어가기':cfg.challenge?'도전':cfg.hard?'어려움':'일반';
    const features=[];
    if(charged.length)features.push('두 번 연속 맞혀 상자 열기');
    else if(filled.some(p=>p.contents==='row'))features.push('상자 속 가로팡 꺼내기');
    else if(latentFrost)features.push('상자 열고 서리 지우기');
    else if(colored.length)features.push('같은 채소로 상자 열기');else if(blockers.length)features.push('상자 열기');
    if(burst.length)features.push('연쇄 상자');if(gates.length)features.push('길을 열고 운반');else if(delivery.length)features.push('운반');
    if(buds.length)features.push('바닥 지우기');if(terrain.some(p=>p.kind==='weed'))features.push('덩굴 제거');
    if(!features.length)features.push('목표 채소 모으기');
    return freeze({id:level,name:level+'단계',rows:6,cols:6,types:cfg.types,moves,target:3600+Math.min(8,cfg.band)*450,requireScore:false,
      objectives,buds,terrain,traps,mask,blockers,delivery,deliveryExits,rulesRevision:REVISION,layoutRevision:CONTENT_REVISION,scoringVersion:4,buddy:{type:0,tier:1},seed:fixedSeed(level),
      shapeId,orientation,difficulty:cfg.band,difficultyLabel:label,instruction:features.slice(0,3).join(' · '),
      design:{profile:cfg.key,band:cfg.band,pace:cfg.relief?'relief':cfg.challenge?'challenge':cfg.hard?'hard':'normal',gateCount:gates.length,coloredCrates:colored.length,burstCrates:burst.length,chargeCrates:charged.length,supportCrates:filled.filter(p=>p.contents==='row').length,frostCrates:latentFrost,overlapGoals:buds.filter(p=>occupied.has(key(p))&&!starts.has(key(p))).length,work:Math.round(work*100)/100,attempt}
    });
  }
  const cache=new Map();
  function get(level,version=CONTENT_REVISION){
    checked(level);revision(version);
    if(version===REVISION||level<=20)return Legacy.get(level);
    const k=version+':'+level;if(cache.has(k))return cache.get(k);
    let definition,lastError;
    for(let attempt=0;attempt<32;attempt++){try{definition=make(level,attempt);break;}catch(error){lastError=error;}}
    if(!definition)throw new Error('Stage '+level+' cannot be constructed: '+lastError?.message);
    if(cache.size>=128)cache.delete(cache.keys().next().value);cache.set(k,definition);return definition;
  }
  function revisionForState(state){
    if(!state||typeof state!=='object')throw new TypeError('Missing competition state');
    if(state.layoutRevision===CONTENT_REVISION&&state.seed===fixedSeed(state.level,CONTENT_REVISION)&&state.level>20)return CONTENT_REVISION;
    if(state.layoutRevision===undefined&&state.seed===Legacy.fixedSeed(state.level))return REVISION;
    throw new TypeError('Unknown competition checkpoint content');
  }
  const grid=(entries,empty,map)=>{const out=Array.from({length:6},()=>Array.from({length:6},()=>empty));for(const p of entries)out[p.r][p.c]=map(p);return out;};
  function matchesState(state,level=state?.level){
    try{
      const version=revisionForState(state);if(version===REVISION)return Legacy.matchesState(state,level);
      const d=get(level,version),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
      if(state.version!==6||state.level!==level||state.rulesRevision!==REVISION||state.scoringVersion!==4||state.layoutRevision!==CONTENT_REVISION||state.seed!==d.seed)return false;
      for(const[field,value]of Object.entries({rows:6,cols:6,types:d.types,initialMoves:d.moves,target:d.target,requireScore:false}))if(state[field]!==value)return false;
      if(!same(state.buddy,d.buddy)||!same(state.objectives,d.objectives)||!same(state.mask,d.mask)||!same(state.deliveryExits,d.deliveryExits))return false;
      if(!same(state.initialBuds,grid(d.buds,0,p=>p.hp))||!same(state.initialTerrain,grid(d.terrain,null,p=>({kind:p.kind,hp:p.hp})))||!same(state.initialTraps,grid(d.traps,false,()=>true)))return false;
      if(!same(state.initialBlockers,grid(d.blockers,null,p=>({kind:'crate',hp:p.hp,...(p.color!==undefined?{color:p.color}:{}),...(p.release?{release:p.release}:{}),...(p.charge!==undefined?{charge:p.charge}:{}),...(p.contents?{contents:p.contents}:{})}))))return false;
      return same(state.initialDelivery,d.delivery.map(p=>({id:p.id,c:p.c,r:p.r,delivered:false})));
    }catch{return false;}
  }
  function forState(state){return get(state.level,revisionForState(state));}
  function page(start,count=12,version=CONTENT_REVISION){checked(start);revision(version);if(!Number.isSafeInteger(count)||count<1||count>100)throw new RangeError('Page size must be 1–100');return Array.from({length:Math.min(count,MAX_LEVEL-start+1)},(_,i)=>get(start+i,version));}
  return Object.freeze({REVISION,CONTENT_REVISION,LEGACY_REVISION:REVISION,MAX_LEVEL,INTRO_LEVELS:20,SHAPE_COUNT:SHAPES.length,PROFILE_COUNT:PROFILES.length,PROFILE_PERIOD:PROFILES.length*12,MAX_DIFFICULTY_BAND,fixedSeed,get,options:get,page,matchesState,revisionForState,forState});
});
