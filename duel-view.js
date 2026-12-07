/* Compact duel feedback. Scores/turns always come from the committed model;
 * only the optional opponent-board preview follows animation frames. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.LumiDuelView=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
  'use strict';
  const panels=new WeakMap();
  const number=value=>Number.isSafeInteger(value)&&value>=0?value:0;
  const fmt=value=>number(value).toLocaleString('ko-KR');
  const itemNames={leaf:'십자 제거',drill:'세로 제거',prism:'같은 색 제거',bomb:'주변 제거',boomerang:'가로 제거',hammer:'망치'};
  const toolPaths={
    hammer:'<path d="m14 3 7 7-3 3-2-2-9 9-3-3 9-9-2-2 3-3Z"/>',
    'trap-tool':'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8.5 7.5 12 12m-12-3 12-12M11 12h1"/>',
    vine:'<path d="M8 21c6-4 1-10 7-18M11 15c-6 0-7-3-7-6 5 0 8 2 7 6Zm2-6c0-4 3-6 7-6 0 5-3 7-7 6Z"/>',
    frost:'<path d="M12 2v20M3.4 7l17.2 10M3.4 17 20.6 7M8 4l4 3 4-3M8 20l4-3 4 3M3 11l5-1-1-5M21 13l-5 1 1 5M7 19l1-5-5-1M17 5l-1 5 5 1"/>',
    shield:'<path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Z"/><path d="m8 12 3 3 5-6"/>',
    leaf:'<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3Z"/>',
    drill:'<path d="M12 3v18m-5-5 5 5 5-5M7 3h10M7 7h10M7 11h10"/>',
    prism:'<path d="m12 3 9 9-9 9-9-9 9-9Z"/><path d="m12 3 4 9-4 9-4-9 4-9ZM3 12h18"/>',
    bomb:'<circle cx="10" cy="14" r="7"/><path d="m14 8 3-3m-1-3 2 2m1 3 3 1m-4-5 1-2"/>',
    boomerang:'<path d="M3 12h18m-5-5 5 5-5 5M3 7v10"/>'
  };
  function toolIcon(id){return '<svg class="duel-tool-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(toolPaths[id]||toolPaths.hammer)+'</svg>';}
  const setText=(node,value)=>{if(node.textContent!==value)node.textContent=value;};

  function actionText(action){
    if(!action)return '내가 움직이면 컴퓨터도 한 수 둬요';
    let text;
    if(action.kind==='play')text='퍼즐 연결';
    else if(action.kind==='attack')text=action.id==='shield'?'방패 준비':action.id==='vine'?'덩굴 2칸 보냄':'서리 2칸 보냄';
    else if(action.kind==='item')text=action.id==='trap-tool'?'잠긴 칸 1개 해제':(itemNames[action.id]||'도구')+' 사용';
    else if(action.kind==='pass')text=action.reason==='locked-cells'?'잠긴 칸 때문에 한 턴 쉼':action.reason==='no-legal-move'?'연결할 수가 없어 한 턴 쉼':action.reason==='action-unavailable'?'쓸 수 있는 행동이 없어 한 턴 쉼':'한 턴 쉼';
    else text='행동 완료';
    if(Number.isSafeInteger(action.scoreGain)&&action.scoreGain>=0)text+=' · '+(action.scoreGain?'+'+fmt(action.scoreGain)+'점':'점수 유지');
    else if(action.kind==='attack'||action.kind==='pass'||action.id==='trap-tool')text+=' · 점수 유지';
    return text;
  }

  function present(state){
    const player=state.player||{},opponent=state.opponent||{},total=number(state.totalTurns)||15;
    const turn=Math.min(total,number(state.turn)),cpuTurn=Math.max(0,total-number(opponent.turnsLeft));
    const gap=number(player.score)-number(opponent.score),action=state.lastOpponentAction;
    const difference=gap===0?'동점':fmt(Math.abs(gap))+'점 '+(gap>0?'앞서요':'뒤져요');
    return Object.freeze({
      playerScore:fmt(player.score),opponentScore:fmt(opponent.score),turn,cpuTurn,
      turnText:turn+' / '+total+'턴',difference,
      cpuLabel:action?'컴퓨터 · '+cpuTurn+'턴':'컴퓨터 연습',
      actionText:actionText(action),
      finished:Boolean(state.finished),
      finishText:state.endedReason==='time'?'시간 종료 · 현재 점수로 결과를 확인해요':'대결 종료 · 결과를 확인해요',
      playerShield:Boolean(player.shield),opponentShield:Boolean(opponent.shield),
      lockedCells:(state.opponentHazards||[]).length,
      previewText:'컴퓨터 '+cpuTurn+'턴 완료 · 잠긴 칸 '+(state.opponentHazards||[]).length+'개'
    });
  }

  function syncPreview(panel,local){
    const preview=panel.querySelector('#duel-opponent-preview'),button=panel.querySelector('[data-duel-preview]');
    preview.hidden=!local.open;button.setAttribute('aria-expanded',String(local.open));
    button.setAttribute('aria-label','컴퓨터 보드 '+(local.open?'접기':'펼치기'));
    setText(button.querySelector('span'),local.open?'접기':'보드');
    if(local.open&&local.miniBoard!==local.paintedBoard){
      panel.querySelector('.duel-mini-wrap').innerHTML=local.miniBoard||'';
      local.paintedBoard=local.miniBoard;
    }
  }

  function render(panel,{key='',state,frame,warning='',pending=false,busy=false,miniBoard='',pauseIcon='Ⅱ'}={}){
    if(!panel||!state)return null;
    let local=panels.get(panel);
    if(!local){
      local={key,open:false,miniBoard:'',paintedBoard:null};panels.set(panel,local);
      panel.classList.add('duel-panel-compact');
      panel.innerHTML='<div class="duel-scoreboard"><div class="duel-score-pair"><div><small>나 <span class="duel-shield-tag" data-duel-shield="player" hidden>방패</span></small><strong id="duel-player-score">0</strong></div><div><small>컴퓨터 <span class="duel-shield-tag" data-duel-shield="opponent" hidden>방패</span></small><strong id="duel-opponent-score">0</strong></div></div><p class="duel-turn-status"><b id="duel-turn-count"></b><span id="duel-score-difference"></span></p></div><button type="button" class="duel-pause" data-duel-pause>'+pauseIcon+'</button><div class="duel-live-row"><p class="duel-cpu-activity" role="status" aria-live="polite" aria-atomic="true"><small id="duel-cpu-label"></small><strong id="duel-cpu-action"></strong></p><button type="button" class="duel-preview-toggle" data-duel-preview aria-expanded="false" aria-controls="duel-opponent-preview" aria-label="컴퓨터 보드 펼치기"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9 3v18m6-18v18M3 9h18M3 15h18"/></svg><span>보드</span></button></div><p class="duel-warning" role="status" hidden></p><div id="duel-opponent-preview" class="duel-opponent-preview" hidden><div class="duel-mini-wrap" role="img"></div><p class="duel-preview-caption"></p></div>';
      panel.addEventListener('click',event=>{
        if(!event.target.closest?.('[data-duel-preview]'))return;
        local.open=!local.open;syncPreview(panel,local);root?.LumiMobile?.fit?.();
      });
    }
    if(local.key!==key){local.key=key;local.open=false;}
    local.miniBoard=miniBoard;
    const info=present(state),query=selector=>panel.querySelector(selector);
    setText(query('#duel-player-score'),info.playerScore);
    setText(query('#duel-opponent-score'),info.opponentScore);
    setText(query('#duel-turn-count'),info.turnText);
    setText(query('#duel-score-difference'),info.difference);
    setText(query('#duel-cpu-label'),info.cpuLabel);
    setText(query('#duel-cpu-action'),info.actionText);
    query('[data-duel-shield="player"]').hidden=!info.playerShield;
    query('[data-duel-shield="opponent"]').hidden=!info.opponentShield;
    query('[data-duel-pause]').setAttribute('aria-label',info.finished?'대결 결과 보기':'대결 일시 정지');
    const alert=query('.duel-warning'),message=info.finished?info.finishText:warning;
    setText(alert,message);alert.hidden=!message;alert.classList.toggle('is-pending',Boolean(pending&&!info.finished));
    panel.dataset.cpuTurn=String(info.cpuTurn);panel.dataset.resolving=String(Boolean(busy));
    const hazards=frame?.duelHazards||state.opponentHazards||[];
    query('.duel-mini-wrap').setAttribute('aria-label','컴퓨터의 현재 보드, 잠긴 칸 '+hazards.length+'개');
    setText(query('.duel-preview-caption'),info.previewText);
    syncPreview(panel,local);
    return info;
  }

  return Object.freeze({present,actionText,render,toolIcon});
});
