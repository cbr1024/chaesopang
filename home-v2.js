/* V2 home and garden UI. Existing art is reused; game state is owned by app.js. */
(function(root){
  'use strict';
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=id=>'<svg class="icon" aria-hidden="true"><use href="#i-'+id+'"/></svg>';
  let serial=0;
  function decoration(item){
    const id='decoration-'+(++serial),c='url(#'+id+'-c)',a='url(#'+id+'-a)',sh='#6b7955';
    const paths={
      flowers:'<path d="M18 60Q40 45 78 60L73 69H22Z" fill="'+a+'"/>'+[24,43,65].map((x,i)=>'<path d="M'+x+' 58v-'+(20+i*3)+'" stroke="'+sh+'" stroke-width="3" stroke-linecap="round"/><circle cx="'+x+'" cy="'+(34-i*3)+'" r="10" fill="'+c+'" stroke="#fff9e8" stroke-width="2"/><circle cx="'+x+'" cy="'+(34-i*3)+'" r="3.5" fill="#f3cc68"/>').join(''),
      stone:'<path d="M16 64Q45 28 82 62L75 72H20Z" fill="'+a+'"/><g fill="'+c+'" stroke="#fff9e8" stroke-width="2"><ellipse cx="29" cy="59" rx="12" ry="7"/><ellipse cx="51" cy="48" rx="13" ry="8"/><ellipse cx="73" cy="60" rx="12" ry="7"/></g>',
      bench:'<g stroke="'+sh+'" stroke-width="4" stroke-linecap="round"><path d="M26 61v13M73 61v13M29 38v17M70 38v17"/></g><rect x="21" y="28" width="57" height="23" rx="6" fill="'+c+'" stroke="#fff8e8" stroke-width="2"/><rect x="19" y="52" width="61" height="13" rx="5" fill="'+a+'"/>',
      shelter:'<path d="M15 39Q50 4 85 39Z" fill="'+c+'" stroke="#fff8e8" stroke-width="3"/><path d="M22 40v31M78 40v31" stroke="'+sh+'" stroke-width="4" stroke-linecap="round"/><path d="M24 65h52" stroke="'+a+'" stroke-width="9" stroke-linecap="round"/><circle cx="50" cy="25" r="5" fill="#fff5c4"/>',
      lantern:'<path d="M50 16v10M50 61v13M34 74h32" stroke="'+sh+'" stroke-width="4" stroke-linecap="round"/><rect x="34" y="27" width="32" height="34" rx="9" fill="'+c+'" stroke="'+a+'" stroke-width="3"/><path d="M42 34v19M57 34v19" stroke="#fff6d6" stroke-width="5" stroke-linecap="round"/><path d="m28 30 22-11 22 11Z" fill="'+a+'"/>',
      ribbon:'<path d="M18 22v52M82 22v52M18 26Q50 48 82 26" fill="none" stroke="'+sh+'" stroke-width="3" stroke-linecap="round"/><path d="m25 30 13 4-11 15Z" fill="'+c+'"/><path d="m43 36 14 0-7 17Z" fill="#e9c56c"/><path d="m62 34 13-4-1 19Z" fill="'+a+'"/>'
    };
    return '<svg viewBox="0 0 100 88" aria-hidden="true"><defs><linearGradient id="'+id+'-c" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#fff1d9"/><stop offset=".35" stop-color="'+item.color+'"/><stop offset="1" stop-color="'+item.accent+'"/></linearGradient><linearGradient id="'+id+'-a" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+item.color+'"/><stop offset="1" stop-color="'+item.accent+'"/></linearGradient></defs><ellipse cx="50" cy="76" rx="36" ry="7" fill="#59764d" opacity=".18"/>'+paths[item.kind]+'</svg>';
  }
  function portrait(profile,type,mood='happy'){
    const id='v2-friend-'+(++serial),item=root.LumiWardrobe.selected(profile,type);
    return '<span class="v2-friend-portrait">'+root.LumiArt.sprite(type,id,mood)+(item?'<span class="v2-worn-item">'+root.LumiWardrobe.illustration(item,id)+'</span>':'')+'</span>';
  }
  function buddyLevel(profile,type){
    const xp=root.LumiProgress.buddyTotal(profile,type);
    return root.LumiRewards.bond(xp).level;
  }
  function computerPortrait(){
    return '<svg class="v2-computer-art" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="v2-computer-shell" x2="0" y2="1"><stop stop-color="#f5eaff"/><stop offset="1" stop-color="#b99bcf"/></linearGradient></defs><path d="M32 14V8" stroke="#9372ac" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="7" r="4" fill="#f0c46d" stroke="#fff4ce" stroke-width="2"/><rect x="8" y="25" width="6" height="16" rx="3" fill="#b99aca"/><rect x="50" y="25" width="6" height="16" rx="3" fill="#b99aca"/><rect x="13" y="15" width="38" height="37" rx="13" fill="url(#v2-computer-shell)" stroke="#9476aa" stroke-width="2"/><rect x="19" y="24" width="26" height="18" rx="7" fill="#fff9ec"/><path d="M24 31v4m16-4v4" stroke="#6e587f" stroke-width="3" stroke-linecap="round"/><path d="M28 38q4 3 8 0" fill="none" stroke="#a67a8f" stroke-width="2" stroke-linecap="round"/><path d="M20 19h13" stroke="#fffaff" stroke-width="3" stroke-linecap="round" opacity=".85"/><ellipse cx="32" cy="56" rx="19" ry="3" fill="#6e587f" opacity=".13"/></svg>';
  }
  function render(node,{profile,level,definition,active,busy,ranked,identity,view='home',chapter,act}){
    const summary=root.LumiGarden.summary(profile),all=root.LumiJourney.restorationSummary(profile);
    const complete=profile.stars.filter(n=>n>0).length,newGarden=complete===0,fresh=!profile.hasSeenTutorial&&newGarden;
    node.dataset.homeView=view;node.dataset.homeState=fresh?'fresh':active?'resume':'returning';node.dataset.newGarden=String(newGarden);
    const actual=Number.isInteger(chapter)?chapter:Math.ceil(level/10),region=all[actual-1];
    const itemMap=new Map(root.LumiGarden.catalog.map(i=>[i.id,i]));
    const equipped=region.projects.map(p=>itemMap.get(summary.garden.equipped[p.id])||null);
    const def=definition||root.LumiLevelsFun[level-1],buddy=profile.selectedBuddy;
    const unlockedSlots=root.LumiGarden.unlockedSlots(profile);
    const hero='<div class="v2-landscape" data-chapter="'+actual+'" tabindex="-1" aria-label="'+esc(root.LumiLevels.chapters[actual-1].title)+' 정원 풍경"><div class="v2-landmark">'+root.LumiArt.landmark(actual,region.restored,'v2-land-'+(++serial),region.projects.map(p=>p.state==='restored'),Boolean(profile.stars[actual*10-1]))+'</div><div class="v2-cast">'+[buddy,(buddy+1)%6,(buddy+3)%6].map(t=>portrait(profile,t)).join('')+'</div><div class="v2-placed">'+equipped.map((i,index)=>i?'<span data-slot="'+index+'" data-item-id="'+i.id+'" title="'+esc(i.name)+'">'+decoration(i)+'</span>':'<span class="v2-empty-placement" data-slot="'+index+'" aria-hidden="true"></span>').join('')+'</div><span class="v2-location">'+icon('leaf')+esc(root.LumiLevels.chapters[actual-1].title)+' · '+region.restored+'/3 복원</span></div>';
    const header=view==='garden'?'<div class="v2-intro"><span class="v2-kicker">햇살밭 · 베지팡</span><h1 tabindex="-1" id="v2-heading">나의 햇살밭</h1><p>퍼즐에서 모은 꾸미기 포인트로 우리만의 풍경을 만들어요.</p></div><div class="v2-wallet"><span>'+icon('star')+'<b>'+profile.stars.reduce((a,b)=>a+b,0)+'</b><small>별</small></span><span>'+icon('leaf')+'<b>'+summary.balance+'</b><small>꾸미기 포인트</small></span><span>'+icon('flower')+'<b>'+all.reduce((n,c)=>n+c.restored,0)+'/15</b><small>복원</small></span></div>':'<header class="v2-home-heading"><div><h1 tabindex="-1" id="v2-heading">'+esc(identity?.nickname||'우리의 햇살밭')+(identity?.nickname?'<span>님</span>':'')+'</h1><p>함께할 친구를 골라요</p></div><button type="button" class="v2-profile-link" data-cult-action="profile" aria-label="닉네임과 캐릭터 정보">내 정보 <span aria-hidden="true">›</span></button></header>';
    let content;
    if(view==='garden'){
      const tabs='<div class="v2-chapters" aria-label="정원 지역">'+root.LumiLevels.chapters.map(c=>'<button data-chapter="'+c.id+'" aria-pressed="'+(c.id===actual)+'">'+esc(['새싹','수로','온실','과수원','축제'][c.id-1])+'</button>').join('')+'</div>';
      content=tabs+hero+'<div class="v2-section-title"><h2>정원 꾸미기</h2><span>'+summary.owned+'/30 소품</span></div>'+
        region.projects.map(p=>'<article class="v2-slot"><div class="v2-slot-heading"><div><small>'+(p.state==='restored'?'복원 완료 · 꾸미기 가능':unlockedSlots.has(p.id)?'첫 꾸미기 · 복원 준비':'아직 복원 중')+'</small><h3>'+esc(p.name)+'</h3></div><b>'+Math.round(p.progress*100)+'%</b></div>'+
          (!unlockedSlots.has(p.id)?'<div class="v2-requirements">'+p.requirements.map(req=>'<span class="'+(req.complete?'is-done':'')+'">'+esc(req.label)+' '+req.current+'/'+req.target+'</span>').join('')+'</div>':'<div class="v2-items">'+root.LumiGarden.catalog.filter(i=>i.slot===p.id).map(i=>{
            const owned=summary.garden.owned.includes(i.id),equipped=summary.garden.equipped[p.id]===i.id;
            return '<button class="v2-item '+(equipped?'equipped':'')+'" data-item="'+i.id+'" data-op="'+(equipped?'unequip':owned?'equip':'purchase')+'" aria-label="'+esc(i.name)+', '+(equipped?'배치 해제':owned?'배치하기':i.price+' 꾸미기 포인트로 얻기')+'" '+(!owned&&summary.balance<i.price?'disabled':'')+'>'+decoration(i)+'<strong>'+esc(i.name)+'</strong><span>'+(equipped?'배치 중 · 해제':owned?'보유 · 배치':i.price+' 포인트')+'</span></button>';
          }).join('')+'</div>'+(p.state!=='restored'?'<p class="v2-first-garden-note">소품을 먼저 꾸밀 수 있어요. 별과 약속을 모으면 장소도 복원돼요.</p>':''))+'</article>').join('')+'<p class="v2-note">소품은 한 번 얻으면 다시 비용 없이 배치할 수 있어요. 정원과 포인트는 이 기기에 저장됩니다.</p>';
    }else{
      const colors=['#5b9d63','#cb7b34','#bf5970','#ce6e52','#a68d2f','#937450'];
      const lights=['#e9f4da','#fff0d9','#ffe9ec','#ffebe0','#fff4c9','#f5ead8'];
      const buddies='<div class="v2-buddies" role="group" aria-label="함께할 캐릭터 선택">'+root.LumiArt.characters.map((character,type)=>{
        const selected=type===buddy,level=buddyLevel(profile,type);
        return '<button type="button" class="v2-buddy-choice '+(selected?'is-selected':'')+'" data-action="select-buddy" data-buddy="'+type+'" aria-pressed="'+selected+'" aria-label="'+esc(character.name)+', 레벨 '+level+(selected?', 선택됨':', 함께하기')+'" style="--buddy-color:'+colors[type]+';--buddy-light:'+lights[type]+'" '+(busy?'disabled':'')+'><span class="v2-buddy-token">'+portrait(profile,type,selected?'happy':'idle')+'<span class="v2-buddy-level">Lv.'+level+'</span>'+(selected?'<span class="v2-buddy-check" aria-hidden="true">✓</span>':'')+'</span><span class="v2-buddy-name">'+esc(character.name)+'</span></button>';
      }).join('')+'</div>';
      const stageArt='<div class="v2-launch-art" aria-hidden="true">'+root.LumiArt.landmark(actual,region.restored,'v2-launch-'+(++serial),region.projects.map(p=>p.state==='restored'),Boolean(profile.stars[actual*10-1]))+'<span class="v2-launch-buddy">'+portrait(profile,buddy)+'</span></div>';
      content=buddies+'<section class="v2-main-action" aria-label="게임 시작"><article class="v2-campaign-card"><div class="v2-campaign-scene">'+stageArt+'<div class="v2-campaign-copy"><span class="v2-campaign-label">메인게임 · '+String(def.id).padStart(2,'0')+'단계</span><h2>'+esc(def.title)+'</h2><button type="button" class="v2-stage-map" data-action="map" aria-label="50개 스테이지 지도">'+icon('map')+'<span>단계 선택</span><b aria-hidden="true">›</b></button></div></div><button type="button" class="v2-play" data-action="play" '+(busy?'disabled':'')+'>'+icon('play')+'<span>'+(active&&!fresh?'이어서 하기':'게임 시작')+'</span><b aria-hidden="true">›</b></button></article><button type="button" class="v2-duel-entry" data-action="competition" '+(busy?'disabled':'')+'><span class="v2-duel-emblem">'+computerPortrait()+'</span><span><strong>컴퓨터와 대결</strong><small>방해 아이템으로 승부해요</small></span><b aria-hidden="true">›</b></button></section>';
    }
    node.innerHTML=header+content+'<div class="v2-home-status" role="status" aria-live="polite"></div>';
    node.onclick=e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      if(b.dataset.chapter)act('chapter',Number(b.dataset.chapter));
      else if(b.dataset.item)act(b.dataset.op,b.dataset.item);
      else if(b.dataset.action==='select-buddy')act('select-buddy',Number(b.dataset.buddy));
      else if(b.dataset.action==='restoration')act('restoration',Number(b.dataset.level));
      else if(b.dataset.action==='garden'&&b.dataset.gardenChapter)act('garden',Number(b.dataset.gardenChapter));
      else if(b.dataset.action)act(b.dataset.action);
    };
  }
  root.LumiHome=Object.freeze({render,decoration,portrait});
})(globalThis);
