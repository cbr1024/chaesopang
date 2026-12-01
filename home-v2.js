/* V2 competition home. Game state is owned by app.js. */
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
    const xp=root.LumiProgress.buddyTotal(profile,type);
    return root.LumiRewards.bond(xp).level;
  }
  function competitorIcon(random=false){
    const shapes=random?'<path d="M7 13h5c8 0 16 22 24 22h5m-7-7 7 7-7 7M7 35h5c3 0 6-4 9-9m8-10c3-3 5-3 7-3h5m-7-7 7 7-7 7"/>':'<circle cx="17" cy="16" r="7"/><circle cx="34" cy="18" r="6"/><path d="M5 40v-4c0-7 5-11 12-11s12 4 12 11v4m1-12c8-1 13 3 13 10v2"/>';
    return '<svg class="v2-competitor-art" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes+'</svg>';
  }
  function render(node,{profile,level,definition,active,resuming=active,busy,ranked,identity,view='home',chapter,act}){
    const all=root.LumiJourney.restorationSummary(profile);
    const complete=profile.stars.filter(n=>n>0).length,newGarden=complete===0,fresh=!profile.hasSeenTutorial&&newGarden;
    node.dataset.homeView='home';node.dataset.homeState=resuming?'resume':fresh?'fresh':'returning';node.dataset.newGarden=String(newGarden);
    const actual=Number.isInteger(chapter)?chapter:Math.ceil(level/10),region=all[actual-1];
    const def=definition||root.LumiLevelsFun[level-1],buddy=profile.selectedBuddy;
    const header='<header class="v2-home-heading"><div><h1 tabindex="-1" id="v2-heading">'+esc(identity?.nickname||'베지팡')+(identity?.nickname?'<span>님</span>':'')+'</h1><p>함께할 캐릭터를 골라요</p></div><button type="button" class="v2-profile-link" data-cult-action="profile" aria-label="닉네임과 캐릭터 정보">내 정보 <span aria-hidden="true">›</span></button></header>';
    let content;
      const colors=['#5b9d63','#cb7b34','#bf5970','#ce6e52','#a68d2f','#937450'];
      const lights=['#e9f4da','#fff0d9','#ffe9ec','#ffebe0','#fff4c9','#f5ead8'];
      const buddies='<div class="v2-buddies" role="group" aria-label="함께할 캐릭터 선택">'+root.LumiArt.characters.map((character,type)=>{
        const selected=type===buddy,level=buddyLevel(profile,type);
        return '<button type="button" class="v2-buddy-choice '+(selected?'is-selected':'')+'" data-action="select-buddy" data-buddy="'+type+'" aria-pressed="'+selected+'" aria-label="'+esc(character.name)+', 레벨 '+level+(selected?', 선택됨':', 함께하기')+'" style="--buddy-color:'+colors[type]+';--buddy-light:'+lights[type]+'" '+(busy?'disabled':'')+'><span class="v2-buddy-token">'+portrait(profile,type,selected?'happy':'idle')+'<span class="v2-buddy-level">Lv.'+level+'</span>'+(selected?'<span class="v2-buddy-check" aria-hidden="true">✓</span>':'')+'</span><span class="v2-buddy-name">'+esc(character.name)+'</span></button>';
      }).join('')+'</div>';
      const stageArt='<div class="v2-launch-art" aria-hidden="true">'+root.LumiArt.landmark(actual,region.restored,'v2-launch-'+(++serial),region.projects.map(p=>p.state==='restored'),Boolean(profile.stars[actual*10-1]))+'<span class="v2-launch-buddy">'+portrait(profile,buddy)+'</span></div>';
      content=buddies+'<section class="v2-main-action" aria-label="경쟁 콘텐츠"><article class="v2-campaign-card"><div class="v2-campaign-scene">'+stageArt+'<div class="v2-campaign-copy"><span class="v2-campaign-label">메인게임 · '+String(def.id).padStart(2,'0')+'단계</span><h2>'+esc(def.title)+'</h2><button type="button" class="v2-stage-map" data-action="map" aria-label="50개 스테이지 지도">'+icon('map')+'<span>단계 선택</span><b aria-hidden="true">›</b></button></div></div><button type="button" class="v2-play" data-action="main" aria-busy="'+busy+'" '+(busy?'disabled':'')+'>'+icon('play')+'<span>'+(busy?'게임 준비 중…':resuming?'이어서 도전':'점수 도전 시작')+'</span><b aria-hidden="true">›</b></button></article><div class="v2-match-options"><button type="button" class="v2-match-entry is-friend" data-action="online-friend" '+(busy?'disabled':'')+'><span class="v2-match-emblem">'+competitorIcon()+'</span><strong>친구와 대결</strong><small>초대 코드로 만나기</small><b aria-hidden="true">›</b></button><button type="button" class="v2-match-entry is-random" data-action="online-random" '+(busy?'disabled':'')+'><span class="v2-match-emblem">'+competitorIcon(true)+'</span><strong>랜덤 유저 대결</strong><small>접속 중인 유저와 승부</small><b aria-hidden="true">›</b></button></div><button type="button" class="v2-ranking-entry" data-action="ranking" '+(busy?'disabled':'')+'>'+icon('trophy')+'<span><strong>내 점수 · 순위</strong><small>주간 · 월간 · 전체</small></span><b aria-hidden="true">›</b></button></section><button type="button" class="v2-practice-entry" data-action="duel" '+(busy?'disabled':'')+'><span>컴퓨터와 연습</span><small>혼자 연습할 때</small><b aria-hidden="true">›</b></button>';
    node.innerHTML=header+content+'<div class="v2-home-status" role="status" aria-live="polite"></div>';
    node.onclick=e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      if(b.dataset.action==='select-buddy')act('select-buddy',Number(b.dataset.buddy));
      else if(b.dataset.action)act(b.dataset.action);
    };
  }
  root.LumiHome=Object.freeze({render,portrait});
})(globalThis);
