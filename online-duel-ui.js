/* Two-human online duel UI. Every board, inventory, score and result comes from
 * the authenticated server response. Device profile and saved progress are not written. */
(function(root){
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const itemIds=['leaf','drill','prism','bomb','boomerang','hammer'];
  const items={leaf:'십자 제거',drill:'세로 제거',prism:'같은 색 제거',bomb:'주변 제거',boomerang:'가로 제거',hammer:'망치','trap-tool':'잠금 해제',vine:'덩굴',frost:'서리',shield:'방패'};
  const toolLabels={leaf:'십자',drill:'세로',prism:'같은 색',bomb:'주변',boomerang:'가로',hammer:'망치','trap-tool':'해제',vine:'덩굴',frost:'서리',shield:'방패'};
  const effects={leaf:'선택한 칸과 상하좌우 제거',drill:'세로 한 줄',prism:'같은 색 전체',bomb:'주변 3×3칸',boomerang:'가로 한 줄',hammer:'원하는 한 칸','trap-tool':'덩굴이나 서리 한 칸 해제',vine:'상대 2칸 잠금',frost:'상대 2칸 서리',shield:'다음 방해 1회 막기'};
  const number=v=>Number.isSafeInteger(v)&&v>=0?v:0;
  const fmt=v=>number(v).toLocaleString('ko-KR');
  const at=v=>typeof v==='number'?v:Date.parse(v);
  const terminal=s=>['finished','cancelled','expired'].includes(s);
  const same=(a,b)=>Boolean(a&&b&&a.r===b.r&&a.c===b.c);
  const requestId=()=>root.crypto?.randomUUID?.()||'duel-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,14);
  const icon=id=>'<svg class="icon" aria-hidden="true"><use href="#i-'+id+'"/></svg>';
  const errorText=error=>{
    const code=error?.code||error?.reason||'';
    const messages={
      DUEL_INVALID_ACTION:'블록이나 아이템을 다시 골라 주세요. 턴은 그대로예요.',
      DUEL_STALE_TURN:'대결 상태가 바뀌었어요. 최신 보드를 불러올게요.',
      DUEL_NOT_STARTED:'잠시만 기다려 주세요. 곧 시작해요.',
      DUEL_WAITING:'상대가 참여하고 두 사람이 준비하면 시작해요.',
      DUEL_NOT_FOUND:'대결을 찾을 수 없어요. 현재 대결을 다시 확인해 주세요.',
      DUEL_IN_PROGRESS:'진행 중인 대결이 있어요. 대결을 다시 불러올게요.',
      DUEL_SELF_JOIN:'내가 만든 초대에는 참여할 수 없어요. 친구에게 코드를 보내 주세요.',
      DUEL_ALREADY_MATCHED:'이미 다른 친구가 참여한 대결이에요. 새 초대 코드를 받아 주세요.',
      DUEL_RULESET_CHANGED:'대결 버전이 바뀌었어요. 새로고침 후 다시 시도해 주세요.',
      INVALID_DUEL_CODE:'초대 코드를 다시 확인해 주세요. 영문과 숫자로 된 12자리 코드예요.',
      DUEL_CODE_NOT_FOUND:'초대 코드를 찾을 수 없어요. 12자리 코드를 확인해 주세요.',
      DUEL_INVITE_EXPIRED:'초대 대기 시간이 끝났어요. 친구에게 새 코드를 받아 주세요.',
      DUEL_REQUEST_REUSED:'요청을 다시 확인해야 해요. 최신 대결을 불러올게요.',
      NOT_FOUND:'초대 코드를 찾을 수 없어요. 코드를 다시 확인해 주세요.',
      INVITE_NOT_FOUND:'초대 코드를 찾을 수 없어요. 코드를 다시 확인해 주세요.',
      INVALID_CODE:'초대 코드를 다시 확인해 주세요.',
      MATCH_FULL:'이미 다른 친구가 참여한 대결이에요.',
      MATCH_EXPIRED:'대기 시간이 끝났어요. 새 대결을 만들어 주세요.',
      MATCH_NOT_FOUND:'이 대결을 찾을 수 없어요. 현재 대결을 다시 확인해 주세요.',
      SELF_JOIN:'내가 만든 초대에는 참여할 수 없어요. 친구에게 코드를 보내 주세요.',
      ALREADY_MATCHED:'진행 중인 대결이 있어요. 대결을 다시 불러올게요.',
      MATCH_ACTIVE:'진행 중인 대결이 있어요. 대결을 다시 불러올게요.',
      NOT_READY:'두 사람이 모두 준비하면 시작해요.',
      NOT_STARTED:'잠시만 기다려 주세요. 곧 시작해요.',
      STALE_TURN:'대결 상태가 바뀌었어요. 최신 보드를 불러올게요.',
      TURN_CONFLICT:'대결 상태가 바뀌었어요. 최신 보드를 불러올게요.',
      RULESET_CHANGED:'대결 버전이 바뀌었어요. 새로고침 후 다시 시도해 주세요.',
      RATE_LIMITED:'요청이 잠시 몰렸어요. 조금 뒤 다시 시도해 주세요.',
      UNAUTHORIZED:'계정을 확인하지 못했어요. 순위 화면에서 계정 연결을 확인해 주세요.',
      INVALID_TOKEN:'계정을 확인하지 못했어요. 순위 화면에서 계정 연결을 확인해 주세요.',
      'blocked':'잠긴 칸이에요. 해제 도구나 망치로 풀어 주세요.',
      'no-match':'같은 색이 3개 이상 이어지도록 블록을 바꿔 주세요.',
      'not-adjacent':'서로 붙어 있는 두 칸을 바꿔 주세요.',
      'empty':'다 쓴 아이템이에요.',
      'no-trap':'해제할 덩굴이나 서리가 있는 칸을 골라 주세요.',
      'shield-active':'방패가 이미 준비돼 있어요.',
      'too-late':'상대의 남은 턴이 적어 방해 아이템을 보낼 수 없어요.',
      'no-space':'상대 보드에 방해 아이템을 놓을 빈자리가 없어요.',
      'no-turns':'내 15턴을 모두 사용했어요. 상대의 결과를 기다려 주세요.',
      'legal-move-available':'아직 연결할 수 있는 칸이 있어요.',
      'finished':'이미 대결이 끝났어요. 결과를 불러올게요.'
    };
    return messages[code]|| (Number(error?.status)===401?messages.UNAUTHORIZED:Number(error?.status)===429?messages.RATE_LIMITED:'연결을 확인해 주세요. 진행 중인 대결은 그대로 이어집니다.');
  };
  function create({container,request,identity,onExit,onMainRanking,audio,feedback,cpuTest}={}){
    if(!container||typeof request!=='function')throw new TypeError('Online duel UI needs a container and request function');
    let opened=false,active=true,disposed=false,generation=0,mode='friend',match=null,board=null,initialEntry=false;
    let testSession=false;
    let viewKey='',flight=null,sending=false,animating=false,pending=null,selectedItem=null;
    let timer=0,pollTimer=0,clockAnchor=null,deadlineRefresh=false,inviteDraft='',composing=false;
    let connection='',message='',pollMessage='',initialFailed=false,period='week',rankRequest=0,rankLoading=false,ranking=null,stats=null;
    let confirm=null,confirmFocus=null,opponentOpen=false,opponentSignature='',ownSignature='',paintVersion=-1;
    let pollFailures=0,needsSync=false,exitDestination='parent',inviteFitFrame=0,resultCueId=null;
    const q=s=>container.querySelector(s);
    const setText=(selector,value)=>{const n=typeof selector==='string'?q(selector):selector;if(n&&n.textContent!==String(value))n.textContent=String(value);};
    const now=()=>clockAnchor?clockAnchor.server+(root.performance.now()-clockAnchor.local):Date.now();
    const live=()=>opened&&active&&!disposed;
    const isActive=()=>Boolean(match&&['matched','active'].includes(match.status));
    const inPlay=()=>Boolean(match?.status==='active'&&match.game&&!match.game.finished);
    const beforeStart=()=>inPlay()&&Number.isFinite(at(match.startsAt))&&now()<at(match.startsAt);
    const canInput=()=>live()&&inPlay()&&!beforeStart()&&now()<at(match.endsAt)&&match.game.self.canAct&&!sending&&!pending&&!animating&&!confirm&&!needsSync&&(testSession||navigator.onLine!==false);
    function say(text){message=text||'';setText('.onl-message',message);}
    function connectionText(text){connection=text||'';const el=q('.onl-connection');if(el){el.hidden=!connection;setText(el,connection);}}
    function recoveredConnection(){
      initialFailed=false;pollFailures=0;connectionText('');
      if(pollMessage&&message===pollMessage)say('');
      pollMessage='';
    }
    function clearTimers(){clearTimeout(timer);clearTimeout(pollTimer);timer=pollTimer=0;}
    function fitScoreText(){
      if(!live()||container.dataset.onlineView!=='game')return;
      for(const node of container.querySelectorAll('.onl-self-score,.onl-other-score')){
        // Start from this layout's normal size, shrinking only overflowing text.
        node.style.fontSize='';
        let fontSize=parseFloat(root.getComputedStyle(node).fontSize);
        const width=node.getBoundingClientRect().width,range=document.createRange();range.selectNodeContents(node);
        let textWidth=range.getBoundingClientRect().width;
        // Optical font metrics may change as the size changes; remeasure, bounded.
        for(let attempt=0;attempt<3&&width>0&&textWidth>width;attempt++){
          fontSize=fontSize*Math.max(1,width-1)/textWidth;
          node.style.fontSize=fontSize.toFixed(2)+'px';
          textWidth=range.getBoundingClientRect().width;
        }
      }
    }
    function fitInviteInput(){
      cancelAnimationFrame(inviteFitFrame);
      inviteFitFrame=requestAnimationFrame(()=>{
        inviteFitFrame=0;
        if(opponentOpen&&root.matchMedia?.('(min-width:560px) and (max-height:500px) and (orientation:landscape)')?.matches)container.scrollTop=0;
        fitScoreText();
        const input=q('#onl-invite-input');
        if(!live()||document.activeElement!==input)return;
        const row=input.closest('.onl-join-form')?.querySelector(':scope > div');
        if(!row)return;
        const area=container.getBoundingClientRect(),rect=row.getBoundingClientRect();
        const top=Number(root.visualViewport?.offsetTop)||0,height=Number(root.visualViewport?.height)||root.innerHeight;
        const visibleTop=Math.max(top,area.top)+12,visibleBottom=Math.min(top+height,area.bottom)-12;
        if(rect.top<visibleTop||rect.bottom>visibleBottom){
          container.scrollTop+=rect.top-(visibleTop+Math.max(0,visibleBottom-visibleTop-rect.height)/2);
        }
      });
    }
    function disposeBoard(){board?.destroy();board=null;ownSignature='';opponentSignature='';paintVersion=-1;selectedItem=null;}
    function ensure(key,html){
      if(viewKey===key)return false;
      disposeBoard();viewKey=key;container.dataset.onlineView=key.split(':')[0];
      q('.onl-view').innerHTML=html;container.scrollTop=0;
      return true;
    }
    function rules(){
      const legacy=match?.game?.rulesRevision==='online-duel-1';
      const tools=legacy?'진행 중이던 판의 도구와 수량을 그대로 이어가요.':'두 사람 모두 망치 2개, 잠금 해제 4개, 덩굴 2개, 서리 1개, 방패 1개로 시작해요.';
      return '<details class="onl-rules"><summary>대결 방법</summary><p>120초 동안 각자 15턴을 써요. 점수가 높은 쪽이 이기고, 같으면 무승부예요.</p><p>'+tools+' 교환과 아이템 사용은 한 번에 1턴이에요. 움직일 수 없을 때만 턴을 넘길 수 있어요.</p><p>망치는 원하는 한 칸을 제거해요. 해제 도구는 덩굴이나 서리만 한 칸 풀어요. 덩굴·서리는 상대 2칸을 잠그며, 예고 후 상대가 한 번 더 행동한 다음 도착해요. 덩굴은 도구로 풀고 서리는 두 번 행동하면 풀려요. 방패는 다음 방해 한 번을 막아요.</p><p>매치로 2배 게이지를 채우면 다음 블록 교환 3회 동안 매치 점수가 2배예요. 도구를 써도 2배의 남은 교환 횟수는 줄지 않아요.</p><p>'+(testSession?'컴퓨터와 하는 테스트는 순위와 전적에 반영되지 않아요. 앱을 잠시 벗어나도 시간은 계속 흘러요.':'친구 대결은 친선 전적, 랜덤 대결은 주간·월간·전체 순위에 기록돼요. 경기 중 나가면 기권패예요. 앱을 잠시 벗어나도 시간은 계속 흘러요.')+'</p></details>';
    }
    function scaffold(){
      container.classList.add('online-duel-screen');
      container.innerHTML='<header class="onl-header"><button type="button" class="onl-back" data-onl="back" aria-label="온라인 대결 나가기">‹</button><div><small class="onl-mode"></small><h1 class="onl-title" tabindex="-1">온라인 대결</h1></div><button type="button" class="onl-rank-link" data-onl="rank" aria-label="온라인 대결 순위">'+icon('trophy')+'</button><button type="button" class="onl-preview-toggle" data-onl="preview" aria-expanded="false" aria-controls="onl-opponent-preview">상대 판</button></header><p class="onl-connection" role="status" hidden></p><div class="onl-view"></div><p class="onl-message" role="status" aria-live="polite"></p><div class="onl-retry-row" hidden><button type="button" class="onl-secondary" data-onl="retry">다시 연결하기</button></div><dialog class="onl-confirm" aria-labelledby="onl-confirm-title"><h2 id="onl-confirm-title">대결에서 나갈까요?</h2><p class="onl-confirm-copy"></p><p class="onl-confirm-error" role="status"></p><div><button type="button" class="onl-secondary" data-onl="stay">계속 대결</button><button type="button" class="onl-danger" data-onl="leave">기권하고 나가기</button></div></dialog>';
      viewKey='';
      q('.onl-confirm').addEventListener('cancel',event=>{event.preventDefault();dismissLeave();});
    }
    function renderLobby(){
      setText('.onl-mode','');
      setText('.onl-title',mode==='random'?'랜덤 대결':mode==='resume'?'온라인 대결':'친구와 대결');
      const key=mode==='random'?'random-lobby':'friend-lobby';
      ensure(key,mode==='random'
        ?'<section class="onl-lobby"><div class="onl-lobby-symbol">'+icon('shuffle')+'</div><p>'+(testSession?'컴퓨터 테스트 · 순위에 반영되지 않아요.':'대결 결과가 순위에 반영돼요.')+'</p><button type="button" class="onl-primary" data-onl="queue">상대 찾기</button><button type="button" class="onl-secondary" data-onl="friend-lobby">친구 초대하기</button></section>'+rules()
        :'<section class="onl-lobby"><div class="onl-lobby-symbol">'+icon('heart')+'</div><p>두 사람 모두 준비하면 시작해요.</p><button type="button" class="onl-primary" data-onl="invite">초대 코드 만들기</button><div class="onl-or" aria-hidden="true"><span>또는</span></div><form class="onl-join-form" novalidate><label for="onl-invite-input">받은 코드로 참여</label><div><input id="onl-invite-input" type="text" name="code" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="20" enterkeyhint="go" placeholder="초대 코드 12자리" aria-describedby="onl-code-help"><button type="submit" class="onl-secondary">참여</button></div><p id="onl-code-help">대소문자를 구분하지 않아요.</p></form></section>'+rules());
      const input=q('#onl-invite-input');if(input&&input.value!==inviteDraft)input.value=inviteDraft;
      controls();
    }
    function playerCard(player,isSelf){
      return '<div class="onl-player '+(isSelf?'is-self':'')+'"><span class="onl-player-role">'+(isSelf?'나':player?'상대':'대기')+'</span><strong>'+esc(player?.nickname||(match?.mode==='friend'?'친구 기다리는 중':'상대 기다리는 중'))+'</strong><small>'+(player?'같은 보드 · 같은 도구':'아직 참여하지 않았어요')+'</small><span class="onl-ready-tag '+(player?.ready?'is-ready':'')+'">'+(player?player.ready?'준비 완료':'준비 전':'연결 대기')+'</span></div>';
    }
    function renderWaiting(){
      const friend=match.mode==='friend',matched=Boolean(match.opponent);
      setText('.onl-mode',friend?'친선 대결 · 전적에 기록':'랜덤 대결 · 순위에 반영');
      setText('.onl-title',matched?'대결 준비':friend?'친구를 기다려요':'상대를 찾고 있어요');
      const changed=ensure('waiting:'+match.id,'<section class="onl-waiting"><div class="onl-roster"></div><div class="onl-invite-card" '+(!friend?'hidden':'')+'><label for="onl-share-code">친구에게 이 코드를 알려 주세요</label><div><input id="onl-share-code" type="text" readonly aria-label="내 초대 코드"><button type="button" class="onl-secondary" data-onl="copy">복사</button></div></div><p class="onl-wait-note" role="status"></p><p class="onl-wait-time"></p><button type="button" class="onl-primary" data-onl="ready">준비 완료</button><button type="button" class="onl-quiet" data-onl="cancel">대기 취소</button></section>'+rules());
      const signature=JSON.stringify([match.self,match.opponent]);
      if(changed||q('.onl-roster').dataset.signature!==signature){q('.onl-roster').innerHTML=playerCard(match.self,true)+'<span class="onl-versus">VS</span>'+playerCard(match.opponent,false);q('.onl-roster').dataset.signature=signature;}
      const share=q('#onl-share-code');if(share&&share.value!==String(match.inviteCode||''))share.value=String(match.inviteCode||'');
      setText('.onl-wait-note',!matched?(friend?'친구가 코드로 참여하면 준비할 수 있어요.':'상대가 접속할 때까지 기다려 주세요. 대기는 언제든 취소할 수 있어요.'):match.self.ready?'준비됐어요. 상대가 준비하면 곧 시작해요.':'두 사람이 모두 준비를 누르면 시작해요.');
      setText('[data-onl="ready"]',match.self.ready?'준비 완료 · 상대 기다리기':'준비 완료');
      q('[data-onl="ready"]').hidden=!matched;
      tick();controls();
    }
    function gameMarkup(){
      return '<section class="onl-game"><div class="onl-scoreboard"><div class="onl-score-side is-self"><small class="onl-name-line"><span class="onl-self-name"></span><b class="onl-me-tag">나</b></small><strong class="onl-self-score">0</strong><span class="onl-self-turns"></span></div><div class="onl-score-center"><div class="onl-clock"><span class="onl-clock-label">남은 시간</span><strong class="onl-clock-value">2:00</strong><div class="onl-clock-track" role="progressbar" aria-label="남은 대결 시간" aria-valuemin="0" aria-valuemax="120"><span></span></div></div><span class="onl-gap"></span></div><div class="onl-score-side"><small class="onl-other-name"></small><strong class="onl-other-score">0</strong><span class="onl-other-turns"></span></div><p class="onl-incoming" role="status" hidden></p></div><div class="onl-board-wrap board-wrap"><div id="onl-board" class="board" aria-label="내 온라인 대결 보드"><div class="board-cells"></div><div class="bud-layer"></div><div class="tiles"></div><div class="terrain-layer"></div></div><div class="onl-countdown" aria-live="polite" hidden><strong></strong><span>같이 시작해요</span></div></div><div class="onl-tools" aria-label="아이템 · 한 번에 1턴"></div><div class="onl-activity-row"><div class="onl-activity-copy"><p class="onl-score-boost"></p><p class="onl-other-action"></p><p class="onl-action-note" role="status"></p></div></div><div id="onl-opponent-preview" class="onl-opponent-preview" hidden><div class="onl-mini-board" role="img"></div><p class="onl-preview-caption"></p></div>'+rules()+'</section>';
    }
    function actionText(action){
      if(!action)return '상대의 첫 수를 기다려요';
      if(root.LumiDuelView?.actionText)return root.LumiDuelView.actionText(action);
      return (action.kind==='play'?'블록 교환':action.kind==='attack'?(items[action.id]||'방해')+' 사용':action.kind==='item'?(items[action.id]||'아이템')+' 사용':'한 턴 쉬기')+(number(action.scoreGain)?' · +'+fmt(action.scoreGain)+'점':'');
    }
    function renderGame(skipBoard=false){
      setText('.onl-mode',match.mode==='friend'?'친선 대결':'랜덤 대결');
      setText('.onl-title',match.testCpu?'랜덤 대결 · 테스트':match.mode==='friend'?'친구 대결':'랜덤 대결');
      const changed=ensure('game:'+match.id,gameMarkup());
      if(changed){
        // Both human duel modes show the real opponent board from the first frame.
        opponentOpen=true;
        board=new root.LumiBoard({board:q('#onl-board'),tiles:q('#onl-board .tiles'),budLayer:q('#onl-board .bud-layer'),cells:q('#onl-board .board-cells'),wrap:q('.onl-board-wrap'),onChoose:choose,onSwap:swap,onEscape:cancelTool,onInteract:()=>audio?.unlock?.(),onCue:(kind,event)=>{
          if(kind!=='impact')return;
          const special=Boolean(event.specialCombo||(event.activated||[]).length||(event.created||[]).length);
          audio?.play?.(event.specialCombo?'combo-'+event.specialCombo:special?'special':'match',event.combo);
          feedback?.(event.specialCombo?'combo':special?'special':event.combo>1?'cascade':'match');
        }});
      }
      const self=match.game.self,other=match.game.opponent,gap=number(self.score)-number(other.score);
      setText('.onl-self-name',match.self.nickname);setText('.onl-other-name',match.opponent?.nickname||'상대');
      q('.onl-self-name').title=match.self.nickname;q('.onl-other-name').title=match.opponent?.nickname||'상대';
      q('.onl-score-side.is-self').setAttribute('aria-label',match.self.nickname+' · 나');
      setText('.onl-self-score',fmt(self.score));setText('.onl-other-score',fmt(other.score));
      setText('.onl-self-turns','남은 '+number(self.turnsLeft)+'턴'+(self.shield?' · 방패':''));
      setText('.onl-other-turns','남은 '+number(other.turnsLeft)+'턴'+(other.shield?' · 방패':''));
      setText('.onl-gap',gap===0?'동점':fmt(Math.abs(gap))+'점 '+(gap>0?'앞섬':'뒤짐'));
      setText('.onl-other-action',other.lastAction?'상대 · '+actionText(other.lastAction):'');
      setText('.onl-score-boost',number(self.feverTurns)>0?'점수 ×2 · 교환 '+number(self.feverTurns)+'회 남음':'2배 충전 '+Math.min(100,number(self.feverCharge))+'%');
      q('.onl-score-boost').classList.toggle('is-active',number(self.feverTurns)>0);
      const primaryTool=self.itemId||itemIds[number(self.type??match.self.buddyType)%6];
      const supplySignature=JSON.stringify([primaryTool,self.supplies||{}]);
      if(changed||q('.onl-tools').dataset.signature!==supplySignature){
        q('.onl-tools').innerHTML=[primaryTool,'trap-tool','vine','frost','shield'].map(id=>
          '<button type="button" class="onl-tool '+(['vine','frost','shield'].includes(id)?'is-attack':'')+'" data-onl="tool" data-tool="'+id+'" aria-label="'+esc(items[id]+', '+number(self.supplies?.[id])+'개, '+effects[id]+', 1턴 사용')+'">'+(root.LumiDuelView?.toolIcon?.(id)||icon('star'))+'<strong>'+esc(toolLabels[id]||items[id])+'</strong><span>× '+number(self.supplies?.[id])+'</span></button>').join('')+'<button type="button" class="onl-tool onl-pass" data-onl="pass" hidden aria-label="움직일 수 없어 점수 없이 1턴 넘김">'+'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m5 5 9 7-9 7V5Zm13 0v14"/></svg><strong>턴 넘김</strong><span>1턴</span></button>';
        q('.onl-tools').dataset.signature=supplySignature;
      }
      const signature=JSON.stringify([self.board,self.duelHazards,self.terrain]);
      if(!skipBoard&&ownSignature!==signature){board.render(self,'static');ownSignature=signature;paintVersion=number(match.version);}
      syncOpponent();tick();controls();
    }
    function syncOpponent(){
      if(!match?.game||!q('.onl-opponent-preview'))return;
      q('.onl-opponent-preview').hidden=!opponentOpen;
      q('[data-onl="preview"]').setAttribute('aria-expanded',String(opponentOpen));
      setText('[data-onl="preview"]',opponentOpen?'상대 판 접기':'상대 판 보기');
      if(!opponentOpen){fitScoreText();return;}
      const other=match.game.opponent,signature=JSON.stringify([other.board,other.hazards]);
      const mini=q('.onl-mini-board');
      if(signature!==opponentSignature){
        let serial=0;const specialNames={row:'가로줄 제거',col:'세로줄 제거',bomb:'폭탄',rainbow:'같은 색 제거'};
        mini.innerHTML=(other.board||[]).flatMap((row,r)=>row.map((tile,c)=>{
          const hazard=(other.hazards||[]).find(x=>x.r===r&&x.c===c);
          const special=specialNames[tile?.special]?tile.special:'',id='onl-mini-'+number(match.version)+'-'+(++serial);
          const label=(r+1)+'행 '+(c+1)+'열'+(special?', '+specialNames[special]:'')+(hazard?', '+(hazard.kind==='frost'?'서리':'덩굴')+' 잠금':'');
          const art=tile?'<span class="onl-mini-art">'+root.LumiArt.sprite(tile.type,id,'idle')+'</span>':'';
          const specialArt=special?'<span class="onl-mini-special">'+root.LumiArt.special(special,id+'-special')+'</span>':'';
          const hazardArt=hazard?'<span class="onl-mini-hazard" aria-hidden="true">'+icon(hazard.kind==='frost'?'frost':'leaf')+'</span>':'';
          return '<span class="'+(hazard?'has-hazard':'')+'" data-r="'+r+'" data-c="'+c+'" data-special="'+special+'"'+(hazard?' data-kind="'+esc(hazard.kind)+'"':'')+' title="'+esc(label)+'">'+art+specialArt+hazardArt+'</span>';
        })).join('');opponentSignature=signature;
      }
      const specialNames={row:'가로줄 제거',col:'세로줄 제거',bomb:'폭탄',rainbow:'같은 색 제거'},markedLabels=[];
      for(const [r,row] of (other.board||[]).entries())for(const [c,tile] of row.entries()){
        const hazard=(other.hazards||[]).find(point=>point.r===r&&point.c===c),marks=[];
        if(specialNames[tile?.special])marks.push(specialNames[tile.special]);
        if(hazard)marks.push(hazard.kind==='frost'?'서리 잠금':'덩굴 잠금');
        if(marks.length)markedLabels.push((r+1)+'행 '+(c+1)+'열 '+marks.join(', '));
      }
      const specialCount=(other.board||[]).flat().filter(tile=>tile?.special).length;
      mini.setAttribute('aria-label',match.opponent.nickname+' 현재 보드, 특수 블록 '+specialCount+'개, 잠긴 칸 '+(other.hazards||[]).length+'개'+(markedLabels.length?'. '+markedLabels.join('; '):''));
      setText('.onl-preview-caption',number(other.turnsUsed)+'턴 완료 · 잠긴 칸 '+(other.hazards||[]).length+'개');
      fitScoreText();
    }
    function renderResult(){
      const result=match.result||match.game?.result||{},outcome=result.outcome||'draw';
      setText('.onl-mode',match.mode==='friend'?'친선 대결 결과':'랜덤 대결 결과');
      setText('.onl-title','대결 종료');
      ensure('result:'+match.id,'<section class="onl-result" data-outcome="'+esc(outcome)+'"><span class="onl-result-medal">'+icon('trophy')+'</span><h2>'+({win:'승리!',loss:'패배',draw:'무승부'}[outcome]||'대결 종료')+'</h2><p class="onl-result-reason"></p><div class="onl-result-scores"><div><small>'+esc(match.self.nickname)+' · 나</small><strong>'+fmt(result.selfScore??match.game?.self?.score)+'</strong></div><span>VS</span><div><small>'+esc(match.opponent?.nickname||'상대')+'</small><strong>'+fmt(result.opponentScore??match.game?.opponent?.score)+'</strong></div></div><p class="onl-result-record">'+(match.testCpu?'컴퓨터 테스트 · 순위에 반영되지 않아요.':match.mode==='friend'?'친선 전적에 기록됐어요. 랜덤 대결 순위에는 반영되지 않아요.':'랜덤 대결 순위에 반영됐어요.')+'</p><button type="button" class="onl-primary" data-onl="'+(match.mode==='friend'?'new-friend':'new-random')+'">'+(match.testCpu?'다시 대결':match.mode==='friend'?'새 친구 대결 만들기':'다른 상대와 대결')+'</button><button type="button" class="onl-secondary" data-onl="rank">대결 순위 · 전적 보기</button><button type="button" class="onl-quiet" data-onl="home">홈으로</button></section>');
      const reason=result.reason==='time'?'시간 종료':result.reason==='forfeit'?(outcome==='win'?'상대가 기권했어요.':'기권으로 대결을 마쳤어요.'):'양쪽 모두 15턴을 썼어요.';
      setText('.onl-result-reason',reason);if(match.testCpu)q('.onl-result [data-onl="rank"]').hidden=true;controls();
      if(resultCueId===match.id){
        resultCueId=null;
        audio?.play?.(outcome==='win'?'win':outcome==='loss'?'lose':'collect');
        feedback?.(outcome==='win'?'win':'light');
      }
    }
    function renderClosed(){
      setText('.onl-mode',match.mode==='friend'?'친구와 대결':'랜덤 대결');setText('.onl-title','대결 대기 종료');
      ensure('closed:'+match.id,'<section class="onl-lobby"><h2>'+(match.status==='expired'?'대기 시간이 끝났어요':match.cancellationReason?'대결 버전이 바뀌어 취소됐어요':'대결이 취소됐어요')+'</h2><p>이 대결은 전적과 순위에 반영되지 않아요.</p><button type="button" class="onl-primary" data-onl="'+(match.mode==='friend'?'new-friend':'new-random')+'">다시 대결 준비</button><button type="button" class="onl-secondary" data-onl="home">홈으로</button></section>');controls();
    }
    function render(skipBoard=false){
      if(!opened)return;
      if(!match)return renderLobby();
      if((match.status==='active'||animating&&match.status==='finished')&&match.game)renderGame(skipBoard);
      else if(match.status==='finished'){dismissLeave();renderResult();}
      else if(terminal(match.status)){dismissLeave();renderClosed();}
      else renderWaiting();
      container.dataset.matchId=match.id;container.dataset.matchStatus=match.status;container.dataset.mode=match.mode;
    }
    function controls(){
      if(!opened)return;
      const locked=sending||Boolean(pending)||animating;
      container.dataset.sending=String(sending);
      for(const b of container.querySelectorAll('[data-onl="invite"],[data-onl="queue"],[data-onl="ready"],[data-onl="new-friend"],[data-onl="new-random"],.onl-join-form button'))b.disabled=locked;
      if(q('[data-onl="ready"]'))q('[data-onl="ready"]').disabled=locked||!match?.opponent||Boolean(match?.self?.ready);
      if(q('#onl-invite-input'))q('#onl-invite-input').disabled=locked;
      const available=canInput(),self=match?.game?.self,other=match?.game?.opponent;
      board?.setDisabled(!available);board?.setBlastMode(Boolean(selectedItem),selectedItem);
      for(const b of container.querySelectorAll('.onl-tool')){
        const id=b.dataset.tool; b.disabled=!available||!number(self?.supplies?.[id])||(id==='shield'&&Boolean(self?.shield))||(['vine','frost'].includes(id)&&number(other?.turnsLeft)<=1);
        b.classList.toggle('is-selected',id===selectedItem);b.setAttribute('aria-pressed',String(id===selectedItem));
      }
      const pass=q('[data-onl="pass"]');if(pass){pass.hidden=!self?.canPass;pass.disabled=!available;}
      const pendingAttacks=[...(self?.pending||[])].sort((a,b)=>number(a.turnsUntil)-number(b.turnsUntil)).map(p=>(p.turnsUntil?(number(p.turnsUntil)+1)+'번째 행동에':'다음 행동에')+' '+(items[p.kind]||'방해')+' 2칸');
      const incoming=q('.onl-incoming');
      if(incoming){incoming.hidden=!pendingAttacks.length;setText(incoming,pendingAttacks.length?'방해 예고 · '+pendingAttacks[0]+(pendingAttacks.length>1?' · 외 '+(pendingAttacks.length-1)+'건':''):'');incoming.title=pendingAttacks.join(' / ');incoming.setAttribute('aria-label',pendingAttacks.join(' / '));}
      const actionNote=animating&&match?.status==='finished'?'마지막 점수를 확인하고 있어요.':selectedItem?items[selectedItem]+' · 사용할 칸을 눌러 주세요.':self&&!self.canAct?'내 턴을 모두 썼어요. 상대를 기다려 주세요.':'';
      setText('.onl-action-note',actionNote);
      const activity=q('.onl-activity-copy');if(activity)activity.dataset.notice=String(Boolean(actionNote));
      const retry=q('.onl-retry-row');if(retry)retry.hidden=!connection&&!pending&&!initialFailed;
      const retryButton=q('[data-onl="retry"]');if(retryButton)retryButton.disabled=sending;
      const leave=q('[data-onl="leave"]');if(leave)leave.disabled=sending;
      const stay=q('[data-onl="stay"]');if(stay)stay.disabled=sending;
      if(confirm)syncLeaveCopy();
      q('[data-onl="rank"]').disabled=Boolean(isActive()||match?.status==='waiting'||sending||pending);
    }
    function tick(){
      if(!live()||!match||terminal(match.status)){clearTimeout(timer);timer=0;return;}
      if(match?.status==='active'){
        const start=at(match.startsAt),end=at(match.endsAt),time=now(),left=Math.max(0,Math.min(120,Math.ceil((end-time)/1000)));
        setText('.onl-clock-value',Math.floor(left/60)+':'+String(left%60).padStart(2,'0'));
        const track=q('.onl-clock-track');if(track){track.setAttribute('aria-valuenow',String(Math.min(120,left)));track.setAttribute('aria-valuetext',left+'초 남음');track.querySelector('span').style.width=(Math.min(120,left)/120*100)+'%';}
        q('.onl-clock')?.classList.toggle('is-urgent',left<=20);
        const overlay=q('.onl-countdown');if(overlay){overlay.hidden=time>=start;setText(overlay.querySelector('strong'),Math.max(1,Math.ceil((start-time)/1000)));}
        if(left===0&&!deadlineRefresh){deadlineRefresh=true;schedulePoll(0);}
      }
      if(match&&['waiting','matched'].includes(match.status)){
        const left=Math.max(0,Math.ceil((at(match.expiresAt)-now())/1000));
        setText('.onl-wait-time',Number.isFinite(left)?'대기 남은 시간 '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'');
      }
      controls();clearTimeout(timer);timer=setTimeout(tick,250);
    }
    async function transport(route,options){
      if(flight)await flight.catch(()=>{});
      const transportRequest=testSession?cpuTest.request:request;
      const p=Promise.resolve().then(()=>transportRequest(route,options||{}));flight=p;
      try{return await p;}finally{if(flight===p)flight=null;}
    }
    function schedulePoll(delay){
      clearTimeout(pollTimer);
      if(!live()||!match||terminal(match.status))return;
      const interval=delay??(match.status==='active'?1000:2500);
      pollTimer=setTimeout(()=>refresh(),interval);
    }
    async function accept(value,{events=[],animate=false}={}){
      const currentGen=generation;
      const next=Object.prototype.hasOwnProperty.call(value||{},'match')?value.match:value;
      if(!next||!next.id){match=null;needsSync=false;recoveredConnection();render();return;}
      if(match?.id===next.id&&number(next.version)<number(match.version)){schedulePoll();return;}
      if(Number.isFinite(at(value.serverTime)))clockAnchor={server:at(value.serverTime),local:root.performance.now()};
      needsSync=false;
      const previous=match,previousVersion=previous?.id===next.id?number(previous.version):-1;
      const animationBoard=board;
      const sameActiveMatch=previous?.id===next.id&&previous.status==='active';
      match=next;recoveredConnection();
      if(sameActiveMatch&&match.status==='finished')resultCueId=match.id;
      if(match.status!=='active')deadlineRefresh=false;
      if(animate&&events.length&&sameActiveMatch&&['active','finished'].includes(match.status)&&animationBoard&&number(match.version)>previousVersion){
        const currentAnimation=()=>live()&&generation===currentGen&&board===animationBoard&&match?.id===next.id;
        animating=true;render(true);
        try{
          for(const event of events){
            if(!currentAnimation())return;
            if(event.kind==='clear')await animationBoard.clear(event);
            else if(event.board)await animationBoard.render(event,['swap','invalid','fall','shuffle'].includes(event.kind)?event.kind:'static');
          }
        }finally{
          // A closed or replaced match must not unlock or repaint the new one.
          if(generation===currentGen){
            animating=false;
            if(currentAnimation()){
              if(match.status==='finished')render();
              else{
                await animationBoard.render(match.game.self,'static');
                if(currentAnimation()){
                  ownSignature=JSON.stringify([match.game.self.board,match.game.self.duelHazards,match.game.self.terrain]);
                  paintVersion=number(match.version);controls();
                }
              }
            }
          }
        }
      }else render();
      if(live()&&generation===currentGen){tick();schedulePoll();}
    }
    async function refresh(){
      if(!live()||sending||animating||flight){schedulePoll();return;}
      const gen=generation;
      try{
        const response=await transport(match?.id?'/duels/'+encodeURIComponent(match.id):'/duels/current');
        if(!live()||generation!==gen)return;
        await accept(response);
      }catch(error){
        if(!live()||generation!==gen)return;
        needsSync=true;pollFailures++;connectionText(inPlay()?'연결을 다시 확인하고 있어요. 대결 시간은 계속 흐릅니다.':'연결을 다시 확인하고 있어요. 초대와 대기 상태는 유지됩니다.');
        pollMessage=errorText(error);say(pollMessage);controls();schedulePoll(Math.min(6000,1500+pollFailures*500));
      }
    }
    async function sendPending(){
      if(!pending||sending||!live())return;
      const op=pending,gen=generation;sending=true;clearTimeout(pollTimer);controls();
      try{
        const value=await transport(op.route,{method:'POST',data:op.body});
        if(!live()||generation!==gen)return;
        pending=null;connectionText('');say('');
        await accept(value,{events:value.actionResult?.events||[],animate:op.action&&!value.duplicate});
        if(live()&&generation===gen&&op.after)await op.after(value);
      }catch(error){
        if(!live()||generation!==gen)return;
        const status=Number(error?.status||0);
        // A rejected leave must not trap the account-recovery screen behind
        // another authenticated request. Only this explicit exit may leave
        // locally; the server still owns the match, clock and eventual result.
        if(status===401&&op.exitOnAuthFailure){pending=null;exitForAccountRecovery();return;}
        if(status>=400&&status<500&&status!==408&&status!==429){pending=null;say(errorText(error));if(op.action){needsSync=true;}if(error?.code==='DUEL_IN_PROGRESS'){match=null;needsSync=true;}}
        else{connectionText('요청 결과를 확인하지 못했어요. 같은 요청으로 다시 연결해 주세요.');say(errorText(error));}
        if(confirm)setText('.onl-confirm-error',errorText(error));
      }finally{
        if(generation===gen){sending=false;if(live()){controls();if(needsSync){if(match)schedulePoll(0);else refresh();}else schedulePoll();}}
      }
    }
    async function mutate(route,body,options={}){
      if(sending||pending||!live())return;
      pending={route,body:{...body,requestId:requestId()},...options};await sendPending();
    }
    function cancelTool(){selectedItem=null;board?.select(null);board?.setBlastMode(false);controls();}
    function choose(position){
      if(!canInput())return;
      if(selectedItem){submitAction({kind:'item',id:selectedItem,target:position});return;}
      if((match.game.self.hazards||[]).some(h=>same(h,position))){board.select(null);say('잠긴 칸이에요. 해제 도구나 망치로 풀어 주세요.');return;}
      if(same(board.selected,position)){board.select(null);return;}
      if(board.selected&&Math.abs(board.selected.r-position.r)+Math.abs(board.selected.c-position.c)===1){swap(board.selected,position);return;}
      board.select(position);audio?.play?.('select');
    }
    function swap(from,to){if(canInput())submitAction({kind:'play',from:{r:from.r,c:from.c},to:{r:to.r,c:to.c}});}
    async function submitAction(action){
      if(!canInput())return;
      const id=match.id,expectedTurn=15-number(match.game.self.turnsLeft);
      cancelTool();say('');await mutate('/duels/'+encodeURIComponent(id)+'/action',{expectedTurn,action},{action:true});
    }
    function useTool(id){
      if(!canInput()||!number(match.game.self.supplies?.[id]))return;
      if(['vine','frost','shield'].includes(id)){submitAction({kind:'attack',id});return;}
      selectedItem=selectedItem===id?null:id;board.select(null);say('');controls();
    }
    function dismissLeave(){
      if(!confirm)return;
      confirm=null;const dialog=q('.onl-confirm');if(dialog?.open)dialog.close();
      confirmFocus?.focus?.({preventScroll:true});confirmFocus=null;controls();
    }
    function exitForAccountRecovery(){
      const message=inPlay()&&!beforeStart()
        ?'기권 여부를 확인할 수 없어요. 대결 시간은 계속 흘러요.'
        :'대결 취소 여부를 확인할 수 없어요.';
      exitDestination='home';exit();
      root.LumiEntry?.alert(message+' 순위 화면에서 계정 연결을 확인해 주세요.',{
        title:'계정 연결을 확인해 주세요',focus:()=>document.querySelector('[data-v2-nav="ranking"]')
      });
    }
    async function leave(){
      if(!match||terminal(match.status)){exit();return;}
      const id=match.id;
      await mutate('/duels/'+encodeURIComponent(id)+'/leave',{}, {after:()=>exit(),exitOnAuthFailure:true});
    }
    function syncLeaveCopy(){
      const forfeits=inPlay()&&!beforeStart();
      setText('.onl-confirm-copy',match?.testCpu?'테스트 대결을 종료해요. 순위와 전적에는 반영되지 않아요.':forfeits?'지금 나가면 기권패로 기록돼요. 앱을 잠시 벗어나도 대결 시간은 계속 흘러요.':'아직 시작하지 않은 대결을 취소하고 이전 화면으로 돌아가요. 전적과 순위에는 반영되지 않아요.');
      setText('[data-onl="leave"]',forfeits?'기권하고 나가기':'대결 취소하기');
    }
    function requestLeave(destination='parent'){
      if(!opened)return;
      exitDestination=destination;
      if(sending){say('요청 결과를 확인한 뒤 나갈 수 있어요.');return;}
      if(pending){say('이전 요청을 확인한 뒤 대기를 취소해요.');const gen=generation;sendPending().then(()=>{if(generation===gen&&opened&&!pending&&!sending)requestLeave(destination);});return;}
      if(!match||terminal(match.status)){exit();return;}
      if(match.status==='waiting'){leave();return;}
      confirm=true;confirmFocus=document.activeElement;
      syncLeaveCopy();setText('.onl-confirm-error','');
      const dialog=q('.onl-confirm');if(!dialog.open)dialog.showModal();q('[data-onl="stay"]').focus();controls();
    }
    function exit(){const destination=exitDestination;close();onExit?.(destination);}
    async function showRanking(){
      if(isActive()||match?.status==='waiting'){say('대결이 끝나면 순위를 볼 수 있어요.');return;}
      clearTimers();testSession=false;mode='ranking';rankLoading=true;
      setText('.onl-mode','랜덤 대결');setText('.onl-title','대결 순위 · 전적');
      ensure('ranking','<section class="onl-rankings"><div class="onl-periods" role="group" aria-label="대결 순위 기간"><button type="button" data-onl="period" data-period="week">주간</button><button type="button" data-onl="period" data-period="month">월간</button><button type="button" data-onl="period" data-period="all">전체</button></div><div class="onl-rank-list" aria-live="polite"></div><div class="onl-own-rank"></div><section class="onl-records"><h2>내 대결 전적</h2><div class="onl-record-values"></div></section><details class="onl-ranking-info"><summary>순위 집계 안내</summary><p class="onl-rank-note">랜덤 대결의 승리 수 → 무승부 수 → 패배가 적은 순으로 정하고, 같은 전적은 공동 순위예요. 친구 대결은 친선 전적으로 따로 기록해요.</p><p class="onl-rank-note">주간은 한국 시간 월요일 오전 9시, 월간은 매월 1일 오전 9시에 시작해요. 대결을 시작한 기간에 기록돼요.</p></details><button type="button" class="onl-secondary" data-onl="main-ranking">퍼즐 순위</button><button type="button" class="onl-primary" data-onl="new-random">랜덤 대결 시작</button></section>');
      const gen=generation,requestNumber=++rankRequest,selectedPeriod=period;
      for(const b of container.querySelectorAll('[data-onl="period"]')){b.setAttribute('aria-pressed',String(b.dataset.period===period));b.disabled=true;}
      setText('.onl-rank-list','순위를 불러오고 있어요.');
      let boardLoaded=false;
      try{
        const response=await transport('/duels/leaderboard?period='+encodeURIComponent(selectedPeriod));
        if(!live()||generation!==gen||rankRequest!==requestNumber||mode!=='ranking')return;
        ranking=response;
        const entries=Array.isArray(response.entries)?response.entries:[];
        q('.onl-rank-list').innerHTML=entries.length?'<ol>'+entries.map(entry=>'<li class="'+(entry.isYou?'is-you':'')+'"><b>'+number(entry.rank)+'</b><span><strong>'+esc(entry.nickname)+(entry.isYou?' <small>나</small>':'')+'</strong><small>'+number(entry.wins)+'승 · '+number(entry.draws)+'무 · '+number(entry.losses)+'패</small></span><em>'+number(entry.wins)+'승</em></li>').join('')+'</ol>':'<p class="onl-empty">아직 이 기간의 대결 기록이 없어요.</p>';
        boardLoaded=true;
        const own=response.own;
        q('.onl-own-rank').innerHTML=own&&!entries.some(e=>e.isYou)?'<span>내 순위 <strong>'+number(own.rank)+'위</strong></span><b>'+number(own.wins)+'승</b>':'';
        const record=await transport('/duels/me');
        if(!live()||generation!==gen||rankRequest!==requestNumber||mode!=='ranking')return;
        stats=record;
        q('.onl-record-values').innerHTML=['friend','random'].map(kind=>{const r=record[kind]||{};return'<div><strong>'+(kind==='friend'?'친구와 대결':'랜덤 대결')+'</strong><span>'+number(r.wins)+'승 · '+number(r.draws)+'무 · '+number(r.losses)+'패</span></div>';}).join('');
        connectionText('');say('');
      }catch(error){if(live()&&generation===gen&&rankRequest===requestNumber&&mode==='ranking'){
        const target=q(boardLoaded?'.onl-record-values':'.onl-rank-list');
        target.innerHTML='<div class="onl-rank-error" role="status"><strong>'+(boardLoaded?'전적을 불러오지 못했어요':'순위를 불러오지 못했어요')+'</strong><p>'+esc(errorText(error).replace('진행 중인 대결은 그대로 이어집니다.','대결 기록은 그대로 보관돼요.'))+'</p><button type="button" class="onl-secondary" data-onl="rank-retry">다시 불러오기</button></div>';
        if(!boardLoaded)q('.onl-own-rank').replaceChildren();
        connectionText('');say('');
      }}
      finally{if(live()&&generation===gen&&rankRequest===requestNumber&&mode==='ranking'){rankLoading=false;for(const b of container.querySelectorAll('[data-onl="period"]'))b.disabled=false;controls();}}
    }
    async function copyCode(){
      const input=q('#onl-share-code'),code=input?.value;if(!code)return;
      try{await navigator.clipboard.writeText(code);setText('[data-onl="copy"]','복사됨');say('초대 코드를 복사했어요. 친구에게 보내 주세요.');}
      catch{input.focus();input.select();say('코드를 선택했어요. 복사해서 친구에게 보내 주세요.');}
    }
    async function retry(){
      if(sending)return;
      if(pending)return sendPending();
      if(initialFailed)return open(mode);
      if(mode==='ranking')return showRanking();
      return refresh();
    }
    function startNew(nextMode){
      if(sending||pending)return;
      match=null;selectedItem=null;mode=nextMode;testSession=Boolean(cpuTest&&nextMode==='random');connectionText('');say('');deadlineRefresh=false;
      renderLobby();if(nextMode==='random')mutate('/duels/queue',{buddyType:0});
    }
    async function open(nextMode='friend'){
      exitDestination='parent';
      if(disposed)return;
      close();opened=true;active=true;initialEntry=true;mode=['friend','random','ranking','resume'].includes(nextMode)?nextMode:'friend';testSession=Boolean(cpuTest&&mode==='random');const gen=++generation;
      scaffold();say('');connectionText('');setText('.onl-title','대결을 불러오는 중');
      ensure('loading','<section class="onl-loading" role="status"><span></span><p>진행 중인 대결을 확인하고 있어요.</p></section>');
      if(!identity?.()&&!(testSession&&cpuTest.nickname())){initialEntry=false;initialFailed=true;connectionText('닉네임을 등록한 뒤 대결할 수 있어요.');ensure('account','<section class="onl-lobby"><h2>닉네임을 등록해 주세요</h2><p>홈 위쪽의 닉네임을 누르면 등록할 수 있어요.</p><button type="button" class="onl-primary" data-onl="home">홈으로</button></section>');controls();return;}
      try{
        let response=await transport('/duels/current');
        if(!live()||generation!==gen)return;
        if(response.match&&terminal(response.match.status)&&mode!=='resume')response={...response,match:null};
        await accept(response);
        initialEntry=false;
        if(!match){
          if(mode==='ranking')await showRanking();
          else if(mode==='random')await mutate('/duels/queue',{buddyType:0});
          else renderLobby();
        }else say(terminal(match.status)?'지난 대결 결과를 불러왔어요.':'진행 중이던 대결을 이어가요.');
        q('.onl-title')?.focus({preventScroll:true});
      }catch(error){if(live()&&generation===gen){initialEntry=false;initialFailed=true;connectionText('대결 정보를 불러오지 못했어요.');say(errorText(error));ensure('initial-error','<section class="onl-lobby"><h2>연결을 다시 확인해 주세요</h2><p>현재 대결을 확인한 뒤 참여할 수 있어요.</p><button type="button" class="onl-primary" data-onl="retry">다시 불러오기</button><button type="button" class="onl-secondary" data-onl="home">홈으로</button></section>');controls();}}
    }
    function close(){
      opened=false;testSession=false;generation++;clearTimers();cancelAnimationFrame(inviteFitFrame);inviteFitFrame=0;dismissLeave();disposeBoard();
      match=null;pending=null;sending=false;animating=false;selectedItem=null;viewKey='';clockAnchor=null;deadlineRefresh=false;needsSync=false;initialEntry=false;resultCueId=null;pollMessage='';
    }
    function setActive(value){
      active=Boolean(value);
      if(!active){needsSync=true;clearTimers();board?.setDisabled(true);}
      else if(opened){tick();if(pending)sendPending();else if(initialEntry)open(mode);else if(mode==='ranking')showRanking();else refresh();}
    }
    const click=event=>{
      const b=event.target.closest?.('[data-onl]');if(!b||!container.contains(b)||b.disabled)return;
      const action=b.dataset.onl;
      if(['back','cancel'].includes(action))requestLeave();
      else if(action==='home')requestLeave('home');
      else if(action==='stay')dismissLeave();
      else if(action==='leave')leave();
      else if(action==='invite')mutate('/duels/friends',{buddyType:0});
      else if(action==='queue')mutate('/duels/queue',{buddyType:0});
      else if(action==='copy')copyCode();
      else if(action==='ready'&&match)mutate('/duels/'+encodeURIComponent(match.id)+'/ready',{});
      else if(action==='preview'){opponentOpen=!opponentOpen;syncOpponent();if(!opponentOpen||root.matchMedia?.('(min-width:560px) and (max-height:500px) and (orientation:landscape)')?.matches)container.scrollTop=0;}
      else if(action==='tool')useTool(b.dataset.tool);
      else if(action==='pass')submitAction({kind:'pass'});
      else if(action==='retry')retry();
      else if(action==='rank-retry'&&!rankLoading)showRanking();
      else if(action==='rank')showRanking();
      else if(action==='period'&&!rankLoading){period=b.dataset.period;showRanking();}
      else if(action==='main-ranking'){close();onMainRanking?.();}
      else if(action==='new-friend'||action==='friend-lobby')startNew('friend');
      else if(action==='new-random')startNew('random');
    };
    const submit=event=>{
      if(!event.target.matches('.onl-join-form'))return;event.preventDefault();if(composing||sending||pending)return;
      const code=inviteDraft.trim().replace(/\s+/g,'').toUpperCase();
      if(!/^[A-F0-9]{12}$/.test(code)){say('친구에게 받은 12자리 초대 코드를 입력해 주세요.');q('#onl-invite-input')?.focus();return;}
      mutate('/duels/join',{code,buddyType:0});
    };
    const input=event=>{if(event.target.matches('#onl-invite-input'))inviteDraft=event.target.value;};
    const focusIn=event=>{if(event.target.matches('#onl-invite-input'))fitInviteInput();};
    const compositionStart=event=>{if(event.target.matches('#onl-invite-input'))composing=true;};
    const compositionEnd=event=>{if(event.target.matches('#onl-invite-input')){composing=false;inviteDraft=event.target.value;}};
    const keydown=event=>{if(event.target.matches('#onl-invite-input')&&event.key==='Enter'&&(event.isComposing||composing||event.keyCode===229))event.preventDefault();};
    const online=()=>{if(live())retry();};
    const offline=()=>{if(live()&&!testSession){connectionText(inPlay()?'오프라인이에요. 대결 시간은 계속 흐릅니다.':'오프라인이에요. 연결되면 대결 상태를 다시 확인해요.');controls();}};
    container.addEventListener('click',click);container.addEventListener('submit',submit);container.addEventListener('input',input);container.addEventListener('compositionstart',compositionStart);container.addEventListener('compositionend',compositionEnd);container.addEventListener('keydown',keydown);
    root.addEventListener('online',online);root.addEventListener('offline',offline);
    container.addEventListener('focusin',focusIn);root.addEventListener('resize',fitInviteInput,{passive:true});root.visualViewport?.addEventListener?.('resize',fitInviteInput,{passive:true});root.visualViewport?.addEventListener?.('scroll',fitInviteInput,{passive:true});
    return Object.freeze({
      open,close,requestLeave,setActive,
      get isOpen(){return opened;},
      get isActive(){return isActive();},
      destroy(){if(disposed)return;close();disposed=true;container.removeEventListener('click',click);container.removeEventListener('submit',submit);container.removeEventListener('input',input);container.removeEventListener('compositionstart',compositionStart);container.removeEventListener('compositionend',compositionEnd);container.removeEventListener('keydown',keydown);container.removeEventListener('focusin',focusIn);root.removeEventListener('resize',fitInviteInput);root.visualViewport?.removeEventListener?.('resize',fitInviteInput);root.visualViewport?.removeEventListener?.('scroll',fitInviteInput);root.removeEventListener('online',online);root.removeEventListener('offline',offline);}
    });
  }
  root.LumiOnlineDuelUI=Object.freeze({create});
})(typeof window!=='undefined'?window:globalThis);
