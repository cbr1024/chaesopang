/* Frozen competition-v1 layouts: existing saves and verified run replay. */
/* Deterministic, bounded competition progression. No campaign array mutation. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.LumiCompetitionLevelsV1=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const REVISION='competition-v1',MAX_LEVEL=1000000;
  const SHAPES=Object.freeze([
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
    ['011110','111111','111111','111111','111111','111111']
  ]);
  const INTRO=Object.freeze([
    {shape:0,types:4,collect:6,moves:24},
    {shape:1,types:4,collect:8,moves:26},
    {shape:0,types:5,collect:7,second:6,moves:28},
    {shape:6,types:5,collect:10,moves:28},
    {shape:0,buds:3,collect:6,moves:30},
    {shape:4,buds:4,collect:7,moves:30},
    {shape:1,crates:2,collect:7,moves:30},
    {shape:8,crates:3,collect:8,moves:32},
    {shape:0,frost:2,collect:8,moves:32},
    {shape:2,frost:2,collect:8,moves:34},
    {shape:6,traps:1,collect:9,moves:30},
    {shape:0,delivery:1,collect:6,moves:34},
    {shape:1,crates:3,crateHp:2,collect:6,moves:36},
    {shape:3,buds:3,frost:1,collect:8,moves:34},
    {shape:8,delivery:1,crates:2,collect:7,moves:36},
    {shape:5,collect:10,second:9,moves:34},
    {shape:7,traps:2,buds:3,collect:7,moves:34},
    {shape:11,crates:3,frost:2,collect:8,moves:36},
    {shape:4,delivery:1,frost:2,collect:8,moves:36},
    {shape:12,crates:2,buds:3,traps:1,collect:10,moves:36}
  ]);
  const checked=value=>{if(!Number.isSafeInteger(value)||value<1||value>MAX_LEVEL)throw new RangeError('Competition level must be an integer from 1 to '+MAX_LEVEL);return value;};
  const fixedSeed=level=>'veggie-competition-v1:'+checked(level);
  const hash=value=>{let n=2166136261;for(const char of String(value))n=Math.imul(n^char.charCodeAt(0),16777619)>>>0;return n;};
  function random(seed){let n=hash(seed);return()=>{n=(n+0x6D2B79F5)>>>0;let t=Math.imul(n^n>>>15,n|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
  const freeze=value=>{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
  const key=p=>p.r+','+p.c;
  function transform(source,orientation){
    let grid=source.map(row=>Array.from(row,c=>c==='1'));
    if(orientation>=4)grid=grid.map(row=>row.slice().reverse());
    for(let turn=0;turn<orientation%4;turn++)grid=grid.map((row,r)=>row.map((_,c)=>grid[5-c][r]));
    return grid;
  }
  function configuration(level,rng){
    if(level<=INTRO.length)return {...INTRO[level-1],orientation:0,tier:Math.floor((level-1)/7)};
    const tier=Math.min(5,Math.floor((level-21)/35));
    const mode=Math.floor(rng()*9),relief=level%10===0;
    const config={shape:Math.floor(rng()*SHAPES.length),orientation:Math.floor(rng()*8),tier,types:tier<3?5:6,moves:36+Math.min(4,tier),collect:10+Math.min(6,tier*2)};
    if(relief){config.collect=10;config.moves=34;return config;}
    if(mode===0)config.second=9+tier;
    if(mode===1){config.crates=3+Number(tier>=3);config.crateHp=tier>=2?2:1;}
    if(mode===2){config.frost=2+Number(tier>=3);config.frostHp=tier>=3?2:1;}
    if(mode===3){config.buds=4+Number(tier>=2);config.budHp=tier>=3?2:1;}
    if(mode===4){config.delivery=1+Number(tier>=3);config.collect=8;}
    if(mode===5){config.traps=1+Number(tier>=2);config.crates=2;config.buds=2;}
    if(mode===6){config.crates=3;config.frost=2;config.buds=3;config.collect=8;}
    if(mode===7){config.delivery=1;config.crates=2;config.buds=3;config.collect=8;}
    if(mode===8){config.crates=2;config.frost=2;config.collect=9;config.second=8;}
    return config;
  }
  const cache=new Map();
  function get(level){
    checked(level);
    if(cache.has(level))return cache.get(level);
    const rng=random(fixedSeed(level)+':layout'),config=configuration(level,rng);
    let mask=transform(SHAPES[config.shape],config.orientation);
    if(config.delivery&&!Array.from({length:6},(_,c)=>c).some(c=>mask.every(row=>row[c]))){
      config.orientation=(config.orientation+1)%8;
      mask=transform(SHAPES[config.shape],config.orientation);
    }
    const rows=6,cols=6,types=config.types||5;
    const positions=[];
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(mask[r][c])positions.push({r,c});
    // A free 2×3 patch guarantees the board generator a valid fallback move.
    const patches=[];
    for(let r=0;r<rows-1;r++)for(let c=0;c<cols-2;c++){
      const patch=[0,1].flatMap(dr=>[0,1,2].map(dc=>({r:r+dr,c:c+dc})));
      if(patch.every(p=>mask[p.r][p.c]))patches.push(patch);
    }
    if(!patches.length)throw new Error('Shape has no playable reserve');
    const reserveIndex=Math.floor(rng()*patches.length);
    const shuffle=list=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list;};
    const deliveryExits=Array.from({length:cols},(_,c)=>({r:rows-1,c})).filter(p=>mask[p.r][p.c]);
    const occupied=new Set(),lane=new Set(),delivery=[];
    const lanes=shuffle(Array.from({length:cols},(_,c)=>c).filter(c=>mask.every(row=>row[c])));
    for(const c of lanes.slice(0,config.delivery||0)){
      const r=0;
      delivery.push({id:'parcel-'+(delivery.length+1),r,c});occupied.add(key({r,c}));
      for(let rr=0;rr<rows;rr++)lane.add(key({r:rr,c}));
    }
    // Every shipped delivery definition has a continuous, initially unblocked
    // column. Some transformed shapes have fewer lanes: use those available.
    if(config.delivery&&!delivery.length)throw new Error('Shape has no delivery lane');
    const freePatches=patches.filter(patch=>patch.every(p=>!occupied.has(key(p))));
    if(!freePatches.length)throw new Error('Delivery must preserve a legal swap reserve');
    const reserve=new Set(freePatches[reserveIndex%freePatches.length].map(key));
    const blockers=[],terrain=[],buds=[],traps=[];
    function place(count,accept,build,target){
      const candidates=shuffle(positions.filter(p=>!occupied.has(key(p))&&accept(p)));
      for(const p of candidates.slice(0,count||0)){occupied.add(key(p));target.push(build(p));}
      if(target.length!==(count||0))throw new Error('Layout cannot place every requested goal');
    }
    const inside=p=>p.r>=0&&p.r<6&&p.c>=0&&p.c<6&&mask[p.r][p.c];
    const neighbors=p=>[{r:p.r-1,c:p.c},{r:p.r+1,c:p.c},{r:p.r,c:p.c-1},{r:p.r,c:p.c+1}];
    const matchable=(p,blocked)=>inside(p)&&[[0,1],[1,0]].some(([dr,dc])=>[-2,-1,0].some(offset=>[0,1,2].every(i=>{const q={r:p.r+(offset+i)*dr,c:p.c+(offset+i)*dc};return inside(q)&&!blocked.has(key(q));})));
    // A crate must be reachable from a genuine three-cell match footprint,
    // and layered goals may never depend exclusively on the two hammers.
    const accessible=p=>neighbors(p).some(q=>matchable(q,new Set([key(p)])));
    place(config.crates,p=>!reserve.has(key(p))&&!lane.has(key(p))&&accessible(p),p=>({...p,kind:'crate',hp:config.crateHp||1}),blockers);
    const blocked=new Set(blockers.map(key));
    for(const crate of blockers)if(!neighbors(crate).some(q=>matchable(q,blocked))){
      occupied.delete(key(crate));blocked.delete(key(crate));
      const replacement=positions.find(p=>!occupied.has(key(p))&&!reserve.has(key(p))&&!lane.has(key(p))&&neighbors(p).some(q=>matchable(q,new Set([...blocked,key(p)]))));
      if(!replacement)throw new Error('A crate has no match approach');
      crate.r=replacement.r;crate.c=replacement.c;occupied.add(key(crate));blocked.add(key(crate));
    }
    const allAccessible=crates=>{
      const solid=new Set(crates.map(key));
      return crates.every(crate=>neighbors(crate).some(q=>matchable(q,solid)));
    };
    // A later repair can block an earlier crate's only match approach.
    // Validate the complete placement. Only a failed layout is rebuilt, and
    // each tentative placement must preserve every previously placed crate.
    if(!allAccessible(blockers)){
      for(const crate of blockers)occupied.delete(key(crate));
      const candidates=Array.from(new Map([...blockers,...positions].map(p=>[key(p),{r:p.r,c:p.c}])).values()).filter(p=>!occupied.has(key(p))&&!reserve.has(key(p))&&!lane.has(key(p))&&accessible(p));
      const solve=(chosen,start)=>{
        if(chosen.length===blockers.length)return chosen;
        for(let i=start;i<=candidates.length-(blockers.length-chosen.length);i++){
          const next=[...chosen,candidates[i]];
          if(!allAccessible(next))continue;
          const solution=solve(next,i+1);if(solution)return solution;
        }
        return null;
      };
      const solution=solve([],0);
      if(!solution)throw new Error('Crates have no jointly reachable placement');
      blocked.clear();
      blockers.forEach((crate,index)=>{crate.r=solution[index].r;crate.c=solution[index].c;occupied.add(key(crate));blocked.add(key(crate));});
    }
    if(!allAccessible(blockers))throw new Error('A final crate has no match approach');
    place(config.frost,p=>!reserve.has(key(p))&&!lane.has(key(p))&&matchable(p,blocked),p=>({...p,kind:'frost',hp:config.frostHp||1}),terrain);
    place(config.buds,p=>matchable(p,blocked),p=>({...p,hp:config.budHp||1}),buds);
    place(config.traps,()=>true,p=>({...p}),traps);
    const first=Math.floor(rng()*types),second=(first+1+Math.floor(rng()*(types-1)))%types;
    const objectives=[{type:first,target:config.collect||8}];
    if(config.second)objectives.push({type:second,target:config.second});
    const features=[];
    if(blockers.length)features.push('상자');if(terrain.length)features.push('얼음');if(buds.length)features.push('바닥');if(traps.length)features.push('함정');if(delivery.length)features.push('운반');
    const definition=freeze({id:level,name:level+'단계',rows,cols,types,moves:config.moves,target:3600+Math.min(5,config.tier)*600,requireScore:false,objectives,buds,terrain,traps,mask,blockers,delivery,deliveryExits,rulesRevision:REVISION,scoringVersion:4,buddy:{type:0,tier:1},seed:fixedSeed(level),shapeId:config.shape,orientation:config.orientation,difficulty:Math.min(5,config.tier),instruction:features.length?features.join(' · ')+' 목표를 모두 완료하세요.':'목표 채소를 모으세요.'});
    // Bounded working set; querying stage 1,000,000 never builds earlier stages.
    if(cache.size>=128)cache.delete(cache.keys().next().value);
    cache.set(level,definition);return definition;
  }
  const grid=(entries,empty,map)=>{
    const result=Array.from({length:6},()=>Array.from({length:6},()=>empty));
    for(const entry of entries)result[entry.r][entry.c]=map(entry);
    return result;
  };
  function matchesState(state,level=state?.level){
    try{
      const definition=get(level),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
      if(!state||state.version!==5||state.level!==level||state.rulesRevision!==REVISION||state.scoringVersion!==4||state.seed!==definition.seed)return false;
      for(const [field,value] of Object.entries({rows:6,cols:6,types:definition.types,initialMoves:definition.moves,target:definition.target,requireScore:false}))if(state[field]!==value)return false;
      if(!same(state.buddy,definition.buddy)||!same(state.objectives,definition.objectives)||!same(state.mask,definition.mask)||!same(state.deliveryExits,definition.deliveryExits))return false;
      if(!same(state.initialBuds,grid(definition.buds,0,p=>p.hp))||!same(state.initialTerrain,grid(definition.terrain,null,p=>({kind:p.kind,hp:p.hp}))))return false;
      if(!same(state.initialTraps,grid(definition.traps,false,()=>true))||!same(state.initialBlockers,grid(definition.blockers,null,p=>({kind:p.kind,hp:p.hp}))))return false;
      return same(state.initialDelivery,definition.delivery.map(p=>({id:p.id,c:p.c,r:p.r,delivered:false})));
    }catch{return false;}
  }
  function page(start,count=12){checked(start);if(!Number.isSafeInteger(count)||count<1||count>100)throw new RangeError('Page size must be 1–100');return Array.from({length:Math.min(count,MAX_LEVEL-start+1)},(_,i)=>get(start+i));}
  return Object.freeze({REVISION,MAX_LEVEL,INTRO_LEVELS:INTRO.length,SHAPE_COUNT:SHAPES.length,fixedSeed,get,options:get,page,matchesState});
});
