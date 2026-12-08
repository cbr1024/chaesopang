/* The three-tab home keeps game state, saving and navigation in app.js. */
(function(root){
  'use strict';
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=id=>'<svg class="icon" aria-hidden="true"><use href="#i-'+id+'"/></svg>';
  let serial=0;
  function portrait(profile,type,mood='happy'){
    const id='v2-friend-'+(++serial),item=root.LumiWardrobe.selected(profile,type);
    return '<span class="v2-friend-portrait">'+root.LumiArt.sprite(type,id,mood)+(item?'<span class="v2-worn-item">'+root.LumiWardrobe.illustration(item,id)+'</span>':'')+'</span>';
  }
  function buddyLevel(profile,type){
    return root.LumiRewards.bond(root.LumiProgress.buddyTotal(profile,type)).level;
  }
  function competitorIcon(random=false){
    const shapes=random?'<path d="M7 13h5c8 0 16 22 24 22h5m-7-7 7 7-7 7M7 35h5c3 0 6-4 9-9m8-10c3-3 5-3 7-3h5m-7-7 7 7-7 7"/>':'<circle cx="17" cy="16" r="7"/><circle cx="34" cy="18" r="6"/><path d="M5 40v-4c0-7 5-11 12-11s12 4 12 11v4m1-12c8-1 13 3 13 10v2"/>';
    return '<svg class="simple-opponent-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes+'</svg>';
  }
  function boardPreview(snapshot){
    const physicalDelivery=Array.isArray(snapshot.deliveryExits),hasParcel=snapshot.board.some(row=>row.some(tile=>tile?.kind==='delivery'));
    const exits=new Set(physicalDelivery&&hasParcel?snapshot.deliveryExits.map(p=>p.r+':'+p.c):[]);
    const legacyDelivery=new Set(physicalDelivery?[]:(snapshot.delivery||[]).filter(p=>p.r<snapshot.board.length-1).map(p=>p.r+':'+p.c));
    const crateLabels=[],overlaps=[];
    snapshot.board.forEach((row,r)=>row.forEach((tile,c)=>{
      const blocker=snapshot.blockers?.[r]?.[c];
      if(blocker)crateLabels.push((r+1)+'행 '+(c+1)+'열 '+root.LumiArt.crateName(blocker)+' '+(Number.isInteger(blocker.charge)?'충전 '+blocker.charge+'/2':blocker.hp+'겹'));
      if((blocker||snapshot.terrain?.[r]?.[c])&&snapshot.buds?.[r]?.[c])overlaps.push((r+1)+'행 '+(c+1)+'열');
    }));
    const previewLabel='보드 미리보기'+(crateLabels.length?'. '+crateLabels.join(', '):'')+(overlaps.length?'. 바닥과 장애물이 겹친 칸: '+overlaps.join(', '):'');
    return '<div class="competition-board-preview" role="img" aria-label="'+esc(previewLabel)+'">'+snapshot.board.map((row,r)=>row.map((tile,c)=>{
      const position=' data-r="'+r+'" data-c="'+c+'"';
      if(snapshot.mask?.[r]?.[c]===false)return '<span class="preview-cell is-void"'+position+'></span>';
      const blocker=snapshot.blockers?.[r]?.[c],terrain=snapshot.terrain?.[r]?.[c],floor=Number(snapshot.buds?.[r]?.[c])||0,trap=Boolean(snapshot.traps?.[r]?.[c]);
      const delivery=tile?.kind==='delivery',special=!delivery&&tile?.special,exit=exits.has(r+':'+c);
      const classes=['preview-cell',blocker?'is-blocker':'',delivery?'is-delivery':'',special?'has-special':'',floor?'has-floor':'',terrain?'has-terrain':'',trap?'has-trap':'',exit?'has-exit':''].filter(Boolean).join(' ');
      let art='';
      if(blocker){
        const charge=Number.isInteger(blocker.charge)?String(blocker.charge):'',contents=['row','frost'].includes(blocker.contents)?blocker.contents:'';
        art='<span class="preview-art" data-color="'+(Number.isInteger(blocker.color)?blocker.color:'')+'" data-release="'+(blocker.release==='burst'?'burst':'')+'" data-charge="'+charge+'" data-contents="'+contents+'">'+root.LumiArt.crate(blocker,'preview-crate-'+(++serial))+'</span><span class="preview-blocker-hp" data-hp="'+blocker.hp+'" data-charge="'+charge+'">'+(charge!==''?charge+'/2':blocker.hp)+'</span>';
      }
      else if(delivery)art='<span class="preview-art"><svg viewBox="0 0 64 64"><path d="m32 8 23 12v25L32 57 9 45V20L32 8Z" fill="#f5c769" stroke="#aa792e" stroke-width="2.2" stroke-linejoin="round"/><path d="m9 20 23 12 23-12M32 32v25M21 14l23 12v13l-8-4V22" fill="none" stroke="#fff0be" stroke-width="3" stroke-linejoin="round"/><path d="M20 31v11m-5-5 5 5 5-5" fill="none" stroke="#8b642c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
      else if(tile)art='<span class="preview-art">'+root.LumiArt.sprite(tile.type,'preview-'+(++serial),'idle')+'</span>';
      const specialArt=special?'<span class="preview-special" data-special="'+esc(special)+'">'+root.LumiArt.special(special,'preview-special-'+(++serial))+'</span>':'';
      const floorArt=floor?'<span class="preview-floor" data-hp="'+floor+'"><b>'+(floor>1||blocker?floor:'')+'</b></span>':'';
      const terrainArt=terrain?'<span class="preview-terrain" data-kind="'+esc(terrain.kind)+'" data-hp="'+terrain.hp+'"'+(floor?' data-floor="'+floor+'"':'')+'>'+(terrain.kind==='frost'?'<svg viewBox="0 0 24 24"><path d="M12 2v20M3 7l18 10M3 17 21 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>':icon(terrain.kind==='crate'?'crate':'leaf'))+'<b>'+(terrain.hp>1?terrain.hp:'')+'</b></span>':'';
      const trapArt=trap?'<span class="preview-trap">'+icon('lock')+'</span>':'';
      const exitArt=exit?'<span class="preview-exit"><svg viewBox="0 0 24 12"><path d="m5 3 7 6 7-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>':'';
      const legacyArt=legacyDelivery.has(r+':'+c)?'<span class="preview-legacy-delivery">'+icon('seed')+'</span>':'';
      return '<span class="'+classes+'" aria-hidden="true"'+position+'>'+floorArt+art+specialArt+terrainArt+trapArt+exitArt+legacyArt+'</span>';
    }).join('')).join('')+'</div>';
  }
  function render(node,{profile,level,definition,active,resuming=active,busy,identity,preview,view='home',act}){
    const duels=view==='duels',p=profile.competition,summary=root.LumiCompetitionProgress.summary(p),disabled=busy?' disabled':'';
    node.dataset.homeView=duels?'duels':'home';node.dataset.homeState=resuming?'resume':summary.highestLevel?'returning':'fresh';
    node.classList.add('simple-home');node.setAttribute('aria-label',duels?'대결':'게임');
    let content;
    if(duels){
      content='<header class="simple-duel-heading"><h1 tabindex="-1" id="v2-heading">대결</h1><p>같은 보드, 같은 조건으로 겨뤄요.</p></header><section class="simple-match-list" aria-label="대결 선택">'+
      '<button type="button" class="simple-match is-friend" data-action="online-friend"'+disabled+'><span class="simple-match-copy"><strong>친구와 1:1</strong><small>초대 코드로 만나기</small></span><span class="simple-match-art">'+competitorIcon()+'</span><span class="simple-arrow" aria-hidden="true">›</span></button>'+
      '<button type="button" class="simple-match is-random" data-action="online-random"'+disabled+'><span class="simple-match-copy"><strong>랜덤 1:1</strong><small>접속 중인 유저와 매칭</small></span><span class="simple-match-art">'+competitorIcon(true)+'</span><span class="simple-arrow" aria-hidden="true">›</span></button></section>'+
      '<button type="button" class="simple-practice" data-action="duel"'+disabled+'>'+icon('play')+'<span>컴퓨터와 연습</span><span aria-hidden="true">›</span></button>';
    }else{
      const def=definition||root.LumiCompetitionLevels.get(level),snap=preview||new root.LumiCompetitionEngine.Game({...def,seed:def.seed??root.LumiCompetitionLevels.fixedSeed(level)}).snapshot(),best=p.records[level]?.score||0;
      content='<header class="simple-game-heading"><h1 tabindex="-1" id="v2-heading"><button type="button" class="simple-account" data-action="profile" aria-label="닉네임 설정"'+disabled+'><span>'+esc(identity?.nickname||p.nickname||'베지팡')+'</span><span class="simple-account-chevron" aria-hidden="true">›</span></button></h1><span class="competition-local-record">'+(summary.highestLevel?'최고 '+summary.highestLevel+'단계':'첫 도전')+'</span></header>'+
      '<div class="simple-game-content"><section class="competition-home-board" aria-label="'+level+'단계 보드 미리보기">'+boardPreview(snap)+'<p>'+(resuming?'진행 중인 퍼즐':esc(def.instruction||def.subtitle||'목표를 완성하고 다음 단계에 도전하세요'))+'</p></section>'+
      '<section class="simple-launch v2-main-action" aria-label="메인게임"><div class="simple-stage-row"><div class="simple-stage-copy"><h2>'+level+'<span>단계</span></h2><p>'+(best?'이 단계 최고 '+best.toLocaleString('ko-KR')+'점':resuming?'남은 이동 '+snap.moves+'회':esc(def.difficultyLabel||'일반')+' · 이동 '+def.moves+'회')+'</p></div><button type="button" class="simple-stage-map" data-action="map" aria-label="단계 선택"'+disabled+'><span>단계 선택</span><span class="simple-arrow" aria-hidden="true">›</span></button></div>'+
      '<button type="button" class="simple-start" data-action="main" aria-busy="'+Boolean(busy)+'"'+disabled+'>'+icon('play')+'<span>'+(busy?'게임 준비 중…':resuming?'이어서 하기':'게임 시작')+'</span></button></section></div>';
    }
    node.innerHTML=content+'<div class="v2-home-status" role="status" aria-live="polite"></div>';
    node.onclick=e=>{const button=e.target.closest('button[data-action]');if(button&&!button.disabled)act(button.dataset.action);};
  }
  root.LumiHome=Object.freeze({render,portrait,boardPreview});
})(globalThis);

