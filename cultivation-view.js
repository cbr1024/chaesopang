/* Veggie Pang cultivation views. Pure HTML renderers; app.js owns actions and saves. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.LumiCultivationView = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  let serial = 0;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const integer = (value, fallback = 0) => Number.isSafeInteger(value) && value >= 0 ? value : fallback;
  const names = ['포포','캐로','루비','토마','나나','포테'];
  const species = ['양배추','당근','사과','토마토','바나나','감자'];
  const colors = ['#5b9d63','#df8a3a','#c45b72','#de765b','#b69832','#a17d56'];
  const lights = ['#e9f4da','#fff0d9','#ffe9ec','#ffebe0','#fff4c9','#f5ead8'];
  const itemIds = ['leaf','drill','prism','bomb','boomerang','hammer'];
  const itemNames = ['정화 잎','당근 드릴','반짝 사과','토마 폭탄','바나나 부메랑','포테 망치'];
  const itemDescriptions = ['십자 모양으로 정리해요','세로로 쭉 뚫어요','같은 색을 모아 없애요','주변을 한 번에 터뜨려요','가로로 시원하게 날아가요','원하는 곳을 콕 정리해요'];
  const stageNames = ['씨앗','새싹','어린 친구','다 자란 친구'];
  const stages = ['씨앗 심기','새싹 돋우기','친구 깨우기','아이템 수확'];
  const effects = Object.freeze({
    leaf:['십자로 한 칸씩 펼쳐요','십자로 두 칸씩 펼쳐요','십자로 세 칸씩 펼쳐요'],
    drill:['세로 한 줄을 정리해요','세로줄과 좌우 두 칸을 정리해요','세로줄과 주변 네 칸을 정리해요'],
    prism:['선택한 친구와 같은 색을 정리해요','같은 색과 한 칸 십자를 정리해요','같은 색과 두 칸 십자를 정리해요'],
    bomb:['주변 3 × 3칸을 정리해요','3 × 3칸에서 십자로 더 넓어져요','모서리를 뺀 5 × 5칸을 정리해요'],
    boomerang:['가로 한 줄을 정리해요','가로줄과 위아래 두 칸을 정리해요','가로와 세로를 함께 정리해요'],
    hammer:['원하는 한 칸을 정리해요','가로 세 칸을 콕 정리해요','십자 다섯 칸을 콕 정리해요']
  });
  const effect = (id,level) => effects[id]?.[level>=5?2:level>=3?1:0] || '함정 한 칸을 풀어요';
  const normalize = raw => root.LumiCultivation ? root.LumiCultivation.normalize(raw) : raw || {};
  const validType = value => Number.isInteger(value) && value >= 0 && value < 6 ? value : 0;
  const char = type => root.LumiArt?.characters?.[validType(type)] || { name:names[validType(type)], species:species[validType(type)], color:colors[validType(type)], lightColor:lights[validType(type)] };
  const meta = id => {
    const index = itemIds.indexOf(id);
    return { id, type:index, name:itemNames[index] || '함정 가위', description:itemDescriptions[index] || '함정 한 칸을 풀어요' };
  };
  function levelFor(profile, type) {
    const xp = root.LumiProgress?.buddyTotal ? root.LumiProgress.buddyTotal(profile || {}, type) : Math.max(integer(profile?.verifiedBuddyXp?.[type]), integer(profile?.totalCollected?.[type]) + integer(profile?.buddyClearXp?.[type]));
    const bond = root.LumiRewards?.bond ? root.LumiRewards.bond(xp) : {level:1,progress:0,next:30,current:0};
    return {...bond, xp};
  }
  function overview(raw, context = {}) {
    const state = normalize(raw);
    if (root.LumiCultivation?.overview) return root.LumiCultivation.overview(state, context.day);
    const cleared = (state.clearedLevels || []).filter(Boolean).length;
    return { state, unlockedPlots:cleared >= 20 ? 9 : cleared >= 10 ? 6 : cleared >= 3 ? 4 : 3,
      readyCount:(state.plots || []).filter(p=>p?.ready).length, totalSeeds:(state.seeds || []).reduce((n,v)=>n+integer(v),0), totalItems:Object.values(state.items || {}).reduce((n,v)=>n+integer(v),0),
      attendance:{eligible:true,claimedToday:false,nextDay:integer(state.attendance?.claims)%7+1} };
  }
  function icon(kind, className = '') {
    const shapes = {
      seed:'<path d="M18 12c13-7 30 1 26 17-3 11-13 18-23 13C9 36 9 19 18 12Z" fill="#d5a05e"/><path d="M22 36c2-10 7-16 15-21" fill="none" stroke="#fff1c7" stroke-width="3" stroke-linecap="round"/><path d="M32 14c-5-10 2-15 10-12 2 7-2 12-10 12Z" fill="#78ad64"/>',
      fertilizer:'<path d="m17 10 5-5h18l5 5-3 6 7 28c1 5-3 8-8 8H21c-5 0-9-3-8-8l7-28Z" fill="#eacb91" stroke="#a68b57" stroke-width="2"/><path d="M19 16h24" stroke="#9c8056" stroke-width="4" stroke-linecap="round"/><rect x="19" y="25" width="24" height="19" rx="7" fill="#fff9dd"/><path d="M31 39V29m0 6c-9 0-10-7-10-7 8-2 10 7 10 7Zm0-3c8 0 10-7 10-7-8-1-10 7-10 7Z" fill="#78a561" stroke="#78a561" stroke-width="2" stroke-linecap="round"/>',
      gift:'<rect x="12" y="23" width="38" height="29" rx="5" fill="#f1ca79" stroke="#bb9656" stroke-width="2"/><rect x="9" y="19" width="44" height="11" rx="4" fill="#f7d995" stroke="#bb9656" stroke-width="2"/><path d="M31 20v32" stroke="#d88478" stroke-width="8"/><path d="M31 20C13 20 14 6 22 8c8 1 9 12 9 12Zm0 0C49 20 48 6 40 8c-8 1-9 12-9 12Z" fill="#e8a49a" stroke="#ce887f" stroke-width="2"/>',
      vine:'<path d="M16 51C45 53 49 34 34 28S17 11 39 8" fill="none" stroke="#56834b" stroke-width="7" stroke-linecap="round"/><path d="M30 34C8 35 8 19 12 17c13 1 18 10 18 17Zm8-13C56 21 58 7 54 5 42 5 37 12 38 21Z" fill="#91b96c" stroke="#56834b" stroke-width="2"/><path d="m17 25 9 7m20-20-6 6" fill="none" stroke="#edf1bd" stroke-width="2.5" stroke-linecap="round"/>',
      leaf:'<path d="M12 45C6 21 25 8 49 7c5 23-9 45-33 42Z" fill="#86b764" stroke="#4e8553" stroke-width="2"/><path d="m16 45 28-31M23 38l-4-11m12 2 10 1m-5-8-1-7" fill="none" stroke="#f1f7c7" stroke-width="3" stroke-linecap="round"/>',
      drill:'<path d="m23 20 20 7-30 28Z" fill="#eca95b" stroke="#b67836" stroke-width="2"/><path d="m23 30 10 4m-16 4 9 3" stroke="#fff1bf" stroke-width="3" stroke-linecap="round"/><path d="m27 21 1-17 9 2-4 17m2 0L45 7l6 6-10 13" fill="#8eb56b" stroke="#5d8e58" stroke-width="2"/>',
      prism:'<path d="M31 16C9 4 2 32 16 48c7 9 14 3 16 3s9 6 16-3C62 32 53 5 31 16Z" fill="#e48998" stroke="#b65f75" stroke-width="2"/><path d="M31 16V7" stroke="#927451" stroke-width="4" stroke-linecap="round"/><path d="M33 10c0-9 11-10 16-7-2 9-10 10-16 7Z" fill="#94b871"/><path d="m31 25 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#fff6d6"/>',
      bomb:'<circle cx="31" cy="35" r="22" fill="#ed9070" stroke="#c57459" stroke-width="2"/><path d="m30 19-13-6 10 0 4-8 4 8 13-2-11 9" fill="#7fa562"/><path d="M33 11c2-8 10-5 11-11" fill="none" stroke="#917249" stroke-width="3"/><path d="m48 4 3-3m-1 8 5 1" stroke="#e8b650" stroke-width="3" stroke-linecap="round"/><ellipse cx="23" cy="29" rx="5" ry="8" transform="rotate(28 23 29)" fill="#ffb898"/>',
      boomerang:'<path d="M14 10C8 31 27 44 47 14l6 5C43 57 7 60 6 28Z" fill="#f1d267" stroke="#b79a45" stroke-width="2"/><path d="M16 25c6 18 23 12 30-1" fill="none" stroke="#fff1a0" stroke-width="4" stroke-linecap="round"/><path d="m13 10 5 3m29 1 6 5" stroke="#91774b" stroke-width="5" stroke-linecap="round"/>',
      hammer:'<path d="m29 29 8 5-16 23-7-5Z" fill="#ac916c" stroke="#7d7151" stroke-width="2"/><path d="M16 8c7-8 20-5 27 0l9 7c5 7-1 16-7 18L23 22c-9-2-12-8-7-14Z" fill="#d9bd91" stroke="#a68a62" stroke-width="2"/><circle cx="23" cy="12" r="2" fill="#ae8e63"/><circle cx="33" cy="15" r="2" fill="#ae8e63"/><path d="m24 4 4-4 2 6" fill="#89a96a"/>',
      'trap-tool':'<path d="m25 27 15-20 5 2-8 22M29 32l21 15-2 5-24-12" fill="#d2d7ba" stroke="#718168" stroke-width="2" stroke-linejoin="round"/><circle cx="29" cy="31" r="4" fill="#9eab87"/><ellipse cx="16" cy="24" rx="9" ry="7" transform="rotate(32 16 24)" fill="none" stroke="#80a766" stroke-width="6"/><ellipse cx="20" cy="44" rx="7" ry="9" transform="rotate(32 20 44)" fill="none" stroke="#80a766" stroke-width="6"/>',
      check:'<path d="m13 31 12 12 25-28" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
      plus:'<path d="M31 17v28M17 31h28" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
      lock:'<rect x="15" y="27" width="32" height="25" rx="7" fill="#c6cbb2"/><path d="M22 27V19a9 9 0 0 1 18 0v8" fill="none" stroke="#8e9b7e" stroke-width="5"/><path d="M31 36v8" stroke="#8e9b7e" stroke-width="4" stroke-linecap="round"/>',
      calendar:'<rect x="10" y="13" width="43" height="42" rx="8" fill="#fff8df" stroke="#9eaa7b" stroke-width="2"/><path d="M10 25h43" stroke="#a3bd7e" stroke-width="8"/><path d="M22 7v13M41 7v13" stroke="#7a9565" stroke-width="5" stroke-linecap="round"/><path d="m20 40 7 7 16-15" fill="none" stroke="#d1ac60" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
    };
    return '<svg class="cult-icon '+esc(className)+'" viewBox="0 0 64 64" aria-hidden="true" focusable="false">'+(shapes[kind] || shapes.seed)+'</svg>';
  }
  function portrait(type, mood = 'happy', className = '') {
    const id = 'cult-friend-'+(++serial);
    const art = root.LumiArt?.sprite ? root.LumiArt.sprite(validType(type),id,mood) : '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="53" r="35" fill="'+colors[validType(type)]+'"/><circle cx="39" cy="51" r="3" fill="#526548"/><circle cx="61" cy="51" r="3" fill="#526548"/><path d="M44 62q6 5 12 0" fill="none" stroke="#526548" stroke-width="3" stroke-linecap="round"/></svg>';
    return '<span class="cult-portrait '+esc(className)+'">'+art+'</span>';
  }
  function scenery() {
    const id='cult-land-'+(++serial);
    return '<svg class="cult-scenery" viewBox="0 0 480 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><defs><linearGradient id="'+id+'-sky" x2="0" y2="1"><stop stop-color="#d9edf7"/><stop offset="1" stop-color="#f2f8ec"/></linearGradient><linearGradient id="'+id+'-glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#dff5f5"/><stop offset=".5" stop-color="#a2d3d0"/><stop offset="1" stop-color="#7caeaa"/></linearGradient><linearGradient id="'+id+'-tree" x2=".5" y2="1"><stop stop-color="#b8d49b"/><stop offset=".5" stop-color="#87b188"/><stop offset="1" stop-color="#527d6a"/></linearGradient></defs><rect width="480" height="140" fill="url(#'+id+'-sky)"/><circle cx="235" cy="31" r="24" fill="#fff2bd"/><circle cx="235" cy="31" r="34" fill="#fff2bd" opacity=".3"/><g fill="#fff" opacity=".8"><path d="M269 40c4-10 16-14 26-8 6-13 26-15 34-2 13-3 23 6 21 16h-84Z"/><path d="M56 19c3-7 13-8 17-2 5-9 19-7 20 3 11-1 17 5 15 12H52Z"/></g><path d="M0 98Q91 46 196 92T480 74v66H0Z" fill="#c6dfbd"/><path d="M0 123Q103 93 244 115T480 105v35H0Z" fill="#a4c4a0"/><path d="M0 137Q175 106 480 129v20H0Z" fill="#88b494"/><g transform="translate(323 44)"><ellipse cx="58" cy="76" rx="66" ry="12" fill="#436b5e" opacity=".13"/><path d="m13 30 41-24 48 22v46L58 88 13 70Z" fill="#d5b487" stroke="#9a8869" stroke-width="2"/><path d="m13 30 45 14v44L13 70Z" fill="#a3b9a5"/><path d="m58 44 44-16v46L58 88Z" fill="url(#'+id+'-glass)"/><path d="m13 30 41-24 48 22-44 16Z" fill="#d5eeea" stroke="#6b8d8a" stroke-width="2"/><path d="m28 34 43-20m-28 25 43-20m-9 18v44m-5-48L28 16m15 23L43 7" fill="none" stroke="#f2f7e9" stroke-width="3"/><path d="m15 48 41 13m4 0 40-15" stroke="#6d938b" stroke-width="2"/><path d="m28 73V47l15 5v27Z" fill="#70958a" stroke="#d1d7b3" stroke-width="2"/><path d="m68 58 5-2v16l-5 2Z" fill="#e9f4eb" opacity=".7"/><path d="m91 51 5-2v16l-5 2Z" fill="#e9f4eb" opacity=".65"/></g><g transform="translate(27 40)"><path d="M39 79V30m0 23L20 39m19 6 17-15" stroke="#907659" stroke-width="7" stroke-linecap="round"/><circle cx="22" cy="30" r="22" fill="url(#'+id+'-tree)"/><circle cx="49" cy="19" r="28" fill="url(#'+id+'-tree)"/><circle cx="63" cy="42" r="24" fill="url(#'+id+'-tree)"/><circle cx="32" cy="48" r="26" fill="url(#'+id+'-tree)"/><ellipse cx="37" cy="13" rx="12" ry="7" fill="#d2e2b4" opacity=".55"/><circle cx="20" cy="37" r="4" fill="#eab19a"/><circle cx="56" cy="18" r="4" fill="#f1c78d"/></g><path d="m124 132 6-25m16 22 5-25m17 23 4-24m-49 14 51-7" stroke="#d7c3a0" stroke-width="5" stroke-linecap="round"/><g fill="#f5edd0"><circle cx="193" cy="127" r="2.5"/><circle cx="268" cy="131" r="2"/><circle cx="293" cy="121" r="2.5"/></g></svg>';
  }
  function seedArt(type) {
    return '<span class="cult-seed-art" style="--friend-color:'+colors[validType(type)]+'">'+icon('seed')+'<span class="cult-seed-spark"></span></span>';
  }
  function sprout(type) {
    return '<span class="cult-sprout" style="--friend-color:'+colors[validType(type)]+'"><svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="83" rx="29" ry="7" fill="#865c36" opacity=".16"/><path d="M50 83V40" stroke="#7e9b52" stroke-width="5" stroke-linecap="round"/><path d="M49 59C25 61 20 47 23 36c18-1 27 7 26 23Z" fill="#9ac277" stroke="#c4dda0" stroke-width="2"/><path d="M51 49C70 50 83 37 80 23 62 23 49 34 51 49Z" fill="#83b16a" stroke="#bad796" stroke-width="2"/><path d="m48 55-17-12m22 1 19-13" stroke="#d6e6af" stroke-width="2" stroke-linecap="round"/><circle cx="43" cy="75" r="9" fill="'+lights[validType(type)]+'"/><path d="M41 73h4m-2-2v4" stroke="'+colors[validType(type)]+'" stroke-width="1.7" stroke-linecap="round"/></svg></span>';
  }
  function plot(plant, index, selected, profile, rowHasFriend, fertilizer) {
    const stage=Math.min(3,integer(plant?.stage)),type=validType(plant?.type),name=names[type],ready=Boolean(plant?.ready),empty=!plant;
    const artwork=empty?'<span class="cult-plant-plus">'+icon('plus')+'</span>':stage===0?seedArt(type):stage===1?sprout(type):portrait(type,ready?'happy':'idle',stage===2?'is-young':'is-grown');
    const cost=stage===3?10:5,shortage=!empty&&!ready?Math.max(0,cost-integer(fertilizer)):0;
    const label=empty?'씨앗 심기':ready?'아이템 수확':shortage?'비료 '+shortage+' 부족':'비료 '+cost+' 주기',action=empty||shortage?'select-plot':ready?'harvest':'fertilize';
    const hint=empty?'빈 밭':name+' · '+stageNames[stage];
    return '<div class="cult-plot-wrap '+(selected?'is-selected ':'')+(ready?'is-ready':'')+'" data-stage="'+(empty?'empty':stage)+'" data-row-filled="'+Boolean(rowHasFriend)+'"><button type="button" class="cult-plot" data-cult-action="'+action+'" data-plot="'+index+'" aria-label="'+(index+1)+'번 밭, '+esc(hint)+', '+esc(label)+'"><span class="cult-soil" aria-hidden="true"><i></i><i></i><i></i></span><span class="cult-plot-art">'+artwork+'</span>'+(ready?'<span class="cult-gift-bubble">'+icon(itemIds[type])+'</span>':'')+'<span class="cult-plot-name">'+(empty?(index+1)+'번 밭':esc(name))+'</span><span class="cult-plot-cta">'+esc(label)+'</span></button>'+(plant?'<button type="button" class="cult-plot-detail" data-cult-action="select-plot" data-plot="'+index+'" aria-label="'+(index+1)+'번 밭 '+esc(name)+' 성장 정보"><span class="cult-stage-dots" aria-hidden="true">'+[1,2,3].map(n=>'<i class="'+(stage>=n?'is-done':'')+'"></i>').join('')+'</span>'+esc(stage===3?'다 자란 친구':stageNames[stage])+' <span aria-hidden="true">›</span></button>':'')+'</div>';
  }
  function seedPicker(state, plotIndex, context) {
    const stored=Array.isArray(state.storedPlants)?state.storedPlants:[],count=(state.seeds||[]).reduce((n,v)=>n+integer(v),0);
    const available=itemIds.map((id,type)=>({id,type})).filter(({type})=>integer(state.seeds?.[type])>0);
    return '<section class="cult-selection" tabindex="-1" aria-label="'+(plotIndex+1)+'번 밭에 심기"><div class="cult-section-heading"><div><small>'+(plotIndex+1)+'번 밭 · 씨앗 1개 사용</small><h3>이 밭에 심을 씨앗을 골라요</h3></div><span class="cult-count">씨앗 '+count+'개</span></div><div class="cult-seed-grid" data-seed-count="'+available.length+'">'+available.map(({id,type})=>{
      const amount=integer(state.seeds?.[type]);
      return '<button type="button" class="cult-seed-choice" data-cult-action="plant" data-plot="'+plotIndex+'" data-type="'+type+'" style="--friend-color:'+colors[type]+';--friend-light:'+lights[type]+'" aria-label="'+esc(names[type])+' 씨앗 '+amount+'개, '+(plotIndex+1)+'번 밭에 심기">'+portrait(type)+'<strong>'+esc(names[type])+'</strong><span>씨앗 '+amount+'개</span><small>'+esc(itemNames[type])+' 수확</small><b class="cult-seed-action">심기 <span aria-hidden="true">›</span></b></button>';
    }).join('')+'</div>'+(!count?'<p class="cult-note">메인게임을 클리어하면 비료 10개와 무작위 씨앗 1개를 받아요.</p><button type="button" class="cult-primary" data-cult-action="play">씨앗 모으러 가기 <span aria-hidden="true">›</span></button>':'<p class="cult-note">심은 뒤 비료 5개씩 세 번 주면 첫 아이템을 수확해요.</p>')+(stored.length?'<div class="cult-section-heading"><h3>보관한 친구</h3><span>성장 그대로</span></div><div class="cult-stored-list">'+stored.map(p=>'<button type="button" data-cult-action="place-plant" data-plot="'+plotIndex+'" data-plant-id="'+esc(p.id)+'">'+portrait(p.type)+'<span><strong>'+esc(names[validType(p.type)])+'</strong><small>'+esc(stageNames[Math.min(3,integer(p.stage))])+(p.ready?' · 수확 가능':'')+'</small></span><b>밭에 데려오기</b></button>').join('')+'</div>':'')+'</section>';
  }
  function plantDetail(plant, index, profile, state) {
    const type=validType(plant.type),stage=Math.min(3,integer(plant.stage)),level=levelFor(profile,type).level,cost=stage===3?10:5;
    const enough=integer(state.fertilizer)>=cost,remaining=stage===3?cost:(3-stage)*5;
    return '<section class="cult-selection cult-plant-information" tabindex="-1" data-selected-plot="'+index+'" aria-label="'+esc(names[type])+' 성장 정보"><div class="cult-section-heading"><div><small>'+(index+1)+'번 밭 · '+esc(stageNames[stage])+'</small><h3>'+esc(names[type])+'가 만드는 아이템</h3></div><span class="cult-count">Lv.'+level+'</span></div><div class="cult-harvest-preview">'+icon(itemIds[type])+'<div><strong>'+esc(itemNames[type])+' <b>× 1</b></strong><p>'+esc(effect(itemIds[type],level))+'</p></div></div><p class="cult-growth-message">'+(plant.ready?'지금 수확할 수 있어요. 친구는 밭에 그대로 남아요.':stage===3?'비료 10개를 주면 다음 아이템이 바로 준비돼요.':'첫 수확까지 비료 '+remaining+'개 · '+(3-stage)+'번 더 키워 주세요.')+'</p><button type="button" class="cult-primary" data-cult-action="'+(plant.ready?'harvest':'fertilize')+'" data-plot="'+index+'" '+(!plant.ready&&!enough?'disabled':'')+'>'+icon(plant.ready?'gift':'fertilizer')+(plant.ready?'아이템 수확하기':'비료 '+cost+'개로 키우기')+'</button>'+(!plant.ready&&!enough?'<p class="cult-resource-shortage">비료가 '+(cost-integer(state.fertilizer))+'개 부족해요.</p><button type="button" class="cult-secondary" data-cult-action="play">메인게임에서 비료 모으기</button>':'')+'<p class="cult-item-use">수확한 아이템은 메인게임의 아이템 가방에서 사용해요.</p><details class="cult-growth-detail"><summary>성장 단계 · 친구 보관하기</summary><div class="cult-growth-steps" aria-label="성장 단계 '+stageNames[stage]+'">'+stages.map((label,i)=>'<span class="'+(i<=stage?'is-done':'')+(i===stage?' is-current':'')+'"><i>'+(i<stage?icon('check'):String(i+1))+'</i><small>'+esc(label)+'</small></span>').join('')+'</div><button type="button" class="cult-quiet" data-cult-action="store-plant" data-plot="'+index+'">친구를 쉬는 곳으로 옮기기</button><p class="cult-fine">성장과 준비된 아이템은 그대로 보관돼요.</p></details></section>';
  }
  function garden(raw, context = {}) {
    const summary=overview(raw,context),state=summary.state,profile=context.profile||{},unlocked=summary.unlockedPlots;
    const ready=summary.readyCount,cleared=(state.clearedLevels||[]).filter(Boolean).length;
    const next=cleared<3?{at:3,count:4}:cleared<10?{at:10,count:6}:cleared<20?{at:20,count:9}:null;
    const requested=Number(context.selectedPlot),selected=Number.isInteger(requested)&&requested>=0&&requested<unlocked?requested:null;
    const selectedPlant=selected!==null?state.plots?.[selected]:null,focus=selected===null?(state.plots||[]).slice(0,unlocked).findIndex(p=>!p):selected,columns=unlocked===4?2:3;
    const plotMarkup=Array.from({length:unlocked},(_,i)=>{
      const rowStart=Math.floor(i/columns)*columns,rowHasFriend=(state.plots||[]).slice(rowStart,rowStart+columns).some(Boolean);
      return plot(state.plots?.[i],i,selected===i,profile,rowHasFriend,state.fertilizer);
    }).join('');
    const decorationState=root.LumiGarden?.summary?.(profile),catalog=root.LumiGarden?.catalog||[];
    const decorItems=(decorationState?Object.values(decorationState.garden.equipped).map(id=>catalog.find(item=>item.id===id)).filter(Boolean):[]).slice(0,3);
    const decorPreview=root.LumiHome?.decoration?(decorItems.length?decorItems:catalog.filter((_,i)=>[0,2,4].includes(i))).map(item=>root.LumiHome.decoration(item)).join(''):icon('leaf');
    const activeCount=(state.plots||[]).filter(Boolean).length,firstPlanting=activeCount===0&&summary.totalSeeds>0;
    const selection=selectedPlant?plantDetail(selectedPlant,selected,profile,state):focus>=0?seedPicker(state,focus,context):'<div class="cult-filled-note">'+icon('leaf')+'<p>자라는 친구를 눌러 비료를 주거나 아이템을 수확해요.</p></div>';
    return '<div class="cult-screen cult-garden '+(firstPlanting?'is-first-planting':'')+'"><header class="cult-heading"><div><h1 id="v2-heading" tabindex="-1">나의 정원</h1><p class="cult-garden-purpose">친구를 키워 <strong>메인게임 아이템</strong>을 수확해요.</p></div></header>'+
      '<div class="cult-wallet"><span>'+icon('fertilizer')+'<span><small>비료</small><b>'+integer(state.fertilizer)+'</b></span></span><span>'+icon('seed')+'<span><small>씨앗</small><b>'+integer(summary.totalSeeds)+'</b></span></span><button type="button" data-cult-action="inventory" aria-label="수확한 아이템 '+integer(summary.totalItems)+'개 보기">'+icon('gift')+'<span><small>아이템</small><b>'+integer(summary.totalItems)+'</b></span><i aria-hidden="true">›</i></button></div>'+
      (firstPlanting?selection:'')+
      '<section class="cult-farm" aria-label="친구를 키우는 '+unlocked+'칸 텃밭">'+scenery()+'<div class="cult-farm-sign"><span>햇살밭</span><small>'+activeCount+' / '+unlocked+' 친구</small></div><div class="cult-farm-caption">'+(ready?'<span class="is-ready">'+icon('gift')+'아이템 '+ready+'개 수확 가능</span>':'<span>'+icon('seed')+(activeCount?'친구를 눌러 키우거나 아이템을 수확해요':firstPlanting?(focus+1)+'번 밭 선택 중 · 위에서 씨앗을 심어요':'빈 밭을 눌러 씨앗을 골라요')+'</span>')+'</div><div class="cult-plots" data-plot-count="'+unlocked+'">'+plotMarkup+'</div></section>'+
      '<p class="cult-feedback" role="status" aria-live="polite">'+esc(context.feedback||'')+'</p>'+
      (!firstPlanting?selection:'')+
      (next?'<div class="cult-expansion">'+icon('lock')+'<span>서로 다른 '+next.at+'단계를 클리어하면<br><strong>밭이 '+next.count+'칸으로 넓어져요</strong></span><b>'+cleared+'/'+next.at+'</b></div>':'<div class="cult-expansion is-complete">'+icon('leaf')+'<span>아홉 칸 모두 열렸어요. 원하는 친구로 채워 보세요.</span></div>')+
      '<div class="cult-section-heading"><h2>내 정원 꾸미기</h2></div><div class="cult-garden-links"><button type="button" class="cult-decor-link" data-cult-action="decorations"><span class="cult-decor-art" aria-hidden="true">'+decorPreview+'</span><span><strong>풍경 꾸미기</strong><small>'+(decorationState?.equipped?'소품 '+decorationState.equipped+'개 배치 중':'꽃길·벤치·등불로 바뀌는 풍경')+'</small></span><b aria-hidden="true">›</b></button><button type="button" data-cult-action="profile"><span class="cult-link-art">'+portrait(validType(profile.selectedBuddy))+'</span><span><strong>캐릭터와 성장</strong><small>친구 바꾸기 · 아이템 효과 확인</small></span><b aria-hidden="true">›</b></button></div>'+
      '<details class="cult-recycle"><summary>남는 씨앗을 비료로 바꾸기</summary><p>씨앗 1개를 비료 3개로 바꿔요. 한 번에 한 개씩 바뀌어요.</p><div>'+names.map((name,type)=>'<button type="button" data-cult-action="recycle-seed" data-type="'+type+'" '+(!integer(state.seeds?.[type])?'disabled':'')+'>'+esc(name)+' <b>'+integer(state.seeds?.[type])+'</b><small>비료 +3</small></button>').join('')+'</div></details></div>';
  }
  function profile(raw, context = {}) {
    const state=normalize(raw),profile=context.profile||{},type=validType(context.selectedType ?? profile.selectedBuddy),initial=!state.initialized;
    const progress=levelFor(profile,type),item=meta(itemIds[type]);
    const nicknameReadOnly=Boolean(context.registered&&!initial);
    const savedName=typeof context.nickname==='string'&&context.nickname.trim();
    const nicknameHelp=nicknameReadOnly?'지금 쓰고 있는 닉네임이에요.':initial&&context.registered&&savedName?'기존 계정으로 이어가요. 닉네임을 그대로 쓰거나 바꿀 수 있어요.':'2~16자 · 다른 친구와 겹치지 않는 이름';
    const choices=names.map((name,i)=>{
      const level=levelFor(profile,i).level,selected=i===type;
      return '<button type="button" class="cult-character '+(selected?'is-selected':'')+'" data-cult-action="choose-character" data-type="'+i+'" '+(context.busy?'disabled ':'')+'aria-pressed="'+selected+'" aria-label="'+esc(name)+', 레벨 '+level+(selected?', 선택됨':' 선택')+'" style="--friend-color:'+colors[i]+';--friend-light:'+lights[i]+'"><span class="cult-character-avatar">'+portrait(i,selected?'happy':'idle')+'<span class="cult-character-level">Lv.'+level+'</span>'+(selected?'<span class="cult-chosen">'+icon('check')+'</span>':'')+'</span><strong>'+esc(name)+'</strong></button>';
    }).join('');
    const growth=!initial?'<details class="cult-growth-more"><summary>성장 자세히 보기 <span>Lv.'+progress.level+'</span></summary><div class="cult-level-summary"><div><strong>'+esc(names[type])+'의 경험치</strong><span>'+integer(progress.xp)+(progress.next?' / '+progress.next:' XP')+'</span></div><div class="cult-level-track" role="progressbar" aria-label="'+esc(names[type])+' 경험치" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(Math.max(0,Math.min(1,progress.progress))*100)+'"><span style="width:'+Math.max(0,Math.min(1,progress.progress))*100+'%"></span></div><p>'+esc(progress.level>=5?'가장 든든한 선물을 만들어요.':'다음 강화 · Lv.'+(progress.level>=3?5:3)+' '+effect(item.id,progress.level>=3?5:3))+'</p></div></details>':'<p class="cult-welcome-gift">'+icon('gift')+'첫 선물 · 선택한 친구 씨앗 1개 + 비료 15</p>';
    return '<div class="cult-screen cult-profile"><header class="cult-heading cult-profile-heading">'+portrait(type,'happy')+'<div><h1>'+(initial?'내 이름과 친구 선택':'함께할 친구')+'</h1><p>'+(initial?'베지팡에 어서 와요':'친구마다 아이템이 달라요')+'</p></div></header><form id="cult-profile-form" class="cult-profile-form" novalidate aria-busy="'+Boolean(context.busy)+'"><label for="cult-nickname">내 닉네임</label><input id="cult-nickname" name="nickname" type="text" inputmode="text" aria-required="true" value="'+esc(context.nickname)+'" autocomplete="nickname" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="친구들이 부를 이름" '+(context.busy?'disabled ':'')+(nicknameReadOnly?'readonly ':'')+'aria-describedby="cult-nickname-help'+(context.error?' cult-nickname-error':'')+'"'+(context.error?' aria-invalid="true"':'')+'><p id="cult-nickname-help" class="cult-note">'+nicknameHelp+'</p><fieldset><legend>함께할 친구</legend><div class="cult-character-grid">'+choices+'</div></fieldset><div class="cult-character-power" style="--friend-color:'+colors[type]+';--friend-light:'+lights[type]+'">'+icon(item.id)+'<div><span>'+esc(names[type])+'의 아이템 · Lv.'+progress.level+'</span><h2>'+esc(item.name)+'</h2><p>'+esc(effect(item.id,progress.level))+'</p></div></div>'+growth+(context.error?'<p id="cult-nickname-error" class="cult-form-error" role="alert">'+esc(context.error)+'</p>':'')+'<button type="submit" class="cult-primary" data-cult-action="finish-profile" '+(context.busy?'disabled':'')+'>'+(context.busy?'이름을 확인하고 있어요…':initial?'이 친구와 시작하기':esc(names[type])+'와 함께하기')+'<span aria-hidden="true">›</span></button><p class="cult-fine">친구는 언제든 바꿀 수 있어요. 성장 기록은 그대로예요.</p></form>'+(!initial?'<button type="button" class="cult-secondary cult-profile-ranking" data-cult-action="ranking" '+(context.busy?'disabled':'')+'><svg class="cult-icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#i-trophy"/></svg> 랭킹 보기</button>':'')+'<div class="cult-status" role="status" aria-live="polite"></div></div>';
  }
  function attendance(raw, context = {}) {
    const summary=overview(raw,context),state=summary.state,attendance=summary.attendance||{},claims=integer(state.attendance?.claims);
    const rows=root.LumiCultivation?.ATTENDANCE || [{day:1,fertilizer:10},{day:2,seeds:1},{day:3,fertilizer:15},{day:4,items:1},{day:5,fertilizer:20},{day:6,seeds:2},{day:7,fertilizer:25,items:2}];
    const cycleClaimed=claims%7;
    // On the seventh claim keep the completed cycle visible until tomorrow.
    const visibleClaimed=attendance.claimedToday && cycleClaimed===0 && claims>0?7:cycleClaimed;
    const next=attendance.nextDay || (cycleClaimed+1);
    const claimButton='<button type="button" class="cult-primary" data-cult-action="claim-attendance" '+(!attendance.eligible?'disabled':'')+'>'+icon(attendance.claimedToday?'check':'gift')+(attendance.claimedToday?'오늘 선물을 받았어요':next+'일째 선물 받기')+'</button>';
    return '<div class="cult-screen cult-attendance"><div class="cult-attendance-hero">'+icon('gift')+'<span></span><i></i></div><header class="cult-heading"><div><span class="cult-eyebrow">반가워요, 오늘도</span><h1>출석 선물</h1></div></header><p class="cult-lead">하루 한 번, 누적 7회 선물을 받아요.</p>'+claimButton+'<div class="cult-attendance-grid">'+rows.map((r,i)=>{
      const day=integer(r.day,i+1),done=day<=visibleClaimed,today=!attendance.claimedToday && day===next,kind=r.items?'gift':r.seeds?'seed':'fertilizer';
      const label=[r.fertilizer?'비료 '+r.fertilizer:'',r.seeds?'씨앗 '+r.seeds:'',r.items?'아이템 '+r.items:''].filter(Boolean).join(' + ');
      return '<div class="cult-day '+(done?'is-claimed ':'')+(today?'is-next ':'')+(day===7?'is-special':'')+'"><span class="cult-day-label">'+day+'일째</span>'+icon(done?'check':kind)+'<strong>'+esc(label)+'</strong><small>'+(done?'받았어요':today?'오늘 받을 선물':day===7?'일곱 번째 선물':'조금씩 모아요')+'</small></div>';
    }).join('')+'</div><p class="cult-fine">하루 쉬어도 이어서 받아요. 한국 시간 자정에 갱신돼요.<br>씨앗과 아이템은 선택한 친구의 것으로 받아요.</p><div class="cult-status" role="status" aria-live="polite"></div></div>';
  }
  function inventory(raw, context = {}) {
    const state=normalize(raw),profile=context.profile||{},active=context.activeItem;
    const tools=integer(context.trapTools),playable=context.playable!==false;
    const title=context.title || '친구들이 준 선물';
    return '<div class="cult-screen cult-inventory"><header class="cult-heading"><div><span class="cult-eyebrow">정원에서 퍼즐로</span><h1>'+esc(title)+'</h1></div></header><p class="cult-lead">'+(playable?'아이템을 고른 뒤 사용할 칸을 눌러 주세요.':'정원 친구가 자라면 전용 아이템을 선물해요.')+'</p>'+(tools?'<button type="button" class="cult-tool-card '+(active==='trap-tool'?'is-selected':'')+'" data-cult-action="choose-item" data-item="trap-tool" '+(context.disabled?'disabled':'')+'>'+icon('trap-tool')+'<span><strong>함정 가위 <b>'+tools+'개</b></strong><small>이 판의 함정 한 칸을 풀어요</small><em>매 판 무료 · 이동 차감 없음</em></span>'+(active==='trap-tool'?icon('check'):'<b aria-hidden="true">›</b>')+'</button>':'')+'<div class="cult-inventory-list">'+itemIds.map((id,type)=>{
      const count=integer(state.items?.[id]),level=levelFor(profile,type).level;
      return '<button type="button" class="cult-inventory-item '+(active===id?'is-selected':'')+'" data-cult-action="choose-item" data-item="'+id+'" '+(!count||context.disabled||!playable?'disabled':'')+' style="--friend-color:'+colors[type]+';--friend-light:'+lights[type]+'" aria-label="'+esc(itemNames[type])+', '+count+'개, 레벨 '+level+'">'+icon(id)+'<span><small>'+esc(names[type])+'의 선물 · Lv.'+level+'</small><strong>'+esc(itemNames[type])+'</strong><em>'+esc(effect(id,level))+'</em></span><b>×'+count+'</b>'+(active===id?'<i>'+icon('check')+'</i>':'')+'</button>';
    }).join('')+'</div>'+(active?'<button type="button" class="cult-quiet" data-cult-action="cancel-item">아이템 선택 취소</button>':'')+'<p class="cult-fine">'+(playable?'효과가 적용됐을 때만 아이템을 써요. 이동 횟수는 줄지 않아요.':'캐릭터가 Lv.3 · Lv.5로 자라면 아이템도 강해져요.')+'</p><button type="button" class="cult-secondary" data-cult-action="garden">내 정원으로 가기 <span aria-hidden="true">›</span></button><div class="cult-status" role="status" aria-live="polite"></div></div>';
  }
  function homeSummary(raw, context = {}) {
    const summary=overview(raw,context),state=summary.state,ready=integer(summary.readyCount);
    return '<div class="cult-home-summary"><button type="button" class="cult-home-garden '+(ready?'has-gifts':'')+'" data-cult-action="garden">'+icon(ready?'gift':'seed')+'<span><strong>나의 정원</strong><small>'+(ready?'받을 아이템 '+ready+'개':'씨앗 '+integer(summary.totalSeeds)+' · 비료 '+integer(state.fertilizer))+'</small></span>'+(ready?'<span class="cult-home-ready">수확</span>':'')+'<b aria-hidden="true">›</b></button></div>';
  }
  return Object.freeze({ garden, profile, attendance, inventory, homeSummary, icon, portrait });
});
