/* 베지팡 — 단계 도전, 실제 유저 대결과 순위. */
(async () => {
  'use strict';
  const $ = id => document.getElementById(id);
  // A required asset failure already owns the startup retry screen. Do not
  // construct partial game models, register accounts or autosave behind it.
  if(window.LumiEntryBootstrap?.failure)return;
  const duelsEnabled=window.LumiConfig?.duelsEnabled===true;
  document.body.dataset.duelsEnabled=String(duelsEnabled);
  const duelNav=$('v2-nav').querySelector('[data-v2-nav="duels"]');
  duelNav.hidden=!duelsEnabled;
  if(!duelsEnabled){
    const nav=$('v2-nav'),home=nav.querySelector('[data-v2-nav="home"]');
    home.insertAdjacentHTML('afterbegin',"<svg viewBox=\"0 0 80 72\" aria-hidden=\"true\" class=\"vp-badge\" stroke-linejoin=\"round\"><defs><linearGradient id=\"vp-game\" x1=\"0\" x2=\"0\" y1=\"0\" y2=\"1\"><stop stop-color=\"#c2eaff\"/><stop offset=\"1\" stop-color=\"#648de9\"/></linearGradient></defs><rect x=\"7\" y=\"8\" width=\"66\" height=\"59\" rx=\"19\" fill=\"#526eba\" stroke=\"#425baa\" stroke-width=\"2.5\"/><rect x=\"7\" y=\"5\" width=\"66\" height=\"57\" rx=\"19\" fill=\"url(#vp-game)\" stroke=\"#526cbb\" stroke-width=\"2.5\"/><path d=\"M17 21Q17 13 26 13H53\" stroke=\"#f5fcff\" stroke-width=\"4\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M30 20Q27 19 27 23V47Q27 51 31 49L55 36Q58 34 55 32Z\" fill=\"#fffbeb\" stroke=\"#5274bd\" stroke-width=\"2.3\"/><path d=\"M31 25V42\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg>");
    const stages=document.createElement('button');
    stages.type='button';stages.dataset.v2Nav='map';stages.setAttribute('aria-haspopup','dialog');stages.setAttribute('aria-controls','modal');
    stages.innerHTML=LumiHome.mapBadge()+'<svg class="icon" aria-hidden="true"><use href="#i-map"/></svg><span>단계</span>';
    duelNav.after(stages);
  }
  window.LumiEntry?.stage('records');
  let sessionInterrupted=false, interruptSession=()=>{};
  function blockSession(reason='blocked') {
    sessionInterrupted=true;interruptSession();
    window.LumiEntry?.handoff();
    const notice=$('session-notice');
    $('session-title').textContent=reason==='recovery'?'기록 복구를 마치지 못했어요':reason==='blocked'?'다른 창에서 플레이 중이에요':'새로운 게임 기록을 불러올게요';
    $('session-description').textContent=reason==='recovery'
      ?'저장 기록의 복구를 마칠 때까지 게임을 멈췄어요. 저장 공간과 기기 저장 권한을 확인한 뒤 다시 불러와 주세요.'
      :reason==='blocked'
      ?'다른 게임 창을 닫고 다시 불러와 주세요.'
      :'진행 기록이 바뀌었어요. 다시 불러오면 이어서 할 수 있어요.';
    document.querySelector('.app-shell').inert=true;
    $('modal-backdrop').inert=true;
    notice.hidden=false;document.body.style.overflow='hidden';
    $('session-reload').focus({preventScroll:true});
  }
  $('session-reload').addEventListener('click',()=>location.reload());
  $('session-notice').addEventListener('keydown',event=>{
    if(event.key==='Tab'){event.preventDefault();$('session-reload').focus();}
  });
  const sessionGuard=LumiSession.createGuard({onChange:state=>{
    if(state.status==='lost')blockSession(state.reason||'lost');
  }});
  LumiSession.current=sessionGuard;
  if(!await sessionGuard.acquire()){blockSession('blocked');return;}
  if(window.LumiEntryBootstrap?.failure){sessionGuard.release();return;}
  window.addEventListener('lumi:storage-conflict',event=>blockSession(['RESTORE_RECOVERY_REQUIRED','RESTORE_PENDING'].includes(event.detail?.code)?'recovery':'conflict'));
  window.addEventListener('pageshow',event=>{if(event.persisted)blockSession('resume');});
  // Complete or roll back an interrupted three-key restore before any reader
  // constructs a profile or an authenticated ranking client.
  let deviceWarning=false;
  window.addEventListener('lumi:device-write-error',()=>{
    if(deviceWarning)return;
    deviceWarning=true;
    const warn=()=>{if(!sessionInterrupted)toast('기기 백업을 쓰지 못했어요. 저장 공간을 확인해 주세요.',4000);};
    if(window.LumiEntry?.isPreparing())setTimeout(warn,1500);else warn();
  });
  try{
    LumiAccountBackup.recover();
    if(window.LumiDeviceProgress)await window.LumiDeviceProgress.prepare();
    if(window.LumiEntryBootstrap?.failure||sessionInterrupted){sessionGuard.release();return;}
  }
  catch(error){sessionGuard.release();window.LumiEntry?.fail(error.message||'기록 복구를 마치지 못했어요. 저장 공간과 기기 저장 권한을 확인한 뒤 다시 불러와 주세요.');return;}
  const icon = id => '<svg class="icon" aria-hidden="true"><use href="#i-' + id + '"/></svg>';
  const fmt = n => Math.round(n).toLocaleString('ko-KR');
  const esc = text => String(text).replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const wait = ms => new Promise(resolve => setTimeout(resolve, motion.matches ? Math.min(ms, 20) : ms));
  const same = (a,b) => Boolean(a && b && a.r === b.r && a.c === b.c);
  const neighbors = (a,b) => Math.abs(a.r-b.r) + Math.abs(a.c-b.c) === 1;
  const initial = LumiProgress.load();
  const recordRecovery=LumiProgress.getRecoveryState();
  if(recordRecovery.blocked){
    sessionGuard.release();
    window.LumiEntry?.fail(recordRecovery.kind==='unsupported'
      ?'더 새로운 버전에서 저장한 기록이에요. 원본을 보호하고 있으니 앱을 업데이트한 뒤 다시 불러와 주세요.'
      :'기록을 안전하게 읽고 보관하지 못했어요. 원본은 변경하지 않았어요. 저장 공간과 기기 저장 권한을 확인한 뒤 다시 불러와 주세요.');
    return;
  }
  if(window.LumiDeviceProgress && !recordRecovery.kind){
    const raw=localStorage.getItem(LumiProgress.KEY);
    if(raw)window.LumiDeviceProgress.queue(raw);
  }
  const profile = initial.profile;
  const settings = initial.settings;
  const TOTAL = LumiCompetitionLevels.MAX_LEVEL;
  const competition=profile.competition;
  let legacySession=initial.session,profileBusy=false;
  const ranking = new LumiRanking({baseUrl:LumiConfig.rankingApiBase,timeoutMs:LumiConfig.rankingTimeout});
  const rankingRecovery=ranking.getStorageRecoveryState();
  if(rankingRecovery.blocked){
    sessionGuard.release();window.LumiEntry?.fail(rankingRecovery.kind==='unsupported'
      ?'더 새로운 버전의 계정 기록이에요. 원본을 보호하고 있으니 앱을 업데이트한 뒤 다시 불러와 주세요.'
      :'계정 기록을 안전하게 읽고 보관하지 못했어요. 저장 공간과 기기 저장 권한을 확인한 뒤 다시 불러와 주세요.');
    return;
  }
  if(rankingRecovery.notice)initial.recoveryNotice=[initial.recoveryNotice,rankingRecovery.notice].filter(Boolean).join('\n\n');
  let rankRun=null, rankSubmission=null, rankStartIssue=null, rankRequest=0, rankFetch=0, rankRetry=null, rankScope="campaign", rankPeriod="week", rankStage=1, rankGameplay="competition-v1";
  let sidebarSignature="", scoreTarget=-1, reactionSequence=0;
  LumiMobile.setHaptics(settings.haptics);
  const fx = new LumiFX({canvas:$('effects'),ambientCanvas:$('ambient'),boardEl:$('board')});
  const audio = new LumiAudio();
  let uid = 0;
  const art = (type, mood = 'idle') => LumiArt.sprite(type, 'ui-' + (++uid), mood);
  const portrait = (type,mood='happy') => LumiHome.portrait(profile,type,mood);
  let screen='play', mode='campaign', dailyDay=null;
  let game, level = 1, busy = false, turnInFlight=false, blastMode = false, shuffles = 2, blasts = 2, maxCombo = 0;
  let storedSession = competition.session, modalType = null, pendingModal = null, returnFocus = null;
  let epoch = 0, hintTimer, toastTimer, buddyTimer, comboAnimation, comboTimer, scoreAnimation;
  let shownScore = 0, goalsSignature = '', storageNotice = false, lastFever = false, resultDetails = {};
  let companionSignature='', companionAnimation=null, reactionUntil=0, reactionPriority=0, coachTimer=null, coachCheckTimer=null, coachKind=null, coachVisibleSince=null, newSpecial=null;
  let weeklyState=null, claimBusy=false, recoveryBusy=false, backupBusy=false, weeklyRecipient=profile.selectedBuddy, lastLowWarning=-1, friendshipAnimation=null;
  let journeyRun=null, journeySignature='';
  let cultivationController=null,onlineController=null,onlineReturnScreen='home',selectedItem=null,cultivationRunId=null,duel=null,duelOpponentFrame=null,duelNotice='';
  const activeSnapshot=()=>mode==='duel'&&duel?{...game.snapshot(),duelHazards:duel.snapshot().playerHazards}:game.snapshot();
  const gameEnded=()=>mode==='duel'?Boolean(duel?.finished):Boolean(game&&(game.won||game.over||resultDetails.timeExpired));
  const playClock=LumiPlayClock.create();
  let playClockContext=null,playClockTimer=null,appReady=false,nativeActive=true,lastClockCheckpoint=0;
  const CLOCK_CHECKPOINT_MS=1000;
  function syncPlayClock() {
    playClock.setRunning(Boolean(appReady && playClockContext && game && screen==='play' && !busy && !modalType &&
      !sessionInterrupted && !storageNotice && !backupBusy && !recoveryBusy && !document.hidden && nativeActive && !gameEnded() &&
      !window.LumiEntry?.isPreparing() && !window.LumiEntry?.isAlertOpen() && sessionGuard.canWrite()));
  }
  function computePlayAction(action) {
    // Engine cascades and CPU decisions are automatic work, not player thinking time.
    playClock.setRunning(false);
    if(!hasTimeToAct())return {valid:false,reason:'time-expired',events:[]};
    try{return action();}finally{syncPlayClock();}
  }
  function stashPlayClock() {
    if(!playClockContext)return;
    const {mode:clockMode,key,limitMs}=playClockContext;
    profile.playTimes ||= {};
    profile.playTimes[clockMode]={key,elapsedMs:Math.min(limitMs,playClock.snapshot().elapsedMs),limitMs};
  }
  function pausePlayClock() {
    playClock.setRunning(false);stashPlayClock();
  }
  function detachPlayClock() {
    pausePlayClock();playClockContext=null;
  }
  function beginPlayClock(key,definition=null,continuing=true) {
    pausePlayClock();
    const slot=isCompetition()?'competition':mode;
    const limitMs=isCompetition()?LumiTimeLimit.stageLimitMs(definition||activeDefinition()):undefined;
    const restored=LumiTimeLimit.restore(continuing?profile.playTimes?.[slot]:null,key,{limitMs});
    playClockContext={mode:slot,key,limitMs:restored.limitMs};
    playClock.reset({elapsedMs:restored.elapsedMs});
    lastClockCheckpoint=restored.elapsedMs;
    renderPlayClock();
  }
  function timeStatus(){return LumiTimeLimit.status(playClock.sample(),{limitMs:playClockContext?.limitMs});}
  function hasTimeToAct(){
    if(storageNotice){pausePlayClock();toast('저장하지 못했어요. 다시 저장을 눌러 주세요.',3500);return false;}
    if(gameEnded())return false;
    if(!playClockContext)return false;
    if(!timeStatus().expired)return true;
    expirePlayTime();return false;
  }
  function expirePlayTime(){
    if(!appReady||!playClockContext||!game||gameEnded()||busy||modalType||screen!=='play'||sessionInterrupted||!sessionGuard.canWrite()||!timeStatus().expired)return false;
    playClock.setRunning(false);selectedItem=null;blastMode=false;pendingModal=null;
    clearHints();dismissSpecialCoach();view.select(null);
    if(mode==='duel'){
      duel.timeout();duelOpponentFrame={...duel.opponentGame.snapshot(),duelHazards:duel.snapshot().opponentHazards};
      resultDetails={duel:duel.snapshot().result,timeExpired:true};
    }else{
      // Keep the engine's board state valid. A timed-out round is settled here,
      // not by inventing moves or mutating its strict win/over invariants.
      resultDetails={timeExpired:true};if(!isCompetition())legacySession=null;if(rankRun)ranking.abandonRun();rankRun=null;
    }
    resultDetails.persisted=rememberSession();
    renderPlayClock();controls();audio.play('lose');
    $('announcer').textContent='시간이 끝났어요. '+(mode==='duel'?'지금 점수로 대결을 마쳤어요.':'다시 도전할 수 있어요.');
    showModal(mode==='duel'?'duel-result':'lose');return true;
  }
  function renderPlayClock() {
    if(!playClockContext)return;
    $('play-clock').hidden=false;
    const status=timeStatus(),value=LumiPlayStatus.formatDuration(status.remainingMs,{countdown:true});
    if($('play-clock-value').textContent!==value)$('play-clock-value').textContent=value;
    $('play-clock').dataset.state=status.state;$('play-clock').dataset.urgency=status.urgency;
    $('play-clock-label').textContent=status.label;
    $('play-clock-value').dataset.elapsedMs=String(status.elapsedMs);
    $('play-clock-value').dataset.remainingMs=String(status.remainingMs);
    $('play-clock-value').dataset.limitMs=String(status.limitMs);
    $('play-time-fill').style.width=status.percent+'%';
    $('play-time-track').setAttribute('aria-valuemax',Math.ceil(status.limitMs/1000));
    $('play-time-track').setAttribute('aria-valuenow',status.seconds);
    $('play-time-track').setAttribute('aria-valuetext',status.ariaText);
  }
  function tickPlayClock() {
    syncPlayClock();renderPlayClock();expirePlayTime();
    // Saving only on a move/lifecycle event rolls back all thinking time after
    // a killed renderer. Checkpoint the same atomic profile once per active
    // second; idle, modal, background and animation time remain excluded.
    const clock=playClock.sample();
    if(clock.running&&clock.elapsedMs-lastClockCheckpoint>=CLOCK_CHECKPOINT_MS)persist();
    if(!sessionInterrupted)playClockTimer=setTimeout(tickPlayClock,250);
  }
  function renderPlayStatus(snapshot) {
    const status=LumiPlayStatus.progress(snapshot,{mode,duel:mode==='duel'?duel?.snapshot():undefined,totalTurns:15});
    $('play-progress-label').textContent=status.label;
    $('play-progress-value').textContent=status.text;
    $('play-progress-detail').textContent=status.detail;
    $('play-progress-fill').style.width=status.percent+'%';
    $('play-progress-track').setAttribute('aria-label',status.label);
    $('play-progress-track').setAttribute('aria-valuenow',status.percent);
    $('play-progress-track').setAttribute('aria-valuetext',status.ariaText);
    renderPlayClock();
  }
  const definitionForState=(state,id)=>LumiCompetitionEngine.isState(state)?LumiCompetitionLevels.forState(state):state.version!==LumiEngineV2.STATE_VERSION?LumiLevels[id-1]:state.rulesRevision===LumiEngineV2.CULTIVATION_REVISION?LumiLevelsFun[id-1]:state.rulesRevision===LumiEngineV2.FUN_REVISION?(LumiLevelsFun.legacy||LumiLevelsFun)[id-1]:LumiLevelsV2[id-1];
  const view = new LumiBoard({
    board:$('board'),tiles:$('tiles'),budLayer:$('bud-layer'),cells:$('board-cells'),wrap:$('board-wrap'),fx,
    onChoose:choose, onSwap:swap, onInteract:unlockAudio,
    onCue:(kind,event)=>{if(kind==='delivery'){
      audio.play('seedReward');LumiMobile.feedback('special');
    }else if(kind==='impact'){
      if(event.specialCombo)audio.play('combo-'+event.specialCombo,event.combo);
      else if(event.activated.length || event.created.length || event.releasedCrates?.length)audio.play('special',event.combo);
      else if(audio.playMatch){
        const counts=Array(6).fill(0);for(const cell of event.cells)counts[cell.tile.type]++;
        audio.playMatch(counts.indexOf(Math.max(...counts)),event.combo,Math.min(1.5,1+event.cells.length/36));
      }else audio.play('match',event.combo);
      const major=Boolean(event.specialCombo),special=Boolean(event.activated.length||event.created.length||event.releasedCrates?.length),cleared=event.bloomedCells.length||(event.terrainHit||[]).some(t=>!t.after),delivered=(event.deliveryHit||[]).some(t=>t.delivered);
      LumiMobile.feedback(major?'combo':special||delivered?'special':event.combo>1?'cascade':'match');
      if(!major&&!special){if(cleared)audio.play('bloom');else if(delivered)audio.play('seedReward');}
      if(major)combo(event.combo,false,event.specialCombo);else if(event.combo>1)combo(event.combo);
      if(mode==='campaign'){
        if(event.combo>=4)buddy('excited',event.combo+'콤보! 우리 정말 잘 맞는다!','combo');
        else if(special)buddy('excited','반짝! 우리 마법이 터졌어!','special');
        else buddy('happy',event.combo>1?event.combo+'콤보!':'좋아! 마음이 한 뼘 가까워졌어.','match');
      }
      collectionTrails(event);hud(event);
    }},
    onEscape:() => { blastMode=false; selectedItem=null; clearHints(); view.select(null); controls(); setHint(); }
  });
  interruptSession=()=>{
    playClock.setRunning(false);clearTimeout(playClockTimer);onlineController?.close();
    epoch++;busy=true;turnInFlight=false;modalType=null;clearHints();dismissSpecialCoach();
    clearTimeout(buddyTimer);clearTimeout(comboTimer);cancelAnimationFrame(scoreAnimation);
    comboAnimation?.cancel();companionAnimation?.cancel();view.setDisabled(true);
    fx.setPaused(true);audio.suspend(true);LumiMobile.stopFeedback?.();
  };

  let audibleMix = null;
  function unlockAudio() {
    if(!sessionInterrupted && nativeActive && settings.volume>0 && (settings.music||settings.sfx))audio.unlock();
  }
  function applyAudio() {
    audio.setMusicEnabled(settings.music); audio.setSfxEnabled(settings.sfx);
    audio.setVolume(settings.volume); audio.setEnabled(settings.music || settings.sfx);
    const enabled=settings.volume>0 && (settings.music || settings.sfx);
    $('sound-button').innerHTML=icon(enabled?'sound':'muted');
    $('sound-button').setAttribute('aria-label',enabled?'전체 소리 끄기':'전체 소리 켜기');
    $('sound-button').setAttribute('aria-pressed',String(enabled));
  }
  applyAudio();
  for(const eventName of ['pointerdown','pointerup','touchend','click']){
    document.addEventListener(eventName,unlockAudio,{capture:true,passive:true});
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest?.('button:not(:disabled)');
    if(!button||sessionInterrupted||!nativeActive||!settings.volume||!settings.sfx)return;
    if(button.matches('#v2-home [data-action="main"],#v2-home [data-action="play"]'))audio.play('start');
    else if(button.matches('#settings-button,#v2-home button,#v2-nav button,#v2-home-back,#modal-close,#cult-profile-submit'))audio.play('button');
  },true);
  document.addEventListener('keydown',event=>{if(['Enter',' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key))unlockAudio();});

  function persist() {
    if(sessionInterrupted || backupBusy || !sessionGuard.canWrite())return false;
    syncPlayClock();stashPlayClock();
    LumiProgress.rememberMemories(profile);
    const okay=LumiProgress.save({profile,settings,session:legacySession});
    if(!okay && !storageNotice) { storageNotice=true; toast('저장하지 못했어요. 새로고침 전에 다시 저장해 주세요.',4500); }
    if(okay){storageNotice=false;lastClockCheckpoint=playClock.snapshot().elapsedMs;}
    else playClock.setRunning(false);
    $('v2-storage-warning').hidden=okay;
    updateAttendance();
    if(!okay&&game){controls();renderPlayClock();}
    return okay;
  }
  function rememberSession() {
    if(mode==='duel'&&duel){profile.duel=duel.exportState();return persist();}
    if(mode==='daily')return persist();
    if(isCompetition()){
      LumiCompetitionProgress.checkpoint(profile,resultDetails.timeExpired?null:game,level,maxCombo);storedSession=competition.session;
    }else legacySession=game && !gameEnded() ? {level,game:game.exportState(),shuffles,blasts,maxCombo,cultivationRunId,journey:LumiJourney.createRun(level,journeyRun)} : null;
    return persist();
  }
  const boardFeedbackLayout=window.matchMedia('(min-width: 560px) and (max-height: 500px)');
  function placeBoardToast(){
    const besideBoard=boardFeedbackLayout.matches&&screen==='play'&&mode==='campaign'&&game instanceof LumiCompetitionEngine.Game;
    const host=$(besideBoard?'play-feedback':'board-wrap'),notice=$('board-toast');
    if(host&&notice.parentElement!==host)host.append(notice);
  }
  boardFeedbackLayout.addEventListener('change',placeBoardToast);
  function toast(text,duration=2300) {
    clearTimeout(toastTimer);
    if(mode==='duel'&&duel&&screen==='play'){
      // Keep attack/invalid-action feedback in the existing HUD, never over tiles.
      $('board-toast').classList.remove('visible');
      duelNotice=text;renderDuelHUD();
      toastTimer=setTimeout(()=>{duelNotice='';if(mode==='duel'&&duel&&screen==='play')renderDuelHUD();},duration);
      return;
    }
    placeBoardToast();duelNotice='';$('board-toast').textContent=text; $('board-toast').classList.add('visible');
    toastTimer=setTimeout(()=>$('board-toast').classList.remove('visible'),duration);
  }
  const isCompetition=()=>mode==='campaign'&&game instanceof LumiCompetitionEngine.Game;
  const isV2Game=()=>game instanceof LumiEngineV2.Game;
  const activeDefinition=(id=level)=>isCompetition()&&game.level===id?LumiCompetitionLevels.forState(game.exportState()):LumiCompetitionLevels.get(id);
  const coaching=()=>mode==='campaign'&&level===1&&isV2Game()&&!profile.stars[0]?LumiFun.introHint(game):null;
  const terrainName=kind=>({weed:'잡초',frost:'서리',crate:'상자',delivery:'씨앗 운반'})[kind]||kind;
  const terrainIcon=kind=>icon(({weed:'leaf',frost:'frost',crate:'crate',delivery:'seed'})[kind]||'leaf');
  function setHint(text) {
    // Move suggestions belong to the hint item. Only selected-tool instructions
    // and explicit action/result messages appear without a hint request.
    $('intro-guide').hidden=true;
    const contextual=Boolean(text||selectedItem||blastMode||game?.snapshot().awaitingTrapTools);
    $('play-hint').hidden=!contextual;
    const aimingAtCell=mode==='campaign'&&!text&&Boolean(blastMode||selectedItem);
    $('play-hint').toggleAttribute('data-targeting',aimingAtCell);
    $('play-hint').setAttribute('role','status');
    const hammerLabel=$('blast-button').lastElementChild;
    if(hammerLabel&&mode==='campaign')hammerLabel.textContent=blastMode?'칸 선택':isCompetition()?'망치':'폭탄';
    if(aimingAtCell&&!storageNotice){
      clearTimeout(toastTimer); $('board-toast').classList.remove('visible');
    }
    $('play-hint').textContent=text || (selectedItem?(selectedItem==='trap-tool'?(mode==='duel'?'덩굴이나 서리 칸을 골라요. 해제도 1턴을 써요.':'풀고 싶은 자물쇠를 누르세요.'):toolName(selectedItem)+' 아이템을 쓸 칸을 누르세요.'):game?.snapshot().awaitingTrapTools?'남은 함정을 도구로 풀면 완료! 함정 도구를 눌러 주세요.':null) || (blastMode?(isCompetition()?'망치로 깰 칸을 누르세요.':'폭탄을 놓을 칸을 누르세요.'):'');
  }
  function controls() {
    syncPlayClock();
    updateAttendance();
    const ended=gameEnded();
    view.setDisabled(sessionInterrupted || storageNotice || busy || screen!=='play' || Boolean(modalType) || ended);
    view.setBlastMode(blastMode||Boolean(selectedItem),selectedItem||(isCompetition()?'hammer':null));
    renderToolBar();
    if(isCompetition()){shuffles=game.tools.shuffle;blasts=game.tools.blast;}
    renderDuelHUD();
    $('v2-home-back').disabled=(busy&&!turnInFlight) || backupBusy || recoveryBusy || sessionInterrupted;
    $('hint-button').disabled=busy || ended;
    $('shuffle-button').disabled=storageNotice || busy || ended || mode!=='campaign' || shuffles<1;
    $('blast-button').disabled=storageNotice || busy || ended || mode!=='campaign' || blasts<1;
    $('shuffle-count').textContent=shuffles; $('blast-count').textContent=blasts;
    $('shuffle-button').setAttribute('aria-label','블록 섞기, '+shuffles+'회 남음');
    $('blast-button').setAttribute('aria-label',(isCompetition()?'망치, ':'폭탄, ')+blasts+'회 남음');
    $('blast-button').setAttribute('aria-pressed',String(blastMode));
    $('blast-button').classList.toggle('active',blastMode);
    $('board').setAttribute('aria-busy',String(busy));
    $('score-help').querySelector('span').textContent=mode==='duel'?'대결 규칙':'점수 안내';
    $('score-help').setAttribute('aria-label',mode==='duel'?'컴퓨터 대결 규칙 보기':'점수와 순위 안내');
    $('finish-dock').setAttribute('aria-label',mode==='duel'?'완료한 대결의 다음 행동':'완료한 단계의 다음 행동');
    $('finish-map').innerHTML=mode!=='campaign'?icon('flower')+'홈으로':icon('map')+'지도 보기';
    const finished=Boolean(ended && !busy);
    $('finish-dock').hidden=!finished;
    document.body.classList.toggle('has-finished',finished);
    if(finished){
      if(mode==='duel'){
        const result=duel.snapshot().result;$('finish-dock-title').textContent=result.outcome==='win'?'대결에서 이겼어요!':result.outcome==='draw'?'같은 점수, 무승부!':'다음 판에 다시 도전해요!';
        $('finish-dock-stars').textContent=fmt(result.playerScore)+' : '+fmt(result.opponentScore);$('finish-next').textContent='대결 결과 보기 →';return;
      }
      if(mode==='daily'){$('finish-dock-title').textContent='오늘의 도전 완료!';$('finish-dock-stars').innerHTML=starMarkup(LumiFun.medal(game.score));$('finish-next').textContent='도전 기록 보기 →';return;}
      $('finish-dock-title').textContent=game.won?'단계 클리어!':resultDetails.timeExpired?'시간이 끝났어요':'한 번 더 도전해요!';
      $('finish-dock-stars').innerHTML=game.won?starMarkup(game.stars):icon('heart');
      $('finish-next').innerHTML=(!isCompetition()?'현재 게임으로':game.won?(level<TOTAL?'다음 단계로':'단계 선택'):'다시 도전')+' <span aria-hidden="true">→</span>';
    }
  }
  function updateAttendance(){if($('attendance-button'))$('attendance-button').hidden=true;}
  function renderToolBar(){
    const bar=$('cult-item-bar');if(!bar)return;
    const visible=mode==='campaign'&&game?.trapGoal>0;
    bar.hidden=!visible;if(!visible){bar.replaceChildren();delete bar.dataset.signature;return;}
    const count=game.trapTools||0,disabled=busy||gameEnded()||storageNotice||count<1;
    const signature=[count,disabled,selectedItem].join(':');if(bar.dataset.signature===signature)return;
    bar.dataset.signature=signature;bar.setAttribute('aria-label','함정 해제 도구');
    bar.innerHTML='<button type="button" data-competition-trap aria-pressed="'+(selectedItem==='trap-tool')+'" '+(disabled?'disabled':'')+'>'+icon('lock')+'<span>함정 해제</span><strong>'+count+'</strong></button>';
    const trapButton=bar.querySelector('button');
    if(selectedItem==='trap-tool'){
      trapButton.querySelector('span').textContent='함정 선택';
      trapButton.setAttribute('aria-label','함정 해제, 대상 선택 중. 다시 눌러 취소');
    }
    trapButton.onclick=()=>selectCultivationItem(selectedItem==='trap-tool'?null:'trap-tool');
  }
  function pulse(node) {
    if(!node || motion.matches) return;
    node.animate([{transform:'scale(1)'},{transform:'scale(1.17)',offset:.4},{transform:'scale(1)'}],{duration:270,easing:'ease-out'}).finished.catch(()=>{});
  }
  function puzzleGoals(snapshot,includeScore=false){
    const current=isCompetition(),clearTool=current?'망치로':'폭탄으로';
    const goals=(snapshot.objectives||[]).map(g=>({
      id:String(g.type),target:g.target,remaining:Math.max(0,g.target-g.current),
      label:(LumiArt.characters[g.type]?.species||LumiArt.names[g.type])+' 모으기',
      art:'<span class="goal-art">'+art(g.type)+'</span>',
      rule:'같은 블록을 3개 이상 맞추거나 특수 블록으로 제거하세요.'
    }));
    const add=(id,target,remaining,label,mark,rule)=>{if(target)goals.push({id,target,remaining:Math.max(0,remaining),label,art:mark,rule});};
    add('buds',snapshot.budsGoal,snapshot.budsGoal-snapshot.bloomed,'바닥 제거',icon(current?'floor':'flower'),(current?'금색 바닥':'바닥 표식')+' 위에서 매치하거나 특수 블록·'+clearTool+' 맞히세요. 두 겹은 두 번 제거해야 한 칸을 완료해요.'+(snapshot.layoutRevision?' 상자 아래 바닥은 상자를 연 뒤 제거해요.':''));
    const terrainRules={
      weed:'잡초가 있는 칸이나 바로 옆에서 매치하거나 특수 블록으로 맞히세요.',
      frost:'서리 칸의 블록은 움직일 수 없어요. 그 칸을 포함해 매치하거나 특수 블록·'+clearTool+' 맞히세요. 두 겹은 두 번 맞혀야 해요.'+((snapshot.blockers||[]).flat().some(c=>c?.contents==='frost')?' 눈송이 상자를 열면 새 서리가 생겨요. 그 서리까지 없애야 목표를 완료해요.':''),
      crate:'상자는 움직이지 않아요. 바로 옆에서 매치하거나 특수 블록·'+clearTool+' 맞히세요.'
    };
    for(const [kind,target]of Object.entries(snapshot.terrainGoal||{}))add('terrain-'+kind,target,snapshot.terrainRemaining?.[kind]||0,terrainName(kind)+' 제거',terrainIcon(kind),terrainRules[kind]||'표시된 칸을 제거하세요.');
    const crates=(snapshot.blockers||[]).flat().filter(Boolean);
    const crateRule='상자는 움직이지 않아요. 바로 옆에서 매치하거나 특수 블록·망치로 맞히세요. 상자 위 숫자는 그 칸의 남은 겹수예요. 목표 숫자는 남은 상자 칸 수예요.'+(crates.some(c=>c.color!==undefined)?' 채소 그림이 있는 상자는 그 채소를 옆에서 맞춰야 해요. 특수 블록의 직접 타격과 망치는 색과 관계없이 맞힐 수 있어요.':'')+(crates.some(c=>c.release==='burst')?' 별표가 있는 연쇄 상자는 마지막 겹이 없어지면 주변 3×3칸을 한 번 더 터뜨려요.':'')+(crates.some(c=>c.charge!==undefined)?' 번개 상자는 0/2·1/2로 충전을 표시해요. 교환이나 망치로 두 수 연속 맞히면 열려요. 다른 곳만 터뜨린 수에는 충전이 풀려요. 같은 수의 연쇄는 한 번만 세고 섞기·함정 해제는 충전을 유지해요.':'')+(crates.some(c=>c.contents==='row')?' 가로 화살표 상자를 열면 그 자리에 가로 특수 블록이 생겨요.':'')+(crates.some(c=>c.contents==='frost')?' 눈송이 상자를 열면 그 자리에 한 겹 서리가 생겨요. 새 서리도 제거해야 해요.':'');
    add('blockers',snapshot.blockersGoal,snapshot.blockersRemaining,'고정 상자 제거',icon('crate'),crateRule);
    add('delivery',snapshot.deliveryGoal,snapshot.deliveryRemaining,'씨앗 운반',terrainIcon('delivery'),current?'씨앗 아래 블록을 없애 화살표 출구로 내려보내세요. 씨앗은 매치나 망치로 제거되지 않아요.'+(snapshot.layoutRevision?' 길을 막는 상자·서리를 먼저 제거하면 내려갈 수 있어요.':''):'씨앗 아래 블록을 없애 맨 아래로 내려보내세요. 제거한 아래 칸 수만큼 내려가요.');
    add('traps',snapshot.trapGoal,snapshot.trapsRemaining,'함정 해제',icon('lock'),'아래 함정 해제 도구를 고른 뒤 자물쇠 칸을 누르세요. 매치·'+clearTool+'는 풀리지 않아요.');
    if(includeScore&&(snapshot.requireScore!==false||!goals.length))add('score',snapshot.target,snapshot.target-snapshot.score,'목표 점수',icon('trophy'),'매치와 콤보로 목표 점수를 채우세요. 클리어 뒤 받는 추가 점수는 목표 달성 점수에 포함되지 않아요.');
    return goals;
  }
  function prepareGoals(snapshot){
    const goals=puzzleGoals(snapshot);
    const signature=mode+'|'+goals.map(g=>g.id+':'+g.target).join('|');if(signature===goalsSignature)return;goalsSignature=signature;
    if(mode==='duel'){$('mission-goals').innerHTML='<span class="duel-score-goal">'+icon('trophy')+'<span>컴퓨터보다 높은 점수</span></span>';$('mission-goals').classList.remove('many');return;}
    $('mission-goals').innerHTML=goals.map(g=>'<span class="mission-goal" id="goal-'+g.id+'">'+g.art+'<strong>'+g.target+'</strong></span>').join('');
    $('mission-goals').classList.toggle('many',goals.length>=4);
  }
  function updateGoal(node,remaining,label) {
    if(!node)return;
    const before=node.dataset.remaining;
    if(before===String(remaining))return;
    node.dataset.remaining=remaining;
    node.classList.toggle('done',remaining===0);
    node.setAttribute('aria-label',label+(remaining===0?' 완료':', '+remaining+'개 남음'));
    node.querySelector('strong').innerHTML=remaining===0?icon('check'):String(remaining);
    if(before!==undefined && before!==String(remaining))pulse(node);
  }
  function hud(snapshot,instant=false) {
    renderPlayStatus(snapshot);
    prepareGoals(snapshot);
    const scoreRequired=mode==='campaign'&&(snapshot.requireScore!==false||!snapshot.objectives.length&&!snapshot.budsGoal&&!Object.values(snapshot.terrainGoal||{}).some(Boolean)&&!snapshot.deliveryGoal&&!snapshot.trapGoal&&!snapshot.blockersGoal);
    document.body.dataset.scoreRequired=String(scoreRequired);
    if($('score-target'))$('score-target').textContent=scoreRequired?'/ '+fmt(snapshot.target):'';
    const displayedGoals=puzzleGoals(snapshot);
    for(const goal of displayedGoals)updateGoal($('goal-'+goal.id),goal.remaining,goal.label);
    $('goal-help').setAttribute('aria-label',mode==='duel'?'컴퓨터 대결 규칙 보기':mode==='daily'?'오늘의 도전 규칙 보기':puzzleGoals(snapshot,true).map(g=>g.label+' '+(g.remaining?fmt(g.remaining)+(g.id==='score'?'점':'개')+' 남음':'완료')).join(', ')+'. 목표 방법 보기');
    const from=shownScore,to=snapshot.score,start=performance.now();
    if (to!==scoreTarget || instant) {
    scoreTarget=to; cancelAnimationFrame(scoreAnimation);
    const tick=now=>{
      const p=instant || motion.matches?1:Math.min(1,(now-start)/300);
      shownScore=from+(to-from)*(1-Math.pow(1-p,3)); $('score').textContent=fmt(shownScore);
      if(p<1)scoreAnimation=requestAnimationFrame(tick);
    }; tick(start);
    }
    $('moves').textContent=snapshot.moves; $('moves').classList.toggle('low',snapshot.moves<=5 && !snapshot.won);
    const thresholds=mode==='daily'?LumiFun.THRESHOLDS:(snapshot.starThresholds||LumiRewards.starThresholds(snapshot.target));
    const benchmark=thresholds[2];
    $('progress-fill').style.width=Math.min(100,snapshot.score/benchmark*100)+'%';
    $('score-progress').setAttribute('aria-valuemax',Math.round(benchmark));
    $('score-progress').setAttribute('aria-valuenow',Math.min(snapshot.score,Math.round(benchmark)));
    document.querySelectorAll('.progress-star').forEach((n,i)=>{
      const earned=mode==='daily'?snapshot.score>=thresholds[i]:snapshot.won?i<snapshot.stars:!snapshot.over&&snapshot.score>=thresholds[i];
      const wasEarned=n.classList.contains('earned');
      n.classList.toggle('earned',earned);n.style.left=(thresholds[i]/benchmark*100)+'%';
      n.querySelector('small').textContent=fmt(thresholds[i]);
      n.setAttribute('aria-label','별 '+(i+1)+'개 점수선 '+fmt(thresholds[i])+'점'+(earned?(snapshot.won?' · 획득':' · 점수선 도달'):''));
      if(earned&&!wasEarned&&!instant)pulse(n.querySelector('svg'));
    });
    const failed=mode!=='daily'&&snapshot.over&&!snapshot.won;
    const dailyIndex=thresholds.findIndex(n=>n>snapshot.score);
    const next=mode==='daily'?(dailyIndex<0?null:{stars:dailyIndex+1,remaining:thresholds[dailyIndex]-snapshot.score}):failed?null:snapshot.won?(snapshot.stars<3?{stars:snapshot.stars+1,remaining:Math.max(0,thresholds[snapshot.stars]-snapshot.score)}:null):LumiRewards.nextStar(snapshot.score,snapshot.target);
    $('next-star').innerHTML=failed?'<strong>미션을 완성하면 별을 받아요.</strong> 다시 함께 도전해요'
      :next?'별 <strong>'+next.stars+'개</strong>까지 <strong>'+fmt(next.remaining)+'점</strong>'
      :snapshot.won?'<strong>별 3개 획득!</strong> 새로운 최고 기록에 도전해요'
      :'<strong>별 3개 점수선 도달!</strong> 남은 미션을 완성해요';
    if(mode==='daily')$('next-star').textContent=dailyIndex<0?'금메달 점수선 달성! 최고 기록을 높여요.':['동메달','은메달','금메달'][dailyIndex]+'까지 '+fmt(thresholds[dailyIndex]-snapshot.score)+'점';
    if(mode==='duel'){
      const difference=snapshot.score-(duelOpponentFrame?.score??duel.opponentGame.score);
      $('next-star').textContent=difference>0?fmt(difference)+'점 앞서고 있어요':difference<0?fmt(-difference)+'점을 더 모으면 동점!':'지금은 동점이에요';
      renderDuelHUD();
    }
    $('score-progress').setAttribute('aria-valuetext',fmt(snapshot.score)+'점, '+(failed?'미션 미완성, 획득한 별 0개':next?'별 '+next.stars+'개까지 '+fmt(next.remaining)+'점':snapshot.won?'별 3개 획득':'별 3개 점수선 도달, 미션 완료 필요'));
    const active=snapshot.feverTurns>0&&!snapshot.won&&!snapshot.over;
    $('fever-title').textContent=active?'점수 ×2':'점수 2배';
    $('fever-caption').textContent=active?'교환 '+snapshot.feverTurns+'회 남음':'채소를 모아 충전';
    $('fever-multiplier').textContent=active?'×2':Math.round(snapshot.feverCharge)+'%';
    $('fever-fill').style.width=(active?100:snapshot.feverCharge)+'%';
    $('fever-progress').setAttribute('aria-valuenow',active?100:snapshot.feverCharge);
    $('fever-progress').setAttribute('aria-label',active?'매치 점수 2배, 교환 '+snapshot.feverTurns+'회 남음':'점수 2배 충전, 채소를 터뜨리면 충전돼요');
    document.body.classList.toggle('is-fever',active);
    $('score').dataset.multiplier=active?'×2':'';
    $('score').dataset.length=String(Math.min(9,fmt(Math.max(shownScore,snapshot.score)).length+(active?1:0)));
    if(active!==lastFever){lastFever=active;fx.fever(active);audio.setFever(active);}
    $('combo-record').textContent='BEST ×'+maxCombo;
    updateCompanion();
  }
  function companionXp(type,verified=Boolean(ranking.getIdentity()?.id===profile.verifiedBuddyPlayerId && rankRun && rankRun.gameplay!=='campaign-v2')) {
    return LumiProgress.buddyTotal(profile,type,verified);
  }
  function updateCompanion() {
    return; // Character and garden presentation retired; stored data is retained.

    const type=profile.selectedBuddy,c=LumiArt.characters[type],bond=LumiRewards.bond(companionXp(type));
    const active=game?.scoringVersion===4?game.buddy:null,changed=active && active.type!==type;
    const signature=[type,bond.level,bond.progress,changed,active?.tier,LumiWardrobe.selected(profile,type)?.id].join('|');
    if(signature===companionSignature)return;companionSignature=signature;
    $('companion-button').style.setProperty('--buddy-color',c.color);
    $('companion-button').style.setProperty('--buddy-light',c.lightColor);
    $('companion-avatar').innerHTML=portrait(type,'happy');
    $('companion-name').textContent=c.name;
    $('companion-level').textContent=game?.scoringVersion===2?'새 혜택은 다음 판부터':changed?'다음 판부터 함께':'Lv.'+(active?.tier||bond.level)+' · '+LumiRewards.BONDS[(active?.tier||bond.level)-1].label;
    $('companion-button').setAttribute('aria-label',c.name+' 동행 친구, '+$('companion-level').textContent+(changed?', 이번 판 응원과 클리어 XP는 '+LumiArt.names[active.type]+'에게':'')+', 친밀도와 혜택 보기');
    if(performance.now()>reactionUntil)$('companion-message').textContent=companionIdleMessage();
  }
  function companionIdleMessage() {
    const active=game?.scoringVersion===4?game.buddy:null;
    return active && active.type!==profile.selectedBuddy?'이번 판 응원·XP는 '+LumiArt.names[active.type]+'에게!':LumiArt.characters[profile.selectedBuddy].tagline;
  }
  function syncRewards(payload) {
    if(!payload || sessionInterrupted)return;
    if(payload.companions?.playerId && payload.companions.playerId!==ranking.getIdentity()?.id)return;
    if(payload.companions)LumiProgress.applyCompanions(profile,payload.companions);
    if(payload.weekly)weeklyState=LumiProgress.mergeWeekly(weeklyState,payload.weekly);
    persist();sidebars();updateCompanion();
  }
  function sidebars() {
    return; // Character and garden presentation retired; stored data is retained.

    const type=profile.selectedBuddy,c=LumiArt.characters[type],bond=LumiRewards.bond(companionXp(type));
    const signature=[type,bond.level,level,profile.unlocked,profile.stars.join(','),profile.journey?.stamps.join(',')].join('|');
    if(signature===sidebarSignature)return; sidebarSignature=signature;
    $('brand-friend').innerHTML=art(type,'happy');
    $('portrait-spirit').innerHTML=portrait(type);
    $('friend-name').textContent=c.name; $('friend-en').textContent=c.en;
    $('friend-tagline').textContent=c.tagline; $('friend-bond').textContent=bond.label;
    $('friend-card').setAttribute('aria-label',c.name+'와 인사하기');
    $('friend-card').style.background='radial-gradient(circle at 50% 32%,#fffcf7,'+c.lightColor+' 74%)';
    $('total-stars').textContent=profile.stars.reduce((a,b)=>a+b,0);
    const completed=profile.stars.filter(n=>n>0).length;
    $('journey-count').textContent=completed+' / '+TOTAL;
    $('journey-fill').style.width=(completed/TOTAL*100)+'%';
    $('journey-tip').textContent=LumiStory.chapterForLevel(level).goal;
    // Stage progress remains local; removed decoration controls have no entry point.
    const start=Math.min(TOTAL-5,Math.floor((level-1)/5)*5+1);
    $('mini-path').innerHTML=Array.from({length:6},(_,n)=>{
      const id=start+n,done=profile.stars[id-1]>0,locked=id>profile.unlocked;
      return '<button class="mini-node '+(id===level?'current':done?'complete':'')+'" data-level="'+id+'" '+(locked?'disabled':'')+' aria-label="'+id+'단계 '+(locked?'잠김':LumiLevels[id-1].title)+'">'+(locked?icon('lock'):done?icon('check'):id)+'</button>';
    }).join('');
    $('mini-path').querySelectorAll('button').forEach(n=>n.addEventListener('click',()=>showModal('level',{id:Number(n.dataset.level)})));
    $('little-trio').innerHTML=[1,4,5].map(t=>art(t,'happy')).join('');
    updateCompanion();
  }
  function buddy(mood,line,kind='match') {
    return; // Character and garden presentation retired; stored data is retained.

    const response=LumiStory.characters[profile.selectedBuddy]?.reactions?.[kind];
    const voice=Array.isArray(response)?response[(reactionSequence++)%response.length]:response;
    if(voice && kind!=='selected')line=(kind==='danger'?game.moves+'번 남았어. ':'')+voice;
    const priorities={match:1,greet:2,special:3,combo:4,fever:5,danger:6,lose:8,clear:8,selected:9};
    const priority=priorities[kind]||1,now=performance.now();
    if(now<reactionUntil && (priority<reactionPriority || kind==='match'&&priority===reactionPriority))return;
    reactionPriority=priority;reactionUntil=now+(kind==='match'?850:1700);
    clearTimeout(buddyTimer); $('portrait-spirit').innerHTML=portrait(profile.selectedBuddy,mood);
    const avatar=$('companion-avatar');avatar.innerHTML=portrait(profile.selectedBuddy,mood);
    if(line)$('friend-speech').textContent=line;
    if(line)$('companion-message').textContent=line;
    $('companion-button').dataset.reaction=kind;
    const start=companionAnimation?getComputedStyle(avatar).transform:'none';companionAnimation?.cancel();
    if(!motion.matches){
      const lift=kind==='clear'||kind==='combo'?9:kind==='lose'?2:kind==='match'?3:6;
      companionAnimation=avatar.animate([
        {transform:start==='none'?'translateY(0) scale(1)':start},
        {transform:'translateY(2px) scale(1.08,.92)',offset:.16},
        {transform:'translateY(-'+lift+'px) scale(.96,1.04) rotate(-4deg)',offset:.43},
        {transform:'translateY(0) scale(1.04,.97) rotate(2deg)',offset:.76},
        {transform:'translateY(0) scale(1) rotate(0)'}
      ],{duration:kind==='match'?420:680,easing:'cubic-bezier(.25,.7,.28,1)'});
      companionAnimation.finished.catch(()=>{});
      if(priority>=3){const rect=avatar.getBoundingClientRect();fx.companion?.(rect.x+rect.width/2,rect.y+rect.height/2,LumiArt.colors[profile.selectedBuddy],kind==='clear'?2:1);}
    }
    buddyTimer=setTimeout(()=>{
      reactionUntil=0;reactionPriority=0;$('portrait-spirit').innerHTML=portrait(profile.selectedBuddy,'idle');
      avatar.innerHTML=portrait(profile.selectedBuddy,'idle');$('companion-message').textContent=companionIdleMessage();
      delete $('companion-button').dataset.reaction;
    },kind==='clear'?4200:2700);
  }
  function acknowledgeSpecialCoach() {
    if(coachKind&&!profile.seenSpecials[coachKind]){profile.seenSpecials[coachKind]=true;persist();}
  }
  function dismissSpecialCoach(acknowledged=false) {
    if(acknowledged)acknowledgeSpecialCoach();
    clearTimeout(coachTimer);clearTimeout(coachCheckTimer);coachKind=null;coachVisibleSince=null;
    $('special-coach').hidden=true;view.clearSpecialHighlight?.();
  }
  function inspectSpecialCoach() {
    clearTimeout(coachCheckTimer);
    const coach=$('special-coach');
    if(coach.hidden||!coachKind||sessionInterrupted)return;
    const viewport=window.visualViewport,top=viewport?.offsetTop||0,bottom=top+(viewport?.height||window.innerHeight);
    const boardRect=$('board-wrap').getBoundingClientRect();
    coach.style.bottom=Math.max(8,Math.min(Math.max(8,boardRect.height-coach.offsetHeight-8),boardRect.bottom-bottom+12))+'px';
    const rect=coach.getBoundingClientRect();
    const visible=!document.hidden&&!modalType&&rect.width>0&&rect.height>0&&rect.top>=top&&rect.bottom<=bottom&&rect.left>=0&&rect.right<=window.innerWidth;
    if(visible){
      if(coachVisibleSince===null)coachVisibleSince=performance.now();
      if(performance.now()-coachVisibleSince>=900)acknowledgeSpecialCoach();
    }else coachVisibleSince=null;
    coachCheckTimer=setTimeout(inspectSpecialCoach,180);
  }
  function showSpecialCoach(item) {
    if(!item || profile.seenSpecials[item.kind] || gameEnded())return;
    const copy={row:['가로 블록을 만들었어요!','옆 블록과 바꾸면 가로 한 줄이 터져요.'],col:['세로 블록을 만들었어요!','옆 블록과 바꾸면 세로 한 줄이 터져요.'],bomb:['폭탄 블록','옆 블록과 바꾸면 주변 3×3칸이 터져요.'],rainbow:['무지개 블록','바꾼 블록과 같은 색이 모두 터져요.']}[item.kind];
    if(!copy)return;
    const position=game.board.flatMap((row,r)=>row.map((tile,c)=>({tile,r,c}))).find(p=>p.tile.id===item.id);
    if(!position)return;
    dismissSpecialCoach();coachKind=item.kind;
    $('coach-title').textContent=copy[0];$('coach-description').textContent=copy[1];
    $('coach-symbol').innerHTML=LumiArt.special(item.kind,'coach-'+(++uid));
    $('special-coach').hidden=false;
    view.highlightSpecial?.(position);inspectSpecialCoach();
    coachTimer=setTimeout(()=>dismissSpecialCoach(),6500);
  }
  function clearHints({keepGuide=false}={}){clearTimeout(hintTimer);view.clearHints();if(!keepGuide)$('intro-guide').hidden=true;}
  function showHint() {
    if(busy || modalType || !game || gameEnded() || screen!=='play')return;
    clearHints();blastMode=false;selectedItem=null;view.select(null);controls();setHint();
    const guide=coaching(),pair=mode==='duel'?duel.hint():guide||((isV2Game()||isCompetition())?game.hint():LumiHints.hint(game));
    if(!pair){if(mode==='duel')toast('잠긴 칸을 해제하거나 아래에서 턴 넘기기를 눌러 주세요.');return;}
    view.showHint(pair);audio.play('hint');
    if(guide){$('intro-guide-text').textContent=guide.text;$('intro-guide').hidden=false;$('play-hint').hidden=true;}
    else toast('반짝이는 두 블록을 바꿔 보세요.');
    hintTimer=setTimeout(function expireRequestedHint(){const selecting=Boolean(view.pointer||view.selected);clearHints({keepGuide:selecting});if(!selecting)setHint();else if(view.pointer)hintTimer=setTimeout(expireRequestedHint,100);},4500);
  }
  function combo(number,fever=false,special=null) {
    const words=['팡!','좋아요!','멋져요!','대단해요!','모두 함께 팡!'];
    const comboNames={'line-line':'십자 팡!','line-bomb':'세 줄 팡!','bomb-bomb':'대폭발!','rainbow-special':'무지개 팡!','rainbow-rainbow':'전체 팡!'};
    $('combo-label').textContent=fever?'피버 타임!':comboNames[special]||words[Math.min(number-1,4)];
    $('combo-caption').textContent=fever?'다음 세 번은 점수 두 배!':special?'특수 블록 조합!':number+'콤보!';
    clearTimeout(comboTimer);comboAnimation?.cancel();
    const display=$('combo-display');display.style.removeProperty('opacity');display.style.removeProperty('transform');
    if(motion.matches){
      display.style.opacity='1';display.style.transform='none';
      comboTimer=setTimeout(()=>{display.style.removeProperty('opacity');display.style.removeProperty('transform');},1100);
      return;
    }
    comboAnimation=$('combo-display').animate([
      {opacity:0,transform:'translateY(8px) scale(.55) rotate(-7deg)'},
      {opacity:1,transform:'translateY(0) scale(1.08) rotate(2deg)',offset:.2},
      {opacity:1,transform:'translateY(-2px) scale(1) rotate(0)',offset:.6},
      {opacity:0,transform:'translateY(-26px) scale(1.03)'}
    ],{duration:1000,easing:'cubic-bezier(.2,.8,.3,1)'});
    comboAnimation.finished.catch(()=>{});
  }
  function collectionTrails(event) {
    const used=new Map();
    for(const p of [...event.cells,...event.created]){
      const target=$('goal-'+p.tile.type);
      if(!target || (used.get(p.tile.type)||0)>=3)continue;
      used.set(p.tile.type,(used.get(p.tile.type)||0)+1);
      const from=view.center(p.r,p.c),rect=target.getBoundingClientRect();
      fx.trail(from.x,from.y,rect.x+rect.width/2,rect.y+rect.height/2,LumiArt.colors[p.tile.type],'star');
    }
    const budsTarget=$('goal-buds');
    if(budsTarget)for(const p of event.bloomedCells.slice(0,3)){
      const from=view.center(p.r,p.c),rect=budsTarget.getBoundingClientRect();
      fx.trail(from.x,from.y,rect.x+rect.width/2,rect.y+rect.height/2,'#e7a3c6','petal');
    }
  }
  function commitTurn(before,action,valid,deferUi=false) {
    if(mode==='duel'){
      const saved=rememberSession();resultDetails={duel:duel.snapshot().result,persisted:saved};
      if(!deferUi)refreshTurnUI();return;
    }
    if(mode==='daily'){
      const done=LumiFun.checkpoint(profile.daily,game,maxCombo);
      if(!done.ok){resultDetails.dailyError=true;toast('도전 기록을 저장할 수 없어요. 홈으로 돌아가 다시 이어주세요.',3500);return;}
      profile.daily=done.state;const saved=persist();
      if(done.finished)resultDetails={daily:done.result,persisted:saved};
      if(!deferUi)refreshTurnUI();return;
    }
    if(isCompetition()){commitCompetition(action,valid,deferUi);return;}
    const memoriesBefore=Array.from({length:6},(_,type)=>LumiProgress.memoryLevel(profile,type));
    const placesBefore=game.won?LumiJourney.restorationSummary(profile).flatMap(c=>c.projects.filter(p=>p.state==='restored').map(p=>p.id)):[];
    if(rankRun && action && valid && !ranking.commitAction(action,game.exportState())) {
      rankRun=null;ranking.abandonRun();toast('이번 판은 연습 기록으로 남겨요');
    }
    for(let i=0;i<6;i++)profile.totalCollected[i]+=Math.max(0,game.collected[i]-before[i]);
    profile.maxCombo=Math.max(profile.maxCombo,maxCombo);
    profile.bestScore=Math.max(profile.bestScore,game.score);
    if(game.collected.some((n,i)=>n>before[i]))profile.hasSeenTutorial=true;
    if(game.won){
      const friendType=game.scoringVersion===4?game.buddy.type:profile.selectedBuddy;
      const clearXp=LumiRewards.clearXp({stars:game.stars});
      profile.buddyClearXp[friendType]+=clearXp;
      const afterXp=profile.totalCollected[friendType]+profile.buddyClearXp[friendType],gainedXp=game.collected[friendType]+clearXp;
      const beforeXp=Math.max(0,afterXp-gainedXp),verifiedXp=profile.verifiedBuddyXp?.[friendType]||0;
      const previous=profile.bestScores[level-1];
      const previousStars=profile.stars[level-1];
      profile.stars[level-1]=Math.max(previousStars,game.snapshot().stars);
      profile.bestScores[level-1]=Math.max(previous,game.score);
      profile.unlocked=Math.max(profile.unlocked,Math.min(TOTAL,level+1));
      resultDetails={firstClear:previousStars===0,newBest:game.score>previous,starsAdded:profile.stars[level-1]-previousStars,
        friendship:{buddyType:friendType,beforeXp,afterXp,displayBeforeXp:Math.max(verifiedXp,beforeXp),displayAfterXp:LumiProgress.buddyTotal(profile,friendType,false),memoryBeforeLevel:Math.max(profile.buddyMemoryLevels?.[friendType]||1,LumiRewards.bond(Math.max(verifiedXp,beforeXp)).level),collectedXp:game.collected[friendType],clearXp,gainedXp}};
      const farmReward=LumiCultivation.settleClear(profile.cultivation,{runId:cultivationRunId,level,firstClear:previousStars===0});
      if(farmReward.ok){profile.cultivation=farmReward.state;resultDetails.cultivation=farmReward.reward;}
      else if(farmReward.reason!=='ALREADY_SETTLED'){if(farmReward.queued)profile.cultivation=farmReward.state;resultDetails.cultivationError=farmReward.reason;}
      resultDetails.journey=LumiJourney.finish(profile,level,journeyRun,true);
      LumiProgress.rememberMemories(profile);
      resultDetails.newKeepsakes=LumiWardrobe.catalog.filter(i=>memoriesBefore[i.type]<i.tier&&LumiProgress.memoryLevel(profile,i.type)>=i.tier).map(i=>i.id);
      resultDetails.restored=LumiJourney.restorationSummary(profile).flatMap(c=>c.projects.filter(p=>p.state==='restored'&&!placesBefore.includes(p.id)).map(p=>({...p,chapter:c.chapter})));
    }
    if(game.won && rankRun) {
      const submittingEpoch=epoch;rankSubmission={status:'sending'};
      ranking.finishRun().then(reply=>{
        if(reply.result)syncRewards(reply.result);
        if(submittingEpoch!==epoch)return;
        rankSubmission=reply.result?{status:'verified',result:reply.result}:{status:reply.queued?'queued':'error',error:reply.error};
        updateRankStatus();updateResultRanking();updateFriendshipResult();
      }).catch(error=>{if(submittingEpoch===epoch){rankSubmission={status:'error',error};updateResultRanking();updateFriendshipResult();}});
    } else if(game.over&&rankRun) {ranking.abandonRun();rankRun=null;}
    const saved=rememberSession();if(gameEnded())resultDetails.persisted=saved;
    if(!deferUi)refreshTurnUI();
  }
  function commitCompetition(action,valid,deferUi){
    shuffles=game.tools.shuffle;blasts=game.tools.blast;
    if(rankRun&&action&&valid&&!ranking.commitAction(action,game.exportState())){rankRun=null;ranking.abandonRun();toast('이번 판은 순위에 반영되지 않아요.');}
    if(game.won)resultDetails=LumiCompetitionProgress.complete(profile,game,level);
    if(game.won&&rankRun){
      const submittedEpoch=epoch;rankSubmission={status:'sending'};
      ranking.finishRun().then(reply=>{if(submittedEpoch!==epoch)return;rankSubmission=reply.result?{status:'verified',result:reply.result}:{status:reply.queued?'queued':'error',error:reply.error};updateRankStatus();updateResultRanking();}).catch(error=>{if(submittedEpoch===epoch){rankSubmission={status:'error',error};updateResultRanking();}});
    }else if(game.over&&rankRun){ranking.abandonRun();rankRun=null;}
    const saved=rememberSession();if(gameEnded())resultDetails.persisted=saved;
    if(!deferUi)refreshTurnUI();
  }
  function refreshTurnUI(){
    if(isCompetition()){updateRankStatus();return;}
    if(mode==='duel'){updateRankStatus();renderDuelHUD();return;}
    if(mode==='daily'){updateRankStatus();return;}
    sidebars();updateRankStatus();updateJourneyHUD();
    const placeState=LumiJourney.getRestoration(profile,Math.ceil(level/10));view.setChapter?.(placeState.chapter,placeState.restored,Boolean(profile.stars[placeState.chapter*10-1]));
  }
  async function playResult(result,before,action=null) {
    if(result.reason==='time-expired')return;
    if(mode==='duel'&&!result.valid){view.select(null);audio.play('invalid');LumiMobile.feedback('invalid');toast(duelFailure(result.reason));return;}
    if(!result.events.length){if(['frozen','crate'].includes(result.reason)){view.select(null);audio.play('invalid');LumiMobile.feedback('invalid');toast(result.reason==='crate'?'상자 옆에서 같은 색을 맞추세요.':'얼어 있는 칸에서 같은 색을 맞추거나 특수 블록을 쓰세요.',3200);}return;}
    const turnEpoch=epoch,focus=view.focusedPosition();
    busy=true;turnInFlight=true;clearHints();dismissSpecialCoach();newSpecial=null;view.select(null);blastMode=false;controls();
    if(result.valid){
      duelNotice='';clearTimeout(toastTimer);$('board-toast').classList.remove('visible');
      if(mode==='campaign'&&!isCompetition())LumiJourney.recordResult(journeyRun,result);
      maxCombo=Math.max(maxCombo,...result.events.filter(e=>e.kind==='clear').map(e=>e.combo||0));
      // Commit the stable, authoritative board and rewards before the first animation await.
      commitTurn(before,action,true,true);
    }
    try {
      for(const event of result.events){
        if(turnEpoch!==epoch)return;
        if(event.kind.startsWith('duel')){
          if(event.kind==='duelImpact'){audio.play('invalid');toast(event.attack==='vine'?'덩굴이 도착했어요. 함정 해제 도구나 망치로 풀어요.':'서리가 도착했어요. 두 턴 뒤 녹아요.');}
          else if(event.kind==='duelBlocked'){audio.play('collect');toast('방패가 방해 아이템을 막았어요!');}
          else if(event.kind==='duelAttack'||event.kind==='duelItem')audio.play('special');
          await view.render(event,'static');
        }
        else if(event.kind==='itemUsed'){audio.play('special');LumiMobile.feedback('special');await view.render(event,'static');}
        else if(event.kind==='swap'){audio.play('swap');await view.render(event,'swap');}
        else if(event.kind==='invalid'){audio.play('invalid');LumiMobile.feedback('invalid');await view.render(event,'invalid');if(turnEpoch!==epoch)return;toast('같은 색을 3개 이상 이어 보세요.',1700);}
        else if(event.kind==='clear'){
          maxCombo=Math.max(maxCombo,event.combo);
          if(mode==='campaign'&&!isCompetition()&&!newSpecial){const made=event.created.find(p=>!profile.seenSpecials[p.tile.special]);if(made)newSpecial={kind:made.tile.special,id:made.tile.id};}
          await view.clear(event);
        }
        else if(event.kind==='crateSpawn'){audio.play('special');LumiMobile.feedback('special');await view.render(event,'crateSpawn');}
        else if(event.kind==='chargeReset'){await view.render(event,'static');}
        else if(event.kind==='fall'){await view.render(event,'fall');}
        else if(event.kind==='shuffle'){audio.play('shuffle');await view.render(event,'shuffle');}
        else if(event.kind==='feverStart'){audio.play('feverStart');LumiMobile.feedback('fever');combo(3,true);if(mode==='campaign')buddy('excited','피버 타임! 지금은 점수 두 배!','fever');}
        else if(event.kind==='feverEnd'){audio.play('feverEnd');}
        else if(event.kind==='completionBonus'){
          const from=$('moves').getBoundingClientRect(),to=$('score').getBoundingClientRect();
          toast('남은 '+event.movesRemaining+'회 → 보너스 +'+fmt(event.scoreDelta)+'점',2300);
          audio.play('collect');fx.bonus?.(from.x+from.width/2,from.y+from.height/2,to.x+to.width/2,to.y+to.height/2,event.scoreDelta);
          buddy('excited','추가 점수까지 받았어!','clear');
          hud(event);await wait(motion.matches?140:560);
        }
        if(turnEpoch!==epoch)return;
        hud(event);
      }
    } catch(error) {
      if(turnEpoch!==epoch)return;
      console.error('Lumi animation recovered:',error);await view.render(activeSnapshot());
    }
    if(turnEpoch!==epoch)return;
    if(mode==='duel'){
      for(const event of result.opponentEvents||[]){
        if(turnEpoch!==epoch)return;
        if(['clear','fall','duelImpact','duelBlocked','duelItem','duelTurn'].includes(event.kind)){duelOpponentFrame=event;renderDuelHUD();if(event.kind==='clear'||event.kind==='duelImpact')await wait(motion.matches?10:90);}
      }
      duelOpponentFrame={...duel.opponentGame.snapshot(),duelHazards:duel.snapshot().opponentHazards};
    }
    const snapshot=activeSnapshot();hud(snapshot);refreshTurnUI();
    const turnCombo=Math.max(0,...result.events.filter(event=>event.kind==='clear').map(event=>event.combo||0));
    $('announcer').textContent=fmt(snapshot.score)+'점, '+snapshot.moves+'회 남음. '+(turnCombo>1?turnCombo+'콤보. ':'')+puzzleGoals(snapshot).map(g=>g.label+' '+(g.remaining?fmt(g.remaining)+'개 남음':'완료')).join(', ');
    if(gameEnded()){
      pendingModal=null;
      setHint(mode==='duel'?'15턴의 대결을 마쳤어요!':mode==='daily'?'15번의 도전을 마쳤어요!':snapshot.won?'단계를 클리어했어요!':'다시 도전해 보세요.');
      await wait(motion.matches?100:320);
      if(turnEpoch!==epoch)return;
      busy=false;turnInFlight=false;controls();
      if(mode==='duel'){const won=duel.snapshot().result.outcome==='win';audio.play(won?'win':'collect');if(won){LumiMobile.feedback('win');fx.confetti();}showModal('duel-result');return;}
      if(mode==='daily'){audio.play('win');LumiMobile.feedback('win');fx.confetti();showModal('daily-result');return;}
      if(snapshot.won){audio.play('win');LumiMobile.feedback('win');fx.confetti();if(resultDetails.restored?.length)fx.worldRestore?.(Math.ceil(level/10));buddy('excited','너랑 함께여서 오늘도 행복했어!','clear');}
      else{audio.play('lose');buddy('sleep','조금 쉬었다, 다시 같이 해보자.','lose');}
      showModal(snapshot.won?'win':'lose');
    } else {
      busy=false;turnInFlight=false;controls();
      if(focus&&screen==='play')view.focusAt(focus);
      if(pendingModal){const next=pendingModal;pendingModal=null;showModal(next.type,next.data);}
      else{
        setHint();showSpecialCoach(newSpecial);
        if(snapshot.moves<=3&&snapshot.moves!==lastLowWarning){lastLowWarning=snapshot.moves;if(mode==='duel')toast(snapshot.moves+'턴 남았어요. 점수와 남은 아이템을 확인해요.');else buddy('wink',snapshot.moves+'번 남았어. 남은 목표부터 같이 보자!','danger');}
      }
    }
  }
  function choose(position) {
    if(sessionInterrupted || busy || modalType || gameEnded() || !sessionGuard.canWrite() || !hasTimeToAct())return;
    clearHints({keepGuide:true});dismissSpecialCoach();
    if(selectedItem){if(mode==='duel')useDuelItem(position);else useCultivationItem(position);return;}
    if(mode==='duel'&&duel.snapshot().playerHazards.some(h=>h.r===position.r&&h.c===position.c)){view.select(null);audio.play('invalid');toast('잠긴 칸이에요. 함정 해제 도구나 망치로 해제할 수 있어요.');return;}
    if(!blastMode&&game.blockers?.[position.r]?.[position.c]){view.select(null);audio.play('select');toast(LumiArt.crateDescription(game.blockers[position.r][position.c]),4800);return;}
    if(!blastMode&&['frost','crate'].includes(game.terrain?.[position.r]?.[position.c]?.kind)){view.select(null);audio.play('invalid');LumiMobile.feedback('invalid');toast(game.terrain[position.r][position.c].kind==='crate'?'상자 옆에서 같은 색을 맞추세요.':'이 칸을 포함해 같은 색을 맞추거나 특수 블록을 쓰세요.');return;}
    if(blastMode){
      if(blasts<1)return;
      const before=game.collected.slice();playResult(computePlayAction(()=>{const result=game.blast(position);if(result.valid){if(isCompetition())blasts=game.tools.blast;else blasts--;}return result;}),before,{kind:'blast',position:{...position}});
    } else if(same(view.selected,position)){view.select(null);clearHints();setHint();}
    else if(view.selected && neighbors(view.selected,position))swap(view.selected,position);
    else{view.select(position);audio.play('select');}
  }
  function swap(from,to) {
    if(sessionInterrupted || busy || modalType || gameEnded() || !sessionGuard.canWrite() || !hasTimeToAct())return;
    if(selectedItem){if(mode==='duel')useDuelItem(to);else useCultivationItem(to);return;}
    const before=game.collected.slice();playResult(computePlayAction(()=>mode==='duel'?duel.play(from,to):game.play(from,to)),before,{kind:'swap',from:{...from},to:{...to}});
  }

  function canUseCultivationItem(id){
    if(sessionInterrupted||busy||mode!=='campaign'||screen!=='play'||(!isV2Game()&&!isCompetition())||gameEnded()||!hasTimeToAct())return false;
    return id==='trap-tool'?game.trapTools>0:Boolean(profile.cultivation.items[id]);
  }
  function selectCultivationItem(id){
    if(id&&!canUseCultivationItem(id))return;
    selectedItem=id;blastMode=false;view.select(null);clearHints();dismissSpecialCoach();controls();setHint();
    if(id)audio.play('select');
  }
  function useCultivationItem(position){
    const id=selectedItem;if(!id||!canUseCultivationItem(id)||!sessionGuard.canWrite())return;
    const item=LumiCultivation.ITEMS.find(i=>i.id===id),power=item?LumiRewards.bond(companionXp(item.type,false)).level:1;
    const trial=(isCompetition()?LumiCompetitionEngine:LumiEngineV2).Game.fromState(game.exportState()),result=computePlayAction(()=>trial.useItem(id,power,position));
    if(result.reason==='time-expired')return;
    if(!result.valid){audio.play('invalid');toast(id==='trap-tool'?'자물쇠가 있는 칸을 누르세요.':'이 칸에는 쓸 수 없어요.');return;}
    const before=game.collected.slice();
    if(rankRun?.gameplay==='campaign-v2'){
      const {itemLevels,items}=campaignLoadout();
      if(!ranking.syncLoadout({itemLevels,items})){toast('아이템 기록을 저장하지 못했어요. 저장 공간을 확인해 주세요. 아이템은 그대로예요.',4000);return;}
    }
    if(id!=='trap-tool'){
      const used=LumiCultivation.consumeItem(profile.cultivation,{id});
      if(!used.ok){toast('아이템 수량을 확인해 주세요.');return;}
      profile.cultivation=used.state;
    }
    selectedItem=null;game=trial;playResult(result,before,{kind:'item',itemId:id,itemLevel:power,position:{...position}});
  }

  function campaignLoadout(){
    return {buddyTier:LumiRewards.bond(companionXp(profile.selectedBuddy,false)).level,
      itemLevels:Object.fromEntries(LumiCultivation.ITEMS.map(item=>[item.id,LumiRewards.bond(companionXp(item.type,false)).level])),
      items:Object.fromEntries(LumiCultivation.ITEMS.map(item=>[item.id,profile.cultivation.items[item.id]||0]))};
  }
  function initialCampaignState(state,stage){
    if(LumiCompetitionEngine.isState(state))return JSON.stringify(new LumiCompetitionEngine.Game(LumiCompetitionLevels.forState(state)).exportState())===JSON.stringify(state);
    const pristine=new LumiEngineV2.Game({...LumiLevelsFun[stage-1],buddy:state.buddy,rows:6,cols:6,types:6,requireScore:false,seed:state.seed});
    if(stage===1&&state.seed===LumiFun.INTRO_SEED)LumiFun.decorateIntro(pristine);
    return JSON.stringify(pristine.exportState())===JSON.stringify(state);
  }
  function hasCampaignProgress(){
    if(!storedSession)return false;
    const saved=storedSession,time=profile.playTimes?.campaign;
    if(LumiCompetitionEngine.isState(saved.game)){
      const time=profile.playTimes?.competition;
      return (time?.key==='competition:'+saved.level&&time.elapsedMs>0)||!initialCampaignState(saved.game,saved.level);
    }
    if(saved.shuffles!==2||saved.blasts!==2)return true;
    if(time?.key===saved.cultivationRunId&&time.elapsedMs>0)return true;
    if(playClockContext?.mode==='campaign'&&playClockContext.key===saved.cultivationRunId&&playClock.snapshot().elapsedMs>0)return true;
    try{return !initialCampaignState(saved.game,saved.level);}catch(_){return true;}
  }
  function untouchedCampaign(){
    if((!isV2Game()&&!isCompetition())||mode!=='campaign'||gameEnded()||shuffles!==2||blasts!==2)return false;
    const savedTime=profile.playTimes?.[isCompetition()?'competition':'campaign'];
    if(savedTime?.key===cultivationRunId&&savedTime.elapsedMs>0)return false;
    if(playClockContext?.mode===(isCompetition()?'competition':'campaign')&&playClockContext.key===cultivationRunId&&playClock.snapshot().elapsedMs>0)return false;
    try{return initialCampaignState(game.exportState(),level);}catch(_){return false;}
  }
  async function prepareCampaignRanking({fresh=false}={}){
    if(rankRun||mode!=='campaign'||!isCompetition()||gameEnded())return false;
    if(!ranking.getIdentity())return false;
    if(!fresh&&(game.layoutRevision!==LumiCompetitionLevels.CONTENT_REVISION||!untouchedCampaign())){
      rankStartIssue={code:'LOCAL_CONTINUATION',message:'다음 판부터 순위에 참여해요.'};
      return false;
    }
    const requestedEpoch=epoch,wasBusy=busy,previousGame=game;
    busy=true;pausePlayClock();controls();$('board-wrap').classList.add('board-loading');
    if(screen!=='play'){renderHome();homeMessage('순위 연결 중…');}
    try{
      const run=await ranking.startRun(level,{gameplay:'competition-v1'});
      if(sessionInterrupted||epoch!==requestedEpoch)return false;
      const rankedGame=ranking.createGame(run);
      if(!ranking.bindState(rankedGame.exportState()))throw new Error('랭킹 시작 정보를 기기에 저장하지 못했어요.');
      rankRun=run;game=rankedGame;rankStartIssue=null;
      cultivationRunId='competition:'+level;
      return true;
    }catch(error){
      if(!sessionInterrupted&&epoch===requestedEpoch){
        game=previousGame;rankRun=null;
        rankStartIssue={code:error.code||'RANKING_UNAVAILABLE',message:['RULESET_CHANGED','PREVIOUS_RUN_PENDING'].includes(error.code)?error.message:
          error.code==='STAGE_LOCKED'?'이전 단계까지 완료해야 순위에 오를 수 있어요.':error.code==='QUEUE_FULL'?error.message:'연결이 끊겨 이번 판은 순위에 반영되지 않아요.'};
        if(error.code==='PREVIOUS_RUN_PENDING')pendingModal={type:'ranking-pending',data:{}};
      }
      return false;
    }finally{
      if(epoch===requestedEpoch){busy=wasBusy;$('board-wrap').classList.remove('board-loading');controls();updateRankStatus();}
    }
  }

  async function startGarden(id,restore=null,{silent=false}={}) {
    if(sessionInterrupted||!sessionGuard.canWrite())return;
    pausePlayClock();epoch++;busy=true;turnInFlight=false;modalType=null;pendingModal=null;blastMode=false;
    goalsSignature='';rankSubmission=null;rankStartIssue=null;rankRun=null;selectedItem=null;duel=null;duelOpponentFrame=null;duelNotice='';
    mode='campaign';dailyDay=null;document.body.dataset.v2Mode=mode;
    const loadingEpoch=epoch;$('board-wrap').classList.add('board-loading');
    clearHints();dismissSpecialCoach();clearTimeout(toastTimer);clearTimeout(comboTimer);comboAnimation?.cancel();
    $('combo-display').style.removeProperty('opacity');$('combo-display').style.removeProperty('transform');fx.clear();view.reset();
    newSpecial=null;lastLowWarning=-1;resultDetails={};journeySignature='';$('board-toast').classList.remove('visible');
    const legacy=restore&&!LumiCompetitionEngine.isState(restore.game);
    level=Math.max(1,Math.min(legacy?profile.unlocked:competition.unlocked,Number(id)||1));
    const definition=restore?definitionForState(restore.game,level):LumiCompetitionLevels.get(level);
    if(restore){
      const api=LumiCompetitionEngine.isState(restore.game)?LumiCompetitionEngine:restore.game.version===LumiEngineV2.STATE_VERSION?LumiEngineV2:LumiEngine;
      game=api.Game.fromState(restore.game);maxCombo=restore.maxCombo||0;
      shuffles=isCompetition()?game.tools.shuffle:restore.shuffles;blasts=isCompetition()?game.tools.blast:restore.blasts;
      rankRun=ranking.resumeRun(game.exportState());
    }else{
      const current=ranking.getCurrentRun();
      if(current&&current.gameplay!=='competition-v1')ranking.parkCurrent();
      else if(current&&!silent)ranking.abandonRun();
      game=new LumiCompetitionEngine.Game({...definition,seed:LumiCompetitionLevels.fixedSeed(level)});
      shuffles=game.tools.shuffle;blasts=game.tools.blast;maxCombo=0;
    }
    document.body.dataset.gameplay=isCompetition()?'competition-v1':'legacy';
    cultivationRunId=legacy?restore.cultivationRunId||'campaign:'+level+':'+game.seed:'competition:'+level;
    if(!silent&&!legacy){await prepareCampaignRanking({fresh:!restore});if(sessionInterrupted||loadingEpoch!==epoch)return;}
    beginPlayClock(cultivationRunId,definition,Boolean(restore));journeyRun=legacy?LumiJourney.createRun(level,restore.journey):null;
    view.setChapter?.(1,false,false);
    $('play-avatar').innerHTML=art(profile.selectedBuddy||0,'happy');
    $('stage-title').textContent=level+'단계';
    $('stage-title').dataset.stageSummary=level+'단계 · '+(definition.difficultyLabel||'퍼즐');
    $('stage-title').setAttribute('aria-label',level+'단계');
    $('stage-subtitle').textContent=definition.instruction||definition.subtitle||definition.title||definition.name;
    $('difficulty-badge').textContent=definition.difficultyLabel||'퍼즐';$('difficulty-badge').dataset.difficulty=definition.difficulty||'normal';
    $('chapter-number').textContent=level+'단계';
    $('blast-button').querySelector(':scope > span:last-child').textContent=isCompetition()?'망치':'폭탄';
    $('blast-button').querySelector('use')?.setAttribute('href',isCompetition()?'#i-hammer':'#i-wand');
    rankStage=level;updateRankStatus();setHint();hud(game.snapshot(),true);controls();rememberSession();
    $('board-wrap').classList.remove('board-loading');await view.render(game.snapshot(),'entry');
    if(loadingEpoch!==epoch)return;busy=false;controls();
    if(silent)return;
    if(rankStartIssue&&!['LOCAL_CONTINUATION','STAGE_LOCKED'].includes(rankStartIssue.code))toast(rankStartIssue.message,4500);
    else if(legacy)toast('이 판은 이전 규칙으로 진행해요.',4000);
    
    if(pendingModal){const next=pendingModal;pendingModal=null;showModal(next.type,next.data);}
  }

  // Dialogs are actual game features, not links to placeholder pages.
  function modalButton(text,action,primary=false) {
    const node=document.createElement('button');node.className=primary?'primary-button':'secondary-button';
    node.textContent=text;node.addEventListener('click',()=>{audio.play('button');action();});$('modal-actions').appendChild(node);
  }
  function closeModal({keepPlay=false}={}) {
    if(sessionInterrupted||recoveryBusy||backupBusy||profileBusy)return;
    $('modal-close').hidden=false;$('modal-close').disabled=false;
    if(modalType==='cult-profile'&&!hasNickname()){$('cult-nickname')?.focus();return;}
    const closedType=modalType;
    $('modal-backdrop').hidden=true;modalType=null;
    if(closedType==='ranking')$('modal-content').replaceChildren();
    document.querySelector('.app-shell').inert=false;document.body.style.overflow='';
    document.body.classList.remove('modal-open');
    fx.setPaused(document.hidden);audio.suspend(document.hidden);
    controls();
    if(closedType==='ranking-pending'&&!keepPlay&&!rankRun){rememberSession();setScreen('home');return;}
    if(screen==='ranking'){const content=$('ranking-content');if(content.querySelector('#ranking-results')&&content.dataset.rankingAccount===(ranking.getIdentity()?.id||''))loadRanking(rankRequest);else rankingModal();if(returnFocus?.isConnected&&returnFocus.getClientRects().length)returnFocus.focus({preventScroll:true});else $('ranking-heading')?.focus({preventScroll:true});return;}
    if(screen!=='play'){if(returnFocus?.isConnected&&returnFocus.getClientRects().length)returnFocus.focus({preventScroll:true});else $('v2-heading')?.focus({preventScroll:true});}
    else if(game && (gameEnded()))revealFinishActions();
    else if(returnFocus?.isConnected&&returnFocus.getClientRects().length)returnFocus.focus({preventScroll:true});
    else if(game && !gameEnded())view.focusAt({r:0,c:0});
    
  }
  function revealFinishActions() {
    const expectedEpoch=epoch;
    requestAnimationFrame(()=>{
      if(sessionInterrupted||expectedEpoch!==epoch||screen!=='play'||modalType||busy||!game||!(gameEnded()))return;
      $('finish-dock').scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});
      $('finish-next').focus({preventScroll:true});
    });
  }
  function renderHome(){
    if(screen==='online')return;
    if(screen==='ranking'){if(!modalType)rankingModal();return;}
    if(screen==='garden'&&cultivationController){$('v2-home').classList.remove('simple-home');$('v2-home').dataset.homeView='garden';cultivationController.renderGarden($('v2-home'));return;}
    const active=Boolean(storedSession),next=active?storedSession.level:Math.min(TOTAL,competition.unlocked);
    LumiHome.render($('v2-home'),{profile,level:next,definition:activeDefinition(next),active,resuming:active&&hasCampaignProgress(),busy,ranked:active&&Boolean(ranking.restoreRun(storedSession.game)),identity:ranking.getIdentity()||{nickname:competition.nickname},preview:storedSession?.game,view:screen,chapter:Math.ceil(next/10),act:homeAct});
  }
  function setScreen(next,focus=true,fromOnline=false){
    if(!duelsEnabled&&['duels','online'].includes(next))return;
    if(sessionInterrupted||busy||backupBusy||recoveryBusy)return;
    if(screen==='online'&&next!=='online'&&!fromOnline&&onlineController?.isOpen){onlineController.requestLeave();return;}
    if(screen==='online'&&next!=='online')onlineController?.close();
    const leavingPlay=screen==='play'&&next!=='play';
    if(leavingPlay){selectedItem=null;blastMode=false;view.select(null);setHint();}
    if(screen==='ranking'&&next!=='ranking'){$('ranking-content').replaceChildren();rankRequest++;rankFetch++;}
    screen=next;document.body.dataset.v2Screen=screen;
    const playing=screen==='play',online=screen==='online',rankPage=screen==='ranking';$('v2-home').hidden=playing||online||rankPage;$('v2-ranking').hidden=!rankPage;$('online-screen').hidden=!online;$('v2-nav').hidden=playing||online;$('v2-playfield').hidden=!playing;$('v2-home-back').hidden=!(playing||online);
    $('v2-nav').querySelectorAll('[data-v2-nav]').forEach(b=>{if(b.dataset.v2Nav===(screen==='garden'?'home':screen))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    clearHints();controls();
    if(leavingPlay)persist();
    if(playing){view.measure();if(game){const snap=activeSnapshot();view.render(snap);hud(snap,true);}LumiMobile.fit?.();if(focus&&!modalType)view.focusAt({r:0,c:0});}
    else{fx.clear();fx.fever(false);audio.setFever(false);lastFever=false;document.body.classList.remove('is-fever');renderHome();if(focus)$(screen==='ranking'?'ranking-heading':'v2-heading')?.focus({preventScroll:true});}
    window.scrollTo({top:0,behavior:'auto'});
    $('v2-home').scrollTop=0;$('v2-ranking').scrollTop=0;
  }
  function homeMessage(message){const n=$('v2-home').querySelector('.v2-home-status');if(n)n.textContent=message;}
  function homeAct(action,value){
    if(sessionInterrupted||busy||modalType)return;
    if(!duelsEnabled&&['duels','online-friend','online-random','online-ranking','competition','duel'].includes(action))return;
    unlockAudio();
    if(action==='play'||action==='main')resumeCampaign();
    else if(action==='online-friend')openOnline('friend');
    else if(action==='online-random')openOnline('random');
    else if(action==='online-ranking')openOnline('ranking');
    else if(action==='competition'||action==='duel')showModal('competition');
    else if(action==='attendance')showModal('cult-attendance');
    else if(action==='select-buddy'){
      const type=Number(value);if(!Number.isInteger(type)||type<0||type>=6||!sessionGuard.canWrite())return;
      const previous=profile.selectedBuddy;profile.selectedBuddy=type;
      if(!persist()){profile.selectedBuddy=previous;persist();homeMessage('친구 선택을 저장하지 못했어요. 다시 눌러 주세요.');return;}
      sidebars();renderHome();
      homeMessage(LumiArt.names[type]+' 선택'+(storedSession?' · 진행 중인 판 이후부터 함께해요':''));
      $('v2-home').querySelector('[data-action="select-buddy"][data-buddy="'+type+'"]')?.focus({preventScroll:true});
    }
    else if(['home','duels','ranking','garden','cultivation'].includes(action))setScreen(action==='cultivation'?'garden':action);
    else if(action==='profile')showModal('cult-profile');
    else if(action==='preview')showModal('level',{id:storedSession?.level||Math.min(TOTAL,competition.unlocked),fromHome:true});
    else if(['map','album'].includes(action))showModal(action);
  }
  function openOnline(entry='friend'){
    if(!duelsEnabled||!onlineController)return;
    if(screen==='online'||sessionInterrupted||busy||backupBusy||recoveryBusy)return;
    if(!ranking.getIdentity()&&!(entry==='random'&&LumiCpuDuelTest.enabled()&&hasNickname())){showModal('cult-profile');return;}
    onlineReturnScreen=screen==='ranking'?'ranking':screen==='duels'?'duels':'home';
    if(modalType)closeModal();
    setScreen('online');
    onlineController.open(entry);
  }
  function competitionModal(){
    modalHeader('','컴퓨터와 연습','excited',null);
    $('modal').classList.add('cult-modal','duel-lobby');
    const saved=profile.duel&&LumiDuel.normalize(profile.duel),active=saved&&saved.playerGame.moves>0&&saved.endedReason!=='time';
    $('modal-content').innerHTML='<div class="competition-lobby-mark">'+icon('trophy')+'</div><h2>컴퓨터와 1:1 연습</h2><p>같은 판과 아이템으로 시작해요.<br>15턴이나 2분이 지나면 점수가 높은 쪽이 이겨요.</p><p class="save-note">컴퓨터 차례에는 시간이 멈춰요.</p>';
    if(active){modalButton('대결 이어하기',()=>startDuel(true),true);modalButton('새 대결 시작',()=>showModal('duel-restart'));}
    else modalButton('컴퓨터와 대결하기',()=>startDuel(false),true);
    if(saved&&!active)modalButton('지난 대결 결과 보기',()=>startDuel(true));
  }
  function duelFailure(reason){
    return ({blocked:'잠긴 칸이에요. 함정 해제 도구나 망치로 풀어 주세요.',empty:'이번 대결에서 쓸 아이템을 모두 사용했어요.',
      'no-trap':'덩굴이나 서리가 있는 칸을 골라 주세요. 아이템은 차감되지 않았어요.','invalid-target':'보드 안의 칸을 골라 주세요.',
      'too-late':'방해가 도착할 턴이 남지 않았어요. 점수를 모아 보세요.','shield-active':'방패가 이미 준비돼 있어요.',
      'no-space':'상대 보드에 방해를 놓을 빈자리가 없어요.',finished:'대결을 마쳤어요. 결과를 확인해 주세요.'})[reason]||'같은 색이 3개 이상 이어지도록 두 칸을 바꿔 주세요.';
  }
  const toolName=id=>({'hammer':'망치','trap-tool':'함정 해제','leaf':'십자 제거','drill':'한 줄 제거','prism':'같은 색 제거','bomb':'폭탄','boomerang':'연속 제거','vine':'덩굴','frost':'서리','shield':'방패'})[id]||'도구';
  function duelIcon(id){return LumiDuelView.toolIcon(id);}
  function duelMiniBoard(snapshot,hazards){
    return '<svg viewBox="0 0 120 120" class="duel-mini-board" aria-hidden="true">'+snapshot.board.map((row,r)=>row.map((tile,c)=>{
      const x=c*20+10,y=r*20+10,h=hazards.find(h=>h.r===r&&h.c===c);
      if(!tile)return '<circle cx="'+x+'" cy="'+y+'" r="8" fill="#eff1e6"/>';
      return '<g><circle cx="'+x+'" cy="'+y+'" r="8" fill="'+LumiArt.characters[tile.type].lightColor+'" stroke="'+LumiArt.colors[tile.type]+'" stroke-width="1.6"/><circle cx="'+(x-2.8)+'" cy="'+(y-.5)+'" r=".9" fill="#5a6652"/><circle cx="'+(x+2.8)+'" cy="'+(y-.5)+'" r=".9" fill="#5a6652"/><path d="M'+(x-2)+' '+(y+3)+'q2 2 4 0" fill="none" stroke="#5a6652" stroke-width=".8"/>'+(tile.special?'<circle cx="'+(x+5)+'" cy="'+(y-5)+'" r="3" fill="#f7c96f" stroke="#fff"/>':'')+(h?'<rect x="'+(x-8)+'" y="'+(y-8)+'" width="16" height="16" rx="4" fill="none" stroke="'+(h.kind==='vine'?'#6c8f4c':'#5e9ac3')+'" stroke-width="2.5"/><path d="M'+(x-6)+' '+(y-6)+'l12 12m-12 0 12-12" stroke="'+(h.kind==='vine'?'#86a861':'#7dbadd')+'" stroke-width="1.6"/>':'')+'</g>';
    }).join('')).join('')+'</svg>';
  }

  function renderDuelHUD(){
    const panel=$('duel-panel'),actions=$('duel-actions');if(!panel||!actions)return;
    const active=mode==='duel'&&duel;panel.hidden=!active;actions.hidden=!active;if(!active)return;
    const s=duel.snapshot(),frame=duelOpponentFrame||duel.opponentGame.snapshot(),hazards=frame.duelHazards||s.opponentHazards;
    const pending=s.pending.player[0],outgoing=s.pending.opponent[0];
    const selectedName=selectedItem?toolName(selectedItem):null;
    const warning=pending?(pending.dueTurn>s.turn+1?'한 턴 뒤 ':'이번 행동에 ')+(pending.kind==='vine'?'덩굴':'서리')+' 2칸 도착'+(s.player.shield?' · 방패 준비됨':' · 방패로 대비해요'):selectedName?selectedName+' · 사용할 칸을 골라요':s.playerHazards.length?'잠긴 칸 '+s.playerHazards.length+'개 · 함정 해제 도구나 망치로 해제':outgoing?(outgoing.kind==='vine'?'덩굴':'서리')+' 보냄 · 다음 상대 턴에 도착':'';
    LumiDuelView.render(panel,{key:String(duel.seed),state:s,frame,warning:pending||selectedName?warning:duelNotice||warning,pending:Boolean(pending),busy,miniBoard:duelMiniBoard(frame,hazards),pauseIcon:icon('pause')});
    const item=LumiCultivation.ITEMS.find(i=>i.id===s.player.itemId)||LumiCultivation.ITEMS[s.player.type],locked=sessionInterrupted||storageNotice||busy||Boolean(modalType)||s.finished;
    const actionSignature=JSON.stringify([s.player.supplies,s.player.shield,selectedItem,locked,s.remainingTurns]);
    if(actions.dataset.signature!==actionSignature){
      actions.dataset.signature=actionSignature;
      const button=(id,label,shortLabel,tip,action)=>'<button type="button" class="duel-item '+(selectedItem===id?'is-selected':'')+'" data-duel-action="'+action+'" '+(action==='attack'?'data-duel-attack="'+id+'" ':'')+'data-item="'+id+'" '+(locked||!s.player.supplies[id]||id==='shield'&&s.player.shield||['vine','frost'].includes(id)&&s.remainingTurns<=1?'disabled':'')+' title="'+esc(label+' · '+tip)+'" aria-label="'+esc(label)+', '+s.player.supplies[id]+'개, '+esc(tip)+', 1턴 사용" '+(action==='item'?'aria-pressed="'+(selectedItem===id)+'"':'')+'>'+duelIcon(id)+'<strong>'+esc(shortLabel)+'</strong><b class="duel-stock" aria-hidden="true">'+s.player.supplies[id]+'</b></button>';
      actions.innerHTML='<div class="duel-tools-heading"><strong>'+esc(selectedName?selectedName+' · 칸 선택':'대결 아이템')+'</strong><span>'+(selectedItem?'다시 눌러 취소':'한 번에 1턴')+'</span></div><div class="duel-tool-grid">'+button(item.id,toolName(item.id),toolName(item.id),'한 칸 제거','item')+button('trap-tool','함정 해제','해제','잠긴 한 칸 해제','item')+button('shield','방패','방패','방해 한 번 막기','attack')+button('vine','덩굴 보내기','덩굴','상대 두 칸 잠금','attack')+button('frost','서리 보내기','서리','두 턴 동안 잠금','attack')+'<button type="button" class="duel-item duel-pass" data-duel-action="pass" data-duel-pass '+(locked?'disabled':'')+' title="턴 넘기기 · 서리가 녹길 기다려요" aria-label="턴 넘기기, 점수 없이 1턴 사용">'+'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m5 5 9 7-9 7V5Zm13 0v14"/></svg><strong>턴 넘기기</strong></button></div>';
    }
  }
  function canActInDuel(){return mode==='duel'&&duel&&!duel.finished&&!sessionInterrupted&&!busy&&!modalType&&screen==='play'&&sessionGuard.canWrite()&&hasTimeToAct();}
  function selectDuelItem(id){
    if(!canActInDuel()||id&&!duel.snapshot().player.supplies[id])return;
    selectedItem=selectedItem===id?null:id;blastMode=false;view.select(null);clearHints();dismissSpecialCoach();controls();setHint();audio.play('select');
    if(selectedItem)view.focusAt({r:0,c:0});
  }
  function useDuelItem(target){
    if(!canActInDuel()||!selectedItem)return;
    const before=game.collected.slice(),result=computePlayAction(()=>duel.useItem(selectedItem,target));
    if(result.valid)selectedItem=null;playResult(result,before);
  }
  function performDuelAction(action,id){
    if(!canActInDuel())return;
    if(action==='item'||action==='cancel'){selectDuelItem(action==='cancel'?null:id);return;}
    const before=game.collected.slice(),result=computePlayAction(()=>action==='attack'?duel.attack(id):duel.pass());
    if(result.valid)selectedItem=null;playResult(result,before);
  }
  async function startDuel(resume=false){
    if(!duelsEnabled)return;
    if(sessionInterrupted||busy||backupBusy||recoveryBusy||!sessionGuard.canWrite())return;
    let next;
    try{next=resume?LumiDuel.fromState(profile.duel):LumiDuel.create({type:0,opponentType:0});}
    catch{toast('저장된 대결을 읽을 수 없어요. 새 대결을 시작해 주세요.');return;}
    const previous=profile.duel;profile.duel=next.exportState();
    if(!persist()){
      profile.duel=previous;persist();
      // Also replace Progress's retry snapshot with the rolled-back profile.
      let notice=$('duel-start-status');
      if(!notice){notice=document.createElement('p');notice.id='duel-start-status';notice.className='cult-note';notice.setAttribute('role','status');$('modal-content').appendChild(notice);}
      notice.textContent='대결 시작을 저장하지 못했어요. 기존 기록을 유지했으니 다시 시도해 주세요.';
      return;
    }
    detachPlayClock();closeModal();setScreen('play',false);epoch++;busy=true;turnInFlight=false;pendingModal=null;modalType=null;selectedItem=null;blastMode=false;
    clearHints();dismissSpecialCoach();clearTimeout(comboTimer);clearTimeout(toastTimer);comboAnimation?.cancel();companionAnimation?.cancel();cancelAnimationFrame(scoreAnimation);fx.clear();view.reset();
    $('combo-display').style.removeProperty('opacity');$('combo-display').style.removeProperty('transform');$('board-toast').classList.remove('visible');$('board-wrap').classList.remove('board-loading');
    pausePlayClock();
    mode='duel';dailyDay=null;duelNotice='';duel=next;game=duel.playerGame;beginPlayClock(String(duel.seed));duelOpponentFrame={...duel.opponentGame.snapshot(),duelHazards:duel.snapshot().opponentHazards};
    document.body.dataset.v2Mode=mode;document.body.dataset.gameplay='duel';rankRun=null;rankSubmission=null;rankStartIssue=null;journeyRun=null;cultivationRunId=null;shuffles=0;blasts=0;maxCombo=game.combo;
    goalsSignature='';shownScore=0;scoreTarget=-1;companionSignature='';resultDetails={duel:duel.snapshot().result,persisted:true};lastLowWarning=-1;
    $('stage-title').textContent='컴퓨터 연습';$('stage-title').dataset.stageSummary='COMPUTER MATCH · 15 TURNS';$('stage-title').setAttribute('aria-label','컴퓨터와 15턴 대결');
    $('stage-subtitle').textContent='교환과 아이템은 한 번에 1턴씩 써요.';$('chapter-number').textContent='COMPUTER MATCH';$('difficulty-badge').textContent='연습';$('difficulty-badge').dataset.difficulty='normal';
    updateRankStatus();hud(activeSnapshot(),true);controls();setHint();rememberSession();
    const startEpoch=epoch;await view.render(activeSnapshot(),'entry');if(startEpoch!==epoch)return;
    busy=false;controls();view.measure();LumiMobile.fit?.();
    if(duel.finished)showModal('duel-result');else{view.focusAt({r:0,c:0});}
  }
  function duelRulesModal(){
    modalHeader('컴퓨터 연습','대결 방법','idle',null);
    $('modal-content').innerHTML='<div class="competition-help"><p><strong>교환·도구·공격은 각각 1턴</strong><br>15턴 또는 2분 뒤 점수가 높으면 승리해요. 컴퓨터 행동과 연출·일시정지 중에는 시간이 멈춰요.</p><p><strong>망치 2 · 함정 해제 4</strong><br>망치는 한 칸을 없애고, 해제 도구는 덩굴이나 서리를 풀어요.</p><p><strong>덩굴 2 · 서리 1 · 방패 1</strong><br>상대 두 칸을 잠그거나 공격 한 번을 막아요. 서리는 두 턴 뒤 녹아요. 공격 예고를 확인하고 대비하세요.</p></div>';
    modalButton('돌아가기',closeModal,true);
  }
  function duelResultModal(){
    if(!duel?.finished){competitionModal();return;}
    const s=duel.snapshot(),r=s.result,won=r.outcome==='win';
    modalHeader('컴퓨터 연습 · 결과',won?'승리!':r.outcome==='draw'?'무승부':'패배','idle',null);$('modal').classList.add('duel-result','result-modal');
    $('modal-content').innerHTML='<div class="duel-result-scores"><div><small>나</small><strong>'+fmt(r.playerScore)+'</strong></div><span>VS</span><div><small>컴퓨터</small><strong>'+fmt(r.opponentScore)+'</strong></div></div><p class="duel-result-gap">'+(s.endedReason==='time'?'시간 종료 · ':'')+(r.outcome==='draw'?'동점':fmt(Math.abs(r.playerScore-r.opponentScore))+'점 차이')+'</p><p id="duel-save-status" role="status">'+(resultDetails.persisted===false?'대결 기록을 아직 저장하지 못했어요.':'')+'</p>';
    modalButton('한 판 더',()=>startDuel(false),true);modalButton('홈으로 돌아가기',goHome);modalButton('대결 방법 보기',()=>showModal('duel-rules'));
    if(resultDetails.persisted===false)modalButton('다시 저장',()=>{resultDetails.persisted=rememberSession();$('duel-save-status').textContent=resultDetails.persisted?'':'아직 저장하지 못했어요.';});
  }
  function openGarden(id) { if(storageNotice)return;detachPlayClock();closeModal();setScreen('play',false);startGarden(id).then(()=>{if(!modalType&&screen==='play')view.focusAt({r:0,c:0});}); }
  async function resumeCampaign(){
    if(sessionInterrupted||busy||backupBusy||recoveryBusy||storageNotice||!sessionGuard.canWrite())return;
    const sameRun=isCompetition()&&game&&!gameEnded()&&storedSession?.level===level;
    if(!sameRun)detachPlayClock();
    closeModal();
    if(sameRun){
      const changed=await prepareCampaignRanking();
      if(sessionInterrupted)return;
      if(changed){beginPlayClock(cultivationRunId);rememberSession();}
      setScreen('play');
      if(rankStartIssue&&!['LOCAL_CONTINUATION','STAGE_LOCKED'].includes(rankStartIssue.code))toast(rankStartIssue.message,4500);
      if(pendingModal){const next=pendingModal;pendingModal=null;showModal(next.type,next.data);}
      return;
    }
    const restore=storedSession;setScreen('play',false);
    await startGarden(restore?.level||competition.unlocked,restore);
    if(!modalType&&screen==='play')view.focusAt({r:0,c:0});
  }
  function openDaily(){
    if(sessionInterrupted||busy||backupBusy||recoveryBusy||!profile.stars[0]||!sessionGuard.canWrite())return;
    const next=LumiFun.begin(profile.daily);
    if(!next.ok){showModal('daily-info');return;}
    const previous=profile.daily;profile.daily=next.state;
    if(!persist()){profile.daily=previous;persist();const node=$('daily-notice');if(node)node.textContent='도전 시작을 저장하지 못했어요. 저장 공간을 확인해 주세요.';return;}
    detachPlayClock();closeModal();setScreen('play',false);startGarden(storedSession?.level||profile.unlocked,null,{daily:next}).then(()=>{if(!modalType&&screen==='play')view.focusAt({r:0,c:0});});
  }
  function dailyMedals(count){return '<div class="daily-medals" aria-label="메달 '+count+'개">'+['동','은','금'].map((label,i)=>'<span class="'+(i<count?'earned':'')+'">'+icon('star')+'<small>'+label+'</small></span>').join('')+'</div>';}
  function dailyInfoModal(){
    const info=LumiFun.overview(profile.daily),day=info.active?.day||info.day,record=LumiFun.overview(profile.daily,day),theme=LumiFun.definition(day);
    const otherDay=day!==info.day,label=otherDay?day.slice(5).replace('-','/'):'오늘';
    modalHeader('DAILY SUNPATCH · '+day.slice(5),'매일 15턴 햇살 도전','excited',null);
    $('modal').classList.add('daily-modal');
    const badges=LumiFun.milestones.map(m=>'<span class="'+(info.days>=m.days?'earned':'')+'">'+icon(info.days>=m.days?'star':'lock')+'<strong>'+esc(m.title)+'</strong><small>'+m.days+'일</small></span>').join('');
    $('modal-content').innerHTML='<div class="daily-theme"><span>'+icon('spark')+'</span><div><strong>'+esc(theme.title)+'</strong><p>'+esc(theme.subtitle)+'</p></div></div><p class="daily-rules">15턴 · 하루 3회 · 고정 친구 Lv.1 · 부스터 없음<br>같은 날짜에는 같은 보드로 최고 점수에 도전해요.</p>'+dailyMedals(record.medal)+
      '<div class="daily-stat"><div><small>'+label+' 최고 점수</small><strong id="daily-record-best" data-day="'+day+'">'+fmt(record.entry.best)+'</strong></div><div><small>'+label+' 남은 도전</small><strong id="daily-record-attempts" data-day="'+day+'">'+record.remaining+' / 3</strong></div><div><small>전체 최고 기록</small><strong>'+fmt(info.best)+'</strong></div></div>'+
      (otherDay?'<p class="daily-date-note">진행 중인 판은 '+esc(label)+' 기록으로 이어집니다.<br><span id="daily-today-attempts" data-day="'+info.day+'">오늘 새 도전 '+info.remaining+'회</span>는 이 판을 마친 뒤 시작할 수 있어요.</p>':'')+
      '<div class="daily-badge-heading"><strong>햇살 도전 칭호</strong><small>완주한 날짜 '+info.days+'일</small></div><div class="daily-badges">'+badges+'</div>'+
      (info.nextBadge?'<p class="daily-next-badge">'+esc(info.nextBadge.title)+'까지 '+(info.nextBadge.days-info.days)+'일 · 연속 접속이 아니어도 쌓여요.</p>':'')+
      '<p class="save-note">한국 시간 자정에 새 도전이 열려요. 진행 중인 판은 시작한 날짜로 기록합니다. 기록과 칭호는 이 기기에만 저장되며 온라인 순위에 등록되지 않습니다.</p><p id="daily-notice" role="status">'+(!info.eligible?'기기의 날짜가 이전으로 설정되어 있어요.':!info.remaining&&!info.active?'오늘의 도전을 모두 사용했어요. 내일 새로운 보드에서 만나요!':'')+'</p>';
    if(info.active||info.remaining)modalButton(info.active?'진행 중인 도전 이어하기':'오늘의 도전 시작',openDaily,true);
    modalButton('햇살밭으로 돌아가기',goHome,!info.active&&!info.remaining);
  }
  function dailyResultModal(){
    const r=resultDetails.daily,info=LumiFun.overview(profile.daily),day=r?.day||dailyDay,record=LumiFun.overview(profile.daily,day);
    const otherDay=day!==info.day,label=otherDay?day.slice(5).replace('-','/'):'오늘';
    modalHeader('DAILY SUNPATCH · '+day.slice(5),r?.newBest?'새로운 최고 기록!':'도전을 마쳤어요','excited',null);
    $('modal').classList.add('result-modal','daily-modal');
    $('modal-content').innerHTML=dailyMedals(LumiFun.medal(game.score))+'<div class="result-score">'+fmt(game.score)+'</div><span class="result-caption">'+label+'에 시작한 15턴의 기록</span>'+
      '<div class="daily-stat"><div><small>'+label+' 최고</small><strong id="daily-record-best" data-day="'+day+'">'+fmt(r?.best??record.entry.best)+'</strong></div><div><small>최대 콤보</small><strong>×'+maxCombo+'</strong></div><div><small>'+label+' 남은 도전</small><strong id="daily-record-attempts" data-day="'+day+'">'+record.remaining+' / 3</strong></div></div>'+
      (otherDay?'<p class="daily-date-note" id="daily-today-attempts" data-day="'+info.day+'">오늘의 새 퍼즐 · '+info.remaining+'회 도전할 수 있어요.</p>':'')+
      (r?.first?'<p class="daily-award">'+icon('check')+label+'의 완주 도장 획득!</p>':'')+
      (r?.newBest&&r.previous>0?'<p class="daily-improvement">이전 최고보다 '+fmt(r.score-r.previous)+'점 더 모았어요.</p>':'')+
      '<p id="v2-result-save" class="v2-result-save" role="status">'+(resultDetails.persisted===false?'기록 저장 실패 · 다시 저장하세요.':'')+'</p><p class="save-note">메인게임의 별·캐릭터 성장과 분리된 기록이에요.</p>';
    if(info.remaining)modalButton(otherDay?'오늘의 새 도전':'한 번 더 도전',openDaily,true);
    else modalButton('햇살밭으로 돌아가기',goHome,true);
    if(resultDetails.persisted===false)modalButton('기록 다시 저장',()=>{$('v2-result-save').textContent=persist()?'':'아직 저장하지 못했어요.';});
    modalButton('도전 기록 보기',()=>showModal('daily-info'));
    if(info.remaining)modalButton('홈으로 돌아가기',goHome);
  }
  function goHome(){
    if(sessionInterrupted||backupBusy||recoveryBusy||busy&&!turnInFlight)return;
    if(screen==='home'&&!modalType)return;
    if(turnInFlight){
      // Model/reward commit is synchronous before the first animation await.
      // Cancel presentation only; late callbacks are invalidated by both epochs.
      epoch++;turnInFlight=false;busy=false;pendingModal=null;blastMode=false;
      clearHints();dismissSpecialCoach();clearTimeout(comboTimer);clearTimeout(buddyTimer);clearTimeout(toastTimer);duelNotice='';
      comboAnimation?.cancel();companionAnimation?.cancel();cancelAnimationFrame(scoreAnimation);
      $('combo-display').style.removeProperty('opacity');$('combo-display').style.removeProperty('transform');
      $('board-toast').classList.remove('visible');reactionUntil=0;reactionPriority=0;companionSignature='';view.reset();
      fx.clear();audio.stopEffects?.();LumiMobile.stopFeedback?.();
    }
    selectedItem=null;
    if(modalType)closeModal();rememberSession();setScreen('home');
  }
  const nickname=()=>String(ranking.getIdentity()?.nickname||competition.nickname||'').trim();
  const hasNickname=()=>Array.from(nickname()).length>=2;
  function syncNickname(){
    const name=nickname();
    $('play-name').textContent=name;
    $('play-player').hidden=!name||!isCompetition();
    if(ranking.getIdentity()?.nickname&&name!==competition.nickname){competition.nickname=name;competition.onboarded=true;persist();}
  }
  function profileModal(){
    $('modal-close').hidden=!hasNickname();
    modalHeader('',ranking.getIdentity()?'닉네임 변경':'닉네임 설정','idle',null);$('modal').classList.add('nickname-modal');
    const name=nickname()||ranking.getPendingRegistration()?.nickname||'';
    $('modal-content').innerHTML='<form id="competition-profile-form" novalidate><label class="vp-name-limit" for="cult-nickname">닉네임은 2~16자까지 입력할 수 있어요.</label><input id="cult-nickname" name="nickname" autocomplete="off" spellcheck="false" value="'+esc(name)+'" placeholder="2~16자 입력" aria-label="닉네임 (2~16자)" aria-describedby="profile-status"><p id="profile-status" role="status"></p><button type="submit" data-cult-action="finish-profile" class="primary-button">'+(ranking.getIdentity()?'저장':'닉네임 등록')+'</button></form><p class="save-note">순위와 대결에 표시되는 이름이에요.</p>';
    $('competition-profile-form').addEventListener('submit',event=>{event.preventDefault();finishProfile(false);});
    $('cult-nickname').addEventListener('keydown',event=>{if(event.key==='Enter'&&(event.isComposing||event.keyCode===229))event.preventDefault();});
    $('cult-nickname').addEventListener('focus',fitProfileControls);
    if(!ranking.getIdentity())modalButton('오프라인으로 시작',()=>finishProfile(true));
  }
  function fitProfileControls(){
    requestAnimationFrame(()=>{
      const modal=$('modal'),input=document.activeElement;
      if(!modalType||!modal.contains(input)||!input.matches('input,select,textarea')||!input.getClientRects().length)return;
      const frame=modal.getBoundingClientRect(),viewport=window.visualViewport;
      const top=Math.max(frame.top,viewport?.offsetTop||0)+12;
      const bottom=Math.min(frame.bottom,(viewport?.offsetTop||0)+(viewport?.height||window.innerHeight))-12;
      const field=input.getBoundingClientRect();
      if(field.bottom>bottom)modal.scrollTop+=field.bottom-bottom;
      else if(field.top<top)modal.scrollTop-=top-field.top;
      if(modalType==='cult-profile'&&input===$('cult-nickname')){
        const submit=$('competition-profile-form')?.querySelector('[type="submit"]');
        if(!submit)return;
        const placed=input.getBoundingClientRect(),button=submit.getBoundingClientRect();
        const below=button.bottom-bottom,room=placed.top-top;
        if(below>0&&room>0)modal.scrollTop+=Math.min(below,room);
      }
    });
  }
  $('modal').addEventListener('focusin',fitProfileControls);
  window.addEventListener('resize',fitProfileControls,{passive:true});
  window.visualViewport?.addEventListener('resize',fitProfileControls,{passive:true});
  window.visualViewport?.addEventListener('scroll',fitProfileControls,{passive:true});
  async function finishProfile(localOnly){
    if(profileBusy||sessionInterrupted)return;
    const input=$('cult-nickname'),status=$('profile-status');if(!input||!status)return;
    const name=input.value.normalize('NFKC').trim().replace(/ +/g,' '),length=Array.from(name).length;
    if(length<2||length>16||!/^[\p{L}\p{N}][\p{L}\p{N} _.-]*[\p{L}\p{N}]$/u.test(name)){
      status.textContent='닉네임은 2~16자예요. 처음과 끝은 글자나 숫자로 입력해 주세요.';input.setAttribute('aria-invalid','true');input.focus();return;
    }
    profileBusy=true;input.removeAttribute('aria-invalid');
    const buttons=[...$('modal').querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);input.readOnly=true;
    status.textContent=localOnly?'저장 중…':'닉네임 확인 중…';
    try{
      if(!localOnly){if(ranking.getIdentity())await ranking.setNickname(name);else await ranking.register(name);}
      competition.nickname=ranking.getIdentity()?.nickname||name;competition.onboarded=true;
      if(!persist())throw Error('기기에 저장하지 못했어요. 저장 공간을 확인한 뒤 다시 눌러 주세요.');
      profileBusy=false;closeModal();renderHome();updateRankStatus();
    }catch(error){status.textContent=error.code==='NICKNAME_TAKEN'?'이미 사용 중인 닉네임이에요. 다른 이름을 입력해 주세요.':error.message||'연결할 수 없어요. 다시 시도해 주세요.';}
    finally{profileBusy=false;input.readOnly=false;buttons.forEach(b=>{if(b.isConnected)b.disabled=false;});if(input.isConnected&&modalType==='cult-profile')input.focus({preventScroll:true});}
  }
  function modalHeader(eyebrow,title,mood='idle',type=null) {
    $('modal-eyebrow').textContent=eyebrow;$('modal-title').textContent=title;
    $('modal-art').innerHTML=type===null?'':art(type,mood);
  }
  function showModal(type,data={}) {
    if(!duelsEnabled&&['competition','duel-rules','duel-result','duel-restart'].includes(type))return;
    if(sessionInterrupted||recoveryBusy||backupBusy)return;
    if(busy){pendingModal={type,data};return;}
    if(type==='ranking'&&screen==='ranking'){if(modalType)closeModal();else rankingModal();return;}
    const wasOpen=Boolean(modalType);
    if(!wasOpen)returnFocus=document.activeElement;
    clearHints();dismissSpecialCoach();modalType=type;view.select(null);blastMode=false;selectedItem=null;controls();
    if($('play-hint').dataset?.targeting!==undefined)setHint();
    $('modal').className='modal';$('modal').dataset.sheet=type;$('modal-content').replaceChildren();$('modal-actions').replaceChildren();$('modal-close').hidden=false;$('modal-close').disabled=false;
    $('modal-art').style.display='';$('modal-art').innerHTML='';
    if(type==='cult-profile')profileModal();
    else if(type==='competition')competitionModal();
    else if(type==='duel-rules')duelRulesModal();
    else if(type==='duel-result')duelResultModal();
    else if(type==='duel-restart'){
      modalHeader('','새 대결을 시작할까요?','wink',null);
      $('modal-content').innerHTML='<p>진행 중인 대결이 끝나고 15턴으로 다시 시작해요.</p>';
      modalButton('새 대결 시작',()=>startDuel(false),true);modalButton('대결 이어하기',()=>startDuel(true));
    }
    else if(type==='daily-info')dailyInfoModal();
    else if(type==='daily-result')dailyResultModal();
    else if(type==='help') helpModal();
    else if(type==='goals') goalsModal();
    else if(type==='score-info') scoreInfoModal();
    else if(type==='pause') {
      $('modal').classList.add('pause-modal');
      modalHeader('','일시 정지','sleep',null);
      $('modal-content').innerHTML='<p class="pause-summary">'+(mode==='duel'?'컴퓨터 대결 · '+duel.snapshot().remainingTurns+'턴 남음':mode==='daily'?'오늘의 도전 · '+game.moves+'턴 남음':level+'단계 · '+LumiPlayStatus.formatDuration(timeStatus().remainingMs,{countdown:true})+' · 교환 '+game.moves+'회 남음')+'</p>'+(storageNotice?'<p class="save-note" role="alert">저장하지 못했어요. 저장 공간을 확인해 주세요.</p>':'');
      modalButton('이어서 하기',closeModal,true);
      modalButton('홈으로 돌아가기',goHome);
      modalButton('소리·진동 설정',()=>showModal('settings'));
      modalButton('게임 방법',()=>showModal(mode==='duel'?'duel-rules':'help'));
      if(mode==='campaign'){
        modalButton('점수 안내',()=>showModal('score-info'));
              }
      if(mode==='campaign')modalButton('다시 시작',()=>showModal('restart'));
      else if(mode==='duel')modalButton('새 대결 시작',()=>showModal('duel-restart'));
      else modalButton('오늘의 도전 규칙',()=>showModal('daily-info'));
      audio.suspend(true);
    }
    else if(type==='restart') {
      modalHeader('','처음부터 다시 할까요?','wink');
      $('modal-content').innerHTML='<p>이번 판의 진행 상황이 초기화돼요.<br>완료한 단계와 최고 기록은 유지돼요.</p>';
      modalButton('다시 시작',()=>openGarden(level),true);modalButton('이어서 하기',closeModal);
    }
    else if(type==='win' || type==='lose') resultModal(type==='win');
    else if(type==='map') mapModal(data.chapter);
    else if(type==='ranking') rankingModal();
    else if(type==='ranking-recovery') rankingRecoveryModal();
    else if(type==='ranking-pending') rankingPendingModal();
    else if(type==='level') levelModal(data.id,data.fromHome===true);
    else if(type==='album') albumModal();
    else if(type==='character') characterModal(data.type);
    else if(type==='storybook') storybookModal();
    else if(type==='story') storyModal(data);
    else if(type==='promise') promiseModal(data.level||level);
    else if(type==='journal') journalModal(data.chapter||Math.ceil(level/10));
    else if(type==='relations') relationsModal(data.type);
    else if(type==='world-guide') worldGuideModal();
    else if(type==='settings') settingsModal();
    else if(type==='more') moreModal();
    else if(type==='backup-export'||type==='backup-import') backupModal(type);
    $('modal-backdrop').hidden=false;
    $('modal').scrollTop=0;
    $('modal-content').scrollTop=0;
    document.querySelector('.app-shell').inert=true;document.body.style.overflow='hidden';document.body.classList.add('modal-open');
    if(type!=='win'&&type!=='daily-result'&&type!=='duel-result')fx.setPaused(true);else fx.setPaused(false);
    requestAnimationFrame(()=>{
      if(sessionInterrupted||modalType!==type)return;
      const memory=type==='character'&&Number.isInteger(data.memoryTier)?$('memory-'+data.type+'-'+data.memoryTier):null;
      if(memory){
        memory.open=true;memory.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});
        memory.querySelector('summary').focus({preventScroll:true});
      }else (['goals','help','lose'].includes(type)?$('modal-close'):type==='cult-profile'?$('cult-nickname'):type==='map'?$('modal-content').querySelector('[data-level]:not([disabled])'):($('modal-actions').querySelector('button')||$('modal-close')))?.focus({preventScroll:true});
    });
  }
  function rankingPendingModal(){
    modalHeader('','이전 기록 전송 대기 중','idle',null);
    $('modal-content').innerHTML='<p>이전 단계 기록을 보내야 다음 단계도 순위에 반영돼요.</p><p class="save-note">오프라인으로 시작하면 이번 판은 순위에서 제외돼요.</p>';
    modalButton('다시 연결',()=>openGarden(level),true);
    modalButton('오프라인으로 시작',()=>{rankStartIssue={code:'LOCAL_SELECTED',message:'이번 판은 순위에서 제외돼요.'};closeModal({keepPlay:true});updateRankStatus();});
    modalButton('홈으로 돌아가기',goHome);
  }
  function updateRankStatus() {
    syncNickname();
    if(mode==='duel'){$('rank-mode').textContent='컴퓨터 대결';$('rank-mode').classList.remove('connected');$('rank-mode').setAttribute('aria-label','컴퓨터와 겨루는 턴제 대결, 규칙 보기');return;}
    if(mode==='daily'){$('rank-mode').textContent='일일 도전';$('rank-mode').classList.remove('connected');$('rank-mode').setAttribute('aria-label','기기 내 일일 도전 기록 보기');return;}
    const active=Boolean(rankRun);
    const recovery=ranking.getRecoveryState();
    $('rank-mode').textContent=recovery.required?'계정 확인 필요':active?(['campaign-v2','competition-v1'].includes(rankRun.gameplay)?'순위':'이전 온라인 판'):rankStartIssue?.code==='RULESET_CHANGED'?'업데이트 필요':ranking.pendingCount?'전송 대기 '+ranking.pendingCount:'오프라인';
    if(!recovery.required&&!ranking.pendingCount&&rankStartIssue?.code!=='RULESET_CHANGED'){
      $('rank-mode').innerHTML=icon('trophy');
      $('rank-mode').setAttribute('title','순위 보기');
    }
    $('rank-mode').classList.toggle('connected',active);
    $('rank-mode').setAttribute('aria-label',active?(['campaign-v2','competition-v1'].includes(rankRun.gameplay)?'주간·월간 순위 보기':'이전 게임 순위 보기'):rankStartIssue?.message||'내 순위 보기');
    if($('rank-mode').querySelector('svg'))$('rank-mode').setAttribute('aria-label','순위 보기');
    $('header-ranking').classList.toggle('has-pending',ranking.pendingCount>0);
  }
  function updateResultRanking() {
    const panel=$('result-ranking');
    if(!panel)return;
    const state=rankSubmission?.status||'local';
    panel.dataset.state=state;
    panel.setAttribute('role','status');
    let content='';
    if(state==='verified'){
      const r=rankSubmission.result,ranks=[];
      if(r?.weeklyCampaignRank)ranks.push('주간 '+fmt(r.weeklyCampaignRank)+'위');
      if(r?.monthlyCampaignRank)ranks.push('월간 '+fmt(r.monthlyCampaignRank)+'위');
      if(ranks.length)content=icon('trophy')+'<strong>'+ranks.join(' · ')+'</strong>';
    }else if(state==='sending'){
      content='<span class="mini-spinner"></span><strong>순위 확인 중…</strong>';
    }else if(state==='queued'){
      content=icon('trophy')+'<strong>연결되면 순위에 반영해요.</strong>';
    }else if(state==='error'){
      content=icon('help')+'<div><strong>순위에 반영하지 못했어요.</strong>'+(rankSubmission.error?.message?'<small>'+esc(rankSubmission.error.message)+'</small>':'')+'</div>';
    }
    panel.innerHTML=content;
    panel.hidden=!content;
  }
  async function retryRankings() {
    if(sessionInterrupted||!ranking.pendingCount||rankRetry)return;
    try {
      rankRetry=ranking.flushPending();
      const reply=await rankRetry;
      if(sessionInterrupted)return;
      updateRankStatus();
      if(reply.authRequired&&rankingVisible()){loadRanking(rankRequest);return;}
      if(reply.submitted.length){
        for(const result of reply.submitted)syncRewards(result);
        const current=reply.submitted.find(result=>result.runId===rankRun?.runId);
        if(current){rankSubmission={status:'verified',result:current};updateResultRanking();updateFriendshipResult();}
        
        if(rankingVisible())loadRanking(rankRequest);
      }
    } catch(_) {} finally {rankRetry=null;}
  }
  function rankRow(entry,own=false){
    if(!entry)return '';
    const current=rankGameplay==='competition-v1';
    return '<li class="rank-row '+(own||entry.isYou?'is-you':'')+'"><span class="rank-position">'+entry.rank+'</span><span class="rank-person"><strong>'+esc(entry.nickname)+(entry.isYou?'<i>나</i>':'')+'</strong><small>'+(rankScope==='campaign'?(current?'최고 '+entry.highestLevel+'단계':entry.completedStages+'단계 완료'):'최고 점수')+'</small></span><strong class="rank-points">'+fmt(entry.score)+'<small>점</small></strong></li>';
  }
  function renderCompetition(result){
    const own=result.own,rival=result.rival,card=$('ranking-competition'),current=rankGameplay==='competition-v1';
    card.dataset.state=own?(rival?'chasing':'leader'):'unranked';
    const next=!own?(rankGameplay==='competition-v1'?(rankScope==='stage'?rankStage+'단계를 완료하면 순위에 올라요.':'한 단계를 완료하면 순위에 올라요.'):'이 기간에 등록한 기록이 없어요.'):
      own.rank===1||!rival?'':rival.rank===own.rank?'동점 상대를 앞서려면 '+fmt(result.pointsToOvertake||0)+'점 더':
      current&&rankScope==='campaign'&&rival.highestLevel!==own.highestLevel?'다음 순위 · '+rival.highestLevel+'단계':'다음 순위까지 '+fmt(result.pointsToOvertake||0)+'점';
    const score=own?'<div class="competition-score"><span>'+(current&&rankScope==='campaign'?'최고 '+own.highestLevel+'단계':rankScope==='stage'?'최고 점수':'합산 점수')+'</span><strong>'+fmt(own.score)+'<small>점</small></strong></div>':'';
    const place=own?.rank===1?'<div class="competition-top is-first"><svg class="icon" aria-hidden="true"><use href="#i-trophy"/></svg><p class="competition-rival">현재 1위예요.</p></div>':'<div class="competition-top"><span>내 순위</span><b>'+(own?fmt(own.rank)+'<small>위</small>':'—')+'</b></div>';
    card.innerHTML=place+score+(next?'<p class="competition-rival">'+next+'</p>':'');
  }
  function renderWeekly(){const panel=$('weekly-panel');if(panel){panel.hidden=true;panel.replaceChildren();}}
  async function claimWeeklyGift(goalId,weekKey) {
    if(claimBusy)return;claimBusy=true;const request=rankRequest,type=weeklyRecipient;renderWeekly();
    try{
      const response=await ranking.claimWeekly(goalId,type,weekKey);syncRewards(response);
      if(!rankingVisible()||request!==rankRequest)return;
      renderWeekly();const recipient=response.claim.buddyType;
      $('weekly-status').textContent=response.claimedNow?LumiArt.names[recipient]+'에게 온라인 친밀도 XP 선물을 전했어요.':'이미 '+LumiArt.names[recipient]+'에게 전달한 선물이에요.';
      audio.play('collect');pulse($('weekly-panel'));
    }catch(error){if(rankingVisible()&&request===rankRequest&&$('weekly-status')){$('weekly-status').textContent=error.message||'연결 후 다시 받아주세요. 선물은 중복 지급되지 않아요.';if(ranking.getRecoveryState().required)loadRanking(request);}}
    finally{claimBusy=false;if(rankingVisible()&&$('weekly-panel'))$('weekly-panel').querySelectorAll('[data-goal-id]').forEach(button=>{const goal=weeklyState?.goals.find(g=>g.id===button.dataset.goalId);button.disabled=!goal?.ready||goal.claimed;});}
  }
  function rankingVisible(){return modalType==='ranking'||screen==='ranking'&&!modalType;}
  function rankingContent(){return screen==='ranking'&&modalType!=='ranking'?$('ranking-content'):$('modal-content');}
  function rankingModal() {
    const request=++rankRequest;
    const inPage=screen==='ranking'&&!modalType,content=rankingContent();
    const focused=document.activeElement,focusKey=content.contains(focused)?(focused.dataset.period?'[data-period="'+focused.dataset.period+'"]':focused.dataset.scope?'[data-scope="'+focused.dataset.scope+'"]':focused.id==='ranking-stage'?'#ranking-stage':focused.id==='ranking-gameplay'?'#ranking-gameplay':focused.id==='retry-ranking'?'#ranking-results':null):null;
    if(!inPage){$('modal').classList.add('wide','ranking-modal');modalHeader('','순위','happy',null);}
    const identity=ranking.getIdentity();content.dataset.rankingAccount=identity?.id||'';
    if(!identity){rankingJoinModal(request);return;}
    content.innerHTML=
      (duelsEnabled?'<div class="ranking-kind"><strong>단계 순위</strong><button type="button" data-ranking-duels>대결 전적 <span aria-hidden="true">›</span></button></div>':'')+
      '<div class="rank-segments" role="group" aria-label="랭킹 범위"><button data-scope="campaign" aria-pressed="'+(rankScope==='campaign')+'">'+(rankGameplay==='competition-v1'?'최고 단계':'과거 기록')+'</button><button data-scope="stage" aria-pressed="'+(rankScope==='stage')+'">단계별</button></div>'+
      '<div class="rank-period" role="group" aria-label="랭킹 기간"><button data-period="week" aria-pressed="'+(rankPeriod==='week')+'">이번 주</button><button data-period="month" aria-pressed="'+(rankPeriod==='month')+'">이번 달</button><button data-period="all" aria-pressed="'+(rankPeriod==='all')+'">전체 기간</button></div>'+
      (rankScope==='stage'?'<label class="rank-stage-select"><span>단계 선택</span><input type="number" inputmode="numeric" id="ranking-stage" aria-label="랭킹 단계" min="1" max="'+(rankGameplay==='competition-v1'?TOTAL:50)+'" value="'+rankStage+'"></label>':'')+
      '<div id="ranking-competition" class="competition-card" hidden></div>'+
      '<section id="weekly-panel" class="weekly-panel" aria-label="주간 목표와 보상"></section>'+
      '<div class="ranking-section-heading"><strong>상위 50명</strong><span id="ranking-population"></span></div>'+
      '<div id="ranking-results" class="ranking-results" tabindex="-1" aria-live="polite"><div class="ranking-loading"><span class="mini-spinner"></span>순위 불러오는 중…</div></div>'+
      '<div id="ranking-own"></div><p class="ranking-reset" id="ranking-reset"></p><p class="ranking-legacy" id="ranking-legacy"></p>'+
      '<details class="ranking-profile"><summary>'+icon('settings')+'닉네임 변경 · 순위 기준</summary><form id="nickname-form" novalidate><label for="nickname-input">공개 닉네임</label><div><input id="nickname-input" name="nickname" minlength="2" autocomplete="off" spellcheck="false" value="'+esc(identity?.nickname||'')+'" placeholder="닉네임 입력" required><button type="submit">저장</button></div><p id="nickname-status" role="status"></p></form><p>'+(rankGameplay==='competition-v1'?'최고 단계가 같으면 점수로 순위를 정해요. 점수도 같으면 공동 순위예요.':'이전 기록은 단계별 최고 점수를 합산해요.')+' </p><p>매주 월요일과 매달 1일 오전 9시(한국 시간)에 새 순위가 시작돼요. 시작 후 72시간 안에 보낸 기록은 게임을 시작한 주와 달에 반영돼요.</p><label for="ranking-gameplay">기록 종류</label><select id="ranking-gameplay">'+[['competition-v1','현재 기록'],['campaign-v2','이전 기록'],['legacy','초기 온라인 기록']].map(([value,label])=>'<option value="'+value+'" '+(rankGameplay===value?'selected':'')+'>'+label+'</option>').join('')+'</select></details>';
    if(!inPage){$('modal-actions').replaceChildren();modalButton('게임으로 돌아가기',closeModal,true);}
    content.querySelector('[data-ranking-duels]')?.addEventListener('click',()=>openOnline('ranking'));
    for(const button of content.querySelectorAll('[data-scope]'))button.addEventListener('click',()=>{rankScope=button.dataset.scope;rankingModal();});
    for(const button of content.querySelectorAll('[data-period]'))button.addEventListener('click',()=>{rankPeriod=button.dataset.period;rankingModal();});
    $('ranking-stage')?.addEventListener('change',e=>{const id=Number(e.target.value),max=rankGameplay==='competition-v1'?TOTAL:50;if(!Number.isSafeInteger(id)||id<1||id>max){e.target.setCustomValidity('1부터 '+max+'단계를 입력해 주세요.');e.target.reportValidity();return;}e.target.setCustomValidity('');rankStage=id;rankingModal();});
    $('ranking-gameplay').addEventListener('change',e=>{rankGameplay=e.target.value;rankPeriod=rankGameplay==='competition-v1'?'week':'all';rankScope='campaign';rankStage=Math.min(rankStage,rankGameplay==='competition-v1'?TOTAL:50);rankingModal();});
    $('nickname-form').addEventListener('submit',async e=>{
      e.preventDefault();const button=e.target.querySelector('button');if(button.disabled)return;button.disabled=true;
      try {
        const name=rankingNicknameValue();
        if(ranking.getIdentity())await ranking.setNickname(name);else await ranking.register(name);
        syncNickname();
        if(!rankingVisible()||request!==rankRequest)return;
        $('nickname-status').textContent='닉네임을 변경했어요.';
        loadRanking(request);
      }catch(error){if(rankingVisible()&&request===rankRequest)rankingNicknameAlert(error.code==='NICKNAME_TAKEN'?'이미 사용 중인 닉네임이에요. 다른 이름을 입력해 주세요.':error.message||'이름을 저장하지 못했어요.');}
      finally{if(button.isConnected)button.disabled=false;}
    });
    if(focusKey==='#ranking-gameplay')content.querySelector('.ranking-profile').open=true;
    if(focusKey)content.querySelector(focusKey)?.focus({preventScroll:true});
    renderWeekly();loadRanking(request);
  }
  function rankingNicknameValue() {
    const name=$('nickname-input').value.normalize('NFKC').trim().replace(/ +/g,' '),length=Array.from(name).length;
    if(!name)throw new Error('닉네임을 입력해 주세요.');
    if(length<2||length>16)throw new Error('닉네임은 2~16자로 입력해 주세요.');
    if(!/^[\p{L}\p{N}][\p{L}\p{N} _.-]*[\p{L}\p{N}]$/u.test(name))throw new Error('닉네임은 글자·숫자로 시작하고 끝나야 해요. 가운데 공백, _, -, .을 사용할 수 있어요.');
    return name;
  }
  function rankingNicknameAlert(message) {
    const status=$('nickname-status');if(!status?.isConnected)return;
    status.textContent=message;
    window.LumiEntry?.alert(message,{title:'닉네임을 확인해 주세요',focus:()=>$('nickname-input'),select:true});
  }
  function rankingJoinModal(request) {
    rankingContent().innerHTML='<div class="ranking-banner"><span class="league-trophy">'+icon('trophy')+'</span><div><strong>닉네임 등록</strong></div></div><p>순위와 대결에 표시되는 이름이에요.</p><form id="nickname-form" class="ranking-profile" novalidate><label for="nickname-input">닉네임 (2~16자)</label><div><input id="nickname-input" name="nickname" minlength="2" autocomplete="off" spellcheck="false" required placeholder="닉네임 입력"><button type="submit">등록</button></div><p id="nickname-status" role="status"></p></form><p class="save-note">다른 기기에서 이어 하려면 설정에서 백업 파일을 만들어 두세요.</p>';
    if(modalType==='ranking')modalButton('게임으로 돌아가기',closeModal,true);
    $('nickname-form').addEventListener('submit',async e=>{
      e.preventDefault();const button=e.target.querySelector('button');if(button.disabled)return;button.disabled=true;const status=$('nickname-status');
      try{
        const name=rankingNicknameValue();
        await ranking.register(name);
        syncNickname();updateRankStatus();if(screen!=='play')renderHome();
        if(rankingVisible()&&request===rankRequest){showModal('ranking');toast('다음 판부터 순위에 참여해요.',3500);}
      }catch(error){if(rankingVisible()&&request===rankRequest&&status.isConnected)rankingNicknameAlert(error.code==='NICKNAME_TAKEN'?'이미 사용 중인 닉네임이에요. 다른 이름을 입력해 주세요.':error.message||'가입에 실패했어요. 다시 연결해 주세요.');}
      finally{if(button.isConnected)button.disabled=false;}
    });
  }
  async function loadRanking(request) {
    const fetchId=++rankFetch;
    try {
      if(ranking.pendingCount)retryRankings();
      if(!ranking.getIdentity()){rankingModal();return;}
      const [result,account]=await Promise.all([ranking.leaderboard({scope:rankScope,period:rankPeriod,level:rankStage,gameplay:rankGameplay}),ranking.getProfile({gameplay:rankGameplay})]);
      if(!rankingVisible()||request!==rankRequest||fetchId!==rankFetch)return;
      syncRewards(result);syncRewards(account);
      $('ranking-competition').hidden=false;$('ranking-population').textContent=fmt(result.totalPlayers)+'명 참여';
      $('ranking-results').innerHTML=result.entries.length?'<ol class="ranking-list">'+result.entries.map(e=>rankRow(e)).join('')+'</ol>':'<div class="ranking-empty"><span>'+icon('trophy')+'</span><strong>아직 등록된 기록이 없어요</strong></div>';
      renderCompetition(result);renderWeekly();
      $('ranking-own').innerHTML=result.neighbors?.length>1?'<div class="own-rank-label">내 앞뒤 순위</div><ol class="ranking-list ranking-neighbors">'+result.neighbors.map(e=>rankRow(e,e.isYou)).join('')+'</ol>':'';
      $('ranking-legacy').textContent=(rankStartIssue?.code==='RULESET_CHANGED'?rankStartIssue.message+' ':'')+(account.legacyStats?.records?'이전 점수 규칙의 '+account.legacyStats.completedStages+'개 단계 기록과 해금은 그대로 보관 중이에요.':'');
      const periodInfo=rankPeriod==='month'?result.month:result.week;
      $('ranking-reset').textContent=rankPeriod==='all'?'':
        (rankPeriod==='month'?'다음 월간 순위 · ':'다음 주간 순위 · ')+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(periodInfo.endsAt))+' (한국 시간)';
      updateRankStatus();
    }catch(error){
      if(!rankingVisible()||request!==rankRequest||fetchId!==rankFetch)return;
      const recovery=ranking.getRecoveryState();
      if(recovery.required){
        $('ranking-results').innerHTML='<div class="ranking-empty offline"><span>'+icon('help')+'</span><strong>계정 확인이 필요해요</strong><p>진행 상황과 보내지 못한 기록은 그대로예요.</p><button id="recover-ranking" class="secondary-button">계정 연결 방법</button></div>';
        $('ranking-own').replaceChildren();$('ranking-reset').textContent='';
        $('ranking-competition').replaceChildren();$('ranking-competition').hidden=true;renderWeekly(false);updateRankStatus();
        $('recover-ranking').addEventListener('click',()=>showModal('ranking-recovery'));return;
      }
      const offlineTitle=error.code==='REQUEST_TIMEOUT'?'연결 시간이 초과됐어요':error.code==='NETWORK_ERROR'?'인터넷 연결을 확인해 주세요':'순위를 불러오지 못했어요';
      const offlineMessage=error.code==='REQUEST_TIMEOUT'?'잠시 후 다시 연결해 주세요.':error.code==='NETWORK_ERROR'?'오프라인에서도 게임은 계속할 수 있어요.':esc(String(error.message||'오프라인에서도 게임은 계속할 수 있어요.').slice(0,160));
      $('ranking-results').innerHTML='<div class="ranking-empty offline"><span>'+icon('flower')+'</span><strong>'+offlineTitle+'</strong><p>'+offlineMessage+'</p>'+(ranking.pendingCount?'<small>전송 대기 '+ranking.pendingCount+'개</small>':'')+'<button id="retry-ranking" class="secondary-button">다시 연결</button></div>';
      $('ranking-own').replaceChildren();$('ranking-reset').textContent='';
      $('ranking-competition').replaceChildren();$('ranking-competition').hidden=true;renderWeekly(false);
      $('retry-ranking').addEventListener('click',rankingModal);
    }
  }
  function rankingRecoveryModal() {
    const recovery=ranking.getRecoveryState();
    if(!recovery.required){closeModal();if(screen!=='ranking')showModal('ranking');return;}
    modalHeader('','랭킹 계정을 다시 연결할까요?','wink');
    $('modal-content').innerHTML='<p><strong>'+esc(recovery.nickname||'기존 랭킹 친구')+'</strong> 계정을 서버에서 확인하지 못했어요.</p>'+
      '<p>새 랭킹 계정을 연결하면 기존 계정 정보와 대기 기록 '+fmt(recovery.pendingCount)+'건을 이 기기에 따로 보관해요. 기존 기록을 새 계정의 점수로 옮기지는 않아요.</p>'+
      '<p class="save-note">완료한 단계는 유지돼요. 다음 판부터 새 계정으로 순위에 참여해요.</p><label class="backup-field">새 닉네임<input id="recovery-nickname" type="text" minlength="2" autocomplete="off" value="'+esc(ranking.getPendingRegistration?.()?.purpose==='reconnect'?ranking.getPendingRegistration().nickname:'')+'" placeholder="기존 계정과 다른 이름"></label><p id="recovery-status" class="save-note" role="status"></p>';
    modalButton('기존 기록 보관하고 새로 연결',async()=>{
      if(recoveryBusy)return;
      recoveryBusy=true;$('modal-close').disabled=true;
      $('recovery-status').textContent='새 계정 연결 중…';
      const buttons=[...$('modal-actions').querySelectorAll('button')];buttons.forEach(button=>{button.disabled=true;});
      const request=++rankRequest;
      try{
        await ranking.reconnectIdentity({confirmed:true,nickname:$('recovery-nickname').value});
        if(sessionInterrupted)return;
        rankRun=null;rankSubmission=null;rankStartIssue=null;weeklyState=null;sidebarSignature='';companionSignature='';
        persist();sidebars();updateRankStatus();
        try{syncRewards(await ranking.getProfile());}catch(_){}
        if(sessionInterrupted)return;
        recoveryBusy=false;$('modal-close').disabled=false;
        if(modalType==='ranking-recovery'&&request===rankRequest)showModal('ranking');
        toast('기존 계정 기록을 보관하고 새 닉네임을 연결했어요.',3500);
      }catch(error){
        if(!sessionInterrupted&&modalType==='ranking-recovery'&&$('recovery-status')){
          const message=error.code==='NICKNAME_TAKEN'?'이미 사용 중인 닉네임이에요. 다른 이름을 입력해 주세요.':error.message||'계정을 바꾸지 못했어요. 기존 기록을 유지했어요.';
          $('recovery-status').textContent=message;
          window.LumiEntry?.alert(message,{title:'새 닉네임을 확인해 주세요',focus:()=>$('recovery-nickname'),select:true});
        }
      }finally{recoveryBusy=false;$('modal-close').disabled=false;buttons.forEach(button=>{if(button.isConnected)button.disabled=false;});}
    },true);
    modalButton('기존 계정 유지',()=>showModal('ranking'));
  }

  function goalsModal(){
    modalHeader(level+'단계','이번 퍼즐 목표','idle',null);$('modal').classList.add('goals-modal');
    const goals=puzzleGoals(game.snapshot(),true);
    $('modal-content').innerHTML='<ul class="competition-objective-list">'+goals.map(g=>'<li data-goal-id="'+g.id+'"><div class="objective-heading"><span class="objective-art" aria-hidden="true">'+g.art+'</span><strong>'+esc(g.label)+'</strong><span class="objective-remaining">'+(g.remaining?fmt(g.remaining)+(g.id==='score'?'점':'개')+' 남음':'완료')+'</span></div><p>'+esc(g.rule)+'</p></li>').join('')+'</ul>';
    modalButton('게임으로 돌아가기',closeModal,true);
  }
  function helpModal(){
    modalHeader('','게임 방법','idle',null);$('modal').classList.add('help');
    if(mode==='campaign'&&!isCompetition()){
      $('modal-content').innerHTML='<div class="competition-help"><p><strong>이전 게임의 규칙</strong><br>시간과 교환 횟수가 남아 있을 때 목표를 모두 달성하세요. 목표를 누르면 지금 남은 수와 제거 방법을 볼 수 있어요. 목표·도움말 창을 연 동안에는 제한 시간이 흐르지 않아요.</p><p><strong>매치와 특수 블록</strong><br>이웃한 블록을 바꿔 같은 블록 3개 이상을 맞추세요. 4개·5개·T/L 매치로 특수 블록을 만들고, 특수 블록끼리 바꾸면 더 넓게 제거해요.</p><p><strong>바닥과 장애물</strong><br>바닥 표식과 서리는 그 칸을 포함한 매치나 특수 블록·폭탄으로 맞히세요. 상자는 바로 옆 매치로도 제거할 수 있어요. 씨앗은 같은 세로줄의 아래쪽 블록을 제거해 마지막 행까지 내려보내세요. 자물쇠는 함정 해제 도구로 풀어요.</p><p><strong>남은 도구 사용</strong><br>힌트는 버튼을 눌러 확인하세요. 섞기와 폭탄은 화면에 표시된 남은 수만큼 사용할 수 있어요. 폭탄은 선택한 칸 주변을 제거해요.</p></div>';
      modalButton('게임으로 돌아가기',closeModal,true);return;
    }
    $('modal-content').innerHTML='<div class="competition-help"><p><strong>세 개를 모으면 팡!</strong><br>이웃한 블록을 밀거나 하나씩 눌러 바꿔요. 시간과 횟수가 남아 있을 때 목표를 모두 달성하세요. 플레이 중 목표를 누르면 제거 방법을 확인할 수 있어요.</p><p><strong>4개 · 5개 · T/L 매치</strong><br>일렬로 4개를 맞추면 한 줄, 5개면 같은 색을 모두 없앨 수 있어요. T자나 L자로 맞추면 폭탄이 생겨요. 특수 블록은 이웃 블록과 바꾸면 발동해요. 서리와 고정 상자는 먼저 제거해야 바꿀 수 있어요.</p><details class="competition-special-help"><summary>특수 블록 조합</summary><dl><div><dt>줄 + 줄</dt><dd>가로·세로 한 줄씩 제거해요.</dd></div><div><dt>줄 + 폭탄</dt><dd>가로·세로 3줄씩 제거해요.</dd></div><div><dt>폭탄 + 폭탄</dt><dd>주변 5×5칸을 제거해요.</dd></div><div><dt>무지개 + 특수</dt><dd>같은 색 블록마다 함께 바꾼 특수 효과가 발동해요.</dd></div><div><dt>무지개 + 무지개</dt><dd>판 전체를 타격해요. 겹이 남은 장애물과 함정은 그대로 남을 수 있어요.</dd></div></dl></details><p><strong>바닥 · 상자 · 서리</strong><br>금색 바닥은 그 칸에서 매치하거나 특수 블록·망치로 맞히세요. 두 겹은 두 번 제거해요. 고정 상자는 옆 매치로도 부술 수 있고, 서리는 그 칸을 직접 맞혀야 해요. 상자 아래 바닥은 상자를 연 뒤 제거해요. 빈 공간으로는 교환할 수 없어요.</p><details class="competition-special-help"><summary>채소 상자 · 연쇄 상자</summary><p>채소 그림이 있는 상자는 같은 채소를 바로 옆에서 맞추세요. 특수 블록으로 직접 맞히거나 망치를 쓰면 색과 관계없이 한 겹을 열어요.</p><p>별표가 있는 연쇄 상자는 마지막 겹을 열면 주변 3×3칸을 터뜨려요. 가까운 연쇄 상자까지 열리면 연달아 터져요. 상자를 누르면 그 칸의 규칙을 볼 수 있어요.</p></details><p><strong>씨앗과 함정</strong><br>씨앗 아래의 상자·서리와 블록을 치워 화살표 출구로 내려보내세요. 자물쇠는 함정 해제 도구로 풀어요.</p><p><strong>힌트 · 섞기 · 망치</strong><br>힌트는 버튼을 눌러 확인하세요. 섞기와 망치는 판마다 2회, 함정 도구는 필요한 단계에서 지급돼요. 일시정지하거나 연속으로 블록이 터지는 동안에는 시간이 줄지 않아요.</p></div><p class="keyboard-note">방향키 이동 · Enter/Space 선택<br>Shift+방향키 교환 · Esc 취소</p>';
    modalButton('게임으로 돌아가기',closeModal,true);
  }
  function starMarkup(count,large=false) {
    return Array.from({length:3},(_,i)=>'<svg class="'+(i<count?'earned':'')+'" style="--delay:'+(.12+i*.14)+'s" aria-hidden="true"><use href="#i-star"/></svg>').join('');
  }
  function scoreInfoModal(){
    modalHeader('','점수와 순위','idle',null);
    $('modal-content').innerHTML='<div class="competition-help"><p><strong>점수 올리는 법</strong><br>블록을 맞추거나 콤보를 만들면 점수를 얻어요. 단계를 깨면 보너스가 있어요. ×2가 뜨면 다음 세 번의 교환에서 매치 점수가 두 배가 돼요.</p><p><strong>순위 기준</strong><br>더 높은 단계를 깬 사람이 앞서요. 단계가 같으면 해당 단계의 최고 점수로 겨뤄요.</p></div>';
    modalButton('닫기',closeModal,true);
  }
  function friendshipReward() {
    return rankSubmission?.result?.friendshipReward||resultDetails.friendship;
  }
  function updateFriendshipResult() {
    const node=$('result-friendship'),reward=friendshipReward();
    if(!node || !reward)return;
    const verified=Boolean(rankSubmission?.result?.friendshipReward);
    const {buddyType,beforeXp,afterXp,gainedXp}=reward,c=LumiArt.characters[buddyType];
    const displayBefore=verified?beforeXp:reward.displayBeforeXp??beforeXp,displayAfter=verified?afterXp:reward.displayAfterXp??afterXp;
    const before=LumiRewards.bond(displayBefore),after=LumiRewards.bond(displayAfter),up=after.level>before.level;
    const memoryBefore=resultDetails.friendship?.memoryBeforeLevel??LumiRewards.bond(resultDetails.friendship?.displayBeforeXp??displayBefore).level;
    const memoryAfter=LumiProgress.memoryLevel(profile,buddyType);
    const next=LumiRewards.BONDS[after.level];
    const pending=rankRun?.gameplay!=='campaign-v2'&&['sending','queued'].includes(rankSubmission?.status);
    const signature=[buddyType,beforeXp,afterXp,displayBefore,displayAfter,memoryBefore,memoryAfter,verified,pending].join('|');
    if(node.dataset.signature===signature)return;node.dataset.signature=signature;
    friendshipAnimation?.cancel();
    node.innerHTML='<div class="friendship-result-head"><span class="friendship-result-avatar">'+art(buddyType,up?'excited':'happy')+'</span><div><small>'+esc(c.name)+' · '+(verified?'리그 친밀도':'친구 친밀도')+'</small><strong>'+(up?'Lv.'+after.level+' '+after.label+'!':'Lv.'+after.level+' '+after.label)+'</strong></div><b>+'+fmt(gainedXp)+' XP</b></div>'+
      '<div class="friendship-result-meter" role="progressbar" aria-label="'+esc(c.name)+' 친밀도" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(after.progress*100)+'"><span style="width:'+after.progress*100+'%"></span></div>'+
      '<div class="friendship-result-detail"><span>팡빛 모으기 +'+fmt(reward.collectedXp)+' · 클리어 +'+fmt(reward.clearXp)+'</span><span>'+fmt(displayAfter)+(after.next?' / '+after.next:'')+'</span></div>'+
      '<p class="friendship-perk '+(up?'unlocked':'')+'">'+icon(up?'spark':'heart')+'<span><strong>'+(up?'새 혜택 · ':'')+esc(after.perkLabel)+'</strong>'+esc(after.perkDescription)+(up?' 다음 판부터 적용돼요.':'')+'</span></p>'+
      (next?'<small class="friendship-next">다음 선물 · Lv.'+(after.level+1)+' '+esc(next.perkLabel)+'</small>':'<small class="friendship-next">모든 친구 혜택이 열렸어요!</small>')+
      (!verified?'<small class="friendship-verification">'+(pending?'연결 후 리그 친밀도에 반영돼요.':'이번 판 +'+fmt(gainedXp)+' XP')+(displayAfter>afterXp?' 보관된 '+fmt(displayAfter)+' XP와 열린 혜택은 유지돼요.':'')+'</small>':'');
    if(memoryAfter>memoryBefore){
      const memory=LumiStory.characters[reward.buddyType].memories[memoryAfter-1];
      const note=document.createElement('button');note.className='friendship-memory';
      note.innerHTML=icon('book')+'<span>새 추억 · '+esc(memory.title)+'</span>';
      note.addEventListener('click',()=>showModal('character',{type:reward.buddyType,memoryTier:memory.tier}));node.appendChild(note);
    }
    if(!motion.matches){
      const fill=node.querySelector('.friendship-result-meter span');
      const frames=up?[{width:(before.progress*100)+'%'},{width:'100%',offset:.45},{width:'0%',offset:.46},{width:(after.progress*100)+'%'}]:[{width:(before.progress*100)+'%'},{width:(after.progress*100)+'%'}];
      friendshipAnimation=fill.animate(frames,{duration:up?1300:900,easing:'cubic-bezier(.22,.8,.25,1)'});friendshipAnimation.finished.catch(()=>{});
      if(up)pulse(node.querySelector('.friendship-result-avatar'));
    }
  }
  function rewardSummary(win){
    if(!win)return '';
    return cultivationController.rewardMarkup(resultDetails.cultivation)+(resultDetails.cultivationError?'<p class="cult-pending-reward" role="status">클리어 보상을 보관했어요. 아이템 재배에서 다시 받을 수 있어요.</p>':'');
  }
  function resultMoment(){
    const title=resultDetails.newBest?'새로운 최고 기록!':level+'단계 클리어';
    const body='이번 점수 '+fmt(game.score)+'점 · 별 '+game.snapshot().stars+'개. '+(rankRun?'검증을 마치면 주간·월간 순위에 반영돼요.':'');
    return '<section class="result-moment" data-moment="record" aria-label="이번 판 기록"><span class="result-moment-art" aria-hidden="true">'+portrait(game.buddy?.type??profile.selectedBuddy,'happy')+'</span><div><small>메인 점수 도전</small><h3>'+esc(title)+'</h3><p>'+esc(body)+'</p></div></section>';
  }
  function retryAdvice(snapshot){
    const remaining=snapshot.terrainRemaining||{};
    if(snapshot.trapsRemaining>0)return {kind:'trap',title:'자물쇠 함정 '+snapshot.trapsRemaining+'개가 남았어요',tip:'일반 매치로는 풀리지 않아요. 아래 함정 도구를 고르고 자물쇠 칸을 눌러요. 수확 아이템으로도 풀 수 있어요.'};
    if(snapshot.deliveryRemaining>0)return {kind:'delivery',title:'씨앗 '+snapshot.deliveryRemaining+'개를 더 내려야 해요',tip:'금빛 씨앗이 있는 세로줄의 아래쪽을 비워요. 세로 특수 블록을 같은 줄에 놓으면 길게 열 수 있어요.'};
    if(remaining.crate>0)return {kind:'crate',title:'상자 '+remaining.crate+'칸이 남았어요',tip:'상자는 움직일 수 없어요. 상자 바로 옆에서 매치하거나 특수 블록으로 직접 맞혀요. 두 겹은 두 번 열어요.'};
    if(remaining.frost>0)return {kind:'frost',title:'서리 '+remaining.frost+'칸이 남았어요',tip:'서리 속 친구는 움직일 수 없어요. 주변 친구를 옮겨 그 칸을 포함한 매치를 만들거나 특수 블록으로 맞혀요.'};
    if(remaining.weed>0)return {kind:'weed',title:'잡초 '+remaining.weed+'칸이 남았어요',tip:'잡초가 있는 칸이나 바로 옆에서 매치해요. 가장자리 잡초부터 정리하면 마지막 한 칸을 놓치지 않아요.'};
    const buds=Math.max(0,snapshot.budsGoal-snapshot.bloomed);
    if(buds)return {kind:'buds',title:'봉오리 '+buds+'개가 남았어요',tip:'봉오리가 있는 바로 그 칸에서 매치해요. 옆칸만 터뜨려서는 열리지 않아요. 두 겹 봉오리는 같은 칸을 두 번 비춰요.'};
    const color=snapshot.objectives.map(g=>({...g,remaining:Math.max(0,g.target-g.current)})).filter(g=>g.remaining>0).sort((a,b)=>b.remaining-a.remaining)[0];
    if(color)return {kind:'color',title:LumiArt.names[color.type]+' '+color.remaining+'개를 더 모아요',tip:'완료한 색보다 남은 목표 색을 먼저 찾아요. 무지개 블록이 있다면 '+LumiArt.names[color.type]+'와 바꿔 같은 색을 함께 모아요.'};
    return {kind:'score',title:'목표 점수까지 '+fmt(Math.max(0,snapshot.target-snapshot.score))+'점',tip:'4개를 모아 특수 블록을 만들고, 특수 블록 두 개를 서로 바꿔 큰 조합을 노려요.'};
  }

  function competitionResultModal(win){
    const snapshot=game.snapshot(),current=isCompetition();$('modal').classList.add('result-modal','simple-result','competition-result');
    if(win)$('modal').classList.add('result-win');
    modalHeader(level+'단계'+(current?'':' · 이전 게임'),win?(resultDetails.newBest?'새 최고 기록!':'클리어!'):resultDetails.timeExpired?'시간 종료':level+'단계 종료','idle',null);
    const remainingGoals=win?[]:puzzleGoals(snapshot,true).filter(g=>g.remaining>0);
    const remainingMarkup=remainingGoals.length?'<section class="competition-remaining-goals" aria-labelledby="remaining-goals-title"><h3 id="remaining-goals-title">남은 목표</h3><ul>'+remainingGoals.map(g=>'<li data-goal-id="'+g.id+'"><span class="objective-art" aria-hidden="true">'+g.art+'</span><span>'+esc(g.label)+'</span><strong>'+fmt(g.remaining)+(g.id==='score'?'점':'개')+'</strong></li>').join('')+'</ul><details><summary>목표 달성 방법</summary>'+remainingGoals.map(g=>'<p><strong>'+esc(g.label)+'</strong><br>'+esc(g.rule)+'</p>').join('')+'</details></section>':'';
    const caption=win?(!current?'이전 게임을 마쳤어요.':level<TOTAL?'':'마지막 단계까지 모두 클리어!'):resultDetails.timeExpired?'':'교환 횟수를 모두 썼어요.';
    $('modal-content').innerHTML='<div class="result-score">'+fmt(game.score)+'<small>점</small></div>'+(caption?'<p class="competition-result-caption">'+esc(caption)+'</p>':'')+remainingMarkup+'<div class="result-metrics"><span>남은 횟수 <strong>'+game.moves+'</strong></span><span>최대 콤보 <strong>'+maxCombo+'</strong></span></div><div id="result-ranking" class="result-ranking"></div><p id="v2-result-save" class="v2-result-save" role="status">'+(resultDetails.persisted===false?'저장하지 못했어요. 다시 저장해 주세요.':'')+'</p>';
    if(!current)modalButton('현재 게임으로',resumeCampaign,true);else if(win&&level<TOTAL)modalButton('다음 단계',()=>openGarden(level+1),true);else modalButton('다시 도전',()=>openGarden(level),true);
    modalButton('순위 보기',()=>showModal('ranking'));modalButton('홈으로 돌아가기',goHome);
    if(resultDetails.persisted===false)modalButton('다시 저장',()=>{resultDetails.persisted=rememberSession();$('v2-result-save').textContent=resultDetails.persisted?'':'저장 공간을 확인해 주세요.';});
    updateResultRanking();
  }
  function resultModal(win) {
    competitionResultModal(win);return;
    const snapshot=game.snapshot(),stars=snapshot.stars,parts=snapshot.scoreBreakdown,advice=win?null:retryAdvice(snapshot);
    $('modal').classList.add('result-modal','experience-result','simple-result');
    if(win)$('modal').classList.add('result-win');
    modalHeader(String(level).padStart(2,'0')+'단계',win?(level===TOTAL?'50단계 모두 클리어!':resultDetails.newBest?'새로운 최고 기록!':'클리어!'):(resultDetails.timeExpired?'시간 종료':'다시 도전해 볼까요?'),win?'excited':'wink',game.scoringVersion===4?game.buddy.type:profile.selectedBuddy);
    const goals=snapshot.objectives.map(g=>'<span>'+art(g.type,win?'happy':'idle')+(g.current>=g.target?icon('check'):Math.max(0,g.target-g.current)+' 남음')+'</span>').join('')+
      (game.budsGoal?'<span>'+icon('flower')+(game.bloomed>=game.budsGoal?icon('check'):(game.budsGoal-game.bloomed)+' 남음')+'</span>':'')+Object.entries(snapshot.terrainRemaining||{}).filter(([kind])=>snapshot.terrainGoal[kind]).map(([kind,n])=>'<span aria-label="'+terrainName(kind)+' '+n+'개 남음">'+terrainIcon(kind)+(n?n+' 남음':icon('check'))+'</span>').join('')+(snapshot.deliveryGoal?'<span aria-label="씨앗 '+snapshot.deliveryRemaining+'개 남음">'+terrainIcon('delivery')+(snapshot.deliveryRemaining?snapshot.deliveryRemaining+' 남음':icon('check'))+'</span>':'')+(snapshot.trapGoal?'<span aria-label="자물쇠 함정 '+snapshot.trapsRemaining+'개 남음">'+icon('lock')+(snapshot.trapsRemaining?snapshot.trapsRemaining+' 남음':icon('check'))+'</span>':'');
    const details='<details class="v2-result-details result-more"><summary>점수 · 보상 자세히</summary><div class="result-detail-body">'+
      (parts?'<dl class="score-breakdown"><div><dt>퍼즐 · 콤보</dt><dd>'+fmt(parts.matchScore)+'</dd></div>'+
        (parts.buddyStartBonus+parts.buddyMatchBonus+(parts.buddyFeverBonus||0)?'<div><dt>캐릭터 보너스</dt><dd>+'+fmt(parts.buddyStartBonus+parts.buddyMatchBonus+(parts.buddyFeverBonus||0))+'</dd></div>':'')+
        (win&&snapshot.scoringVersion===4?'<div><dt>추가 점수</dt><dd>+'+fmt(parts.moveBonus)+'</dd></div>':'')+
        (parts.efficiencyBonus?'<div><dt>10회 여유 클리어</dt><dd>+'+fmt(parts.efficiencyBonus)+'</dd></div>':'')+'</dl>':'')+
      '<div class="result-detail"><div><span>남은 횟수</span><strong>'+game.moves+'</strong></div><div><span>최대 콤보</span><strong>×'+maxCombo+'</strong></div><div><span>피운 꽃</span><strong>'+game.bloomed+'</strong></div></div>'+
      '<div class="result-goals">'+goals+'</div>'+
      (!win?'<p class="retry-detail">'+esc(advice.tip)+'</p>':'')+
      rewardSummary(win)+journeyResultCard(win)+(win?chapterResultCard()+'<div id="result-friendship" class="result-friendship"></div>':'')+
      (win&&resultDetails.cultivation?'<button type="button" class="result-replay" id="result-cultivation">아이템 재배</button>':'')+
      '<button type="button" class="result-replay" id="result-replay">'+(win?'이 단계 다시 도전':'단계 선택')+'</button></div></details>';
    $('modal-content').innerHTML='<div class="result-rating">'+
      (win?'<div class="result-stars" aria-label="별 '+stars+'개 획득">'+starMarkup(stars,true)+'</div>':'')+
      '<div class="result-score">'+fmt(game.score)+'<small>점</small></div></div>'+
      (!win?'<p class="retry-summary">'+esc(resultDetails.timeExpired?'2분이 지났어요. 새 판에서 다시 도전해요.':advice.title)+'</p>':'')+
      '<div id="result-ranking" class="result-ranking"></div>'+
      '<p id="v2-result-save" class="v2-result-save" role="status">'+(resultDetails.persisted===false?'저장하지 못했어요. 아래에서 다시 저장해 주세요.':'')+'</p>'+details;
    wireStoryLinks();wireWorldLinks();updateResultRanking();
    $('result-replay').addEventListener('click',()=>win?openGarden(level):showModal('map'));
    $('result-cultivation')?.addEventListener('click',()=>{closeModal();setScreen('garden');});
    if(win&&level<TOTAL)modalButton('다음 단계로 →',()=>openGarden(level+1),true);
    else modalButton(win?'순위 보기':'다시 도전',()=>win?showModal('ranking'):openGarden(level),true);
    if(win&&level<TOTAL)modalButton('순위 보기',()=>showModal('ranking'));
    if(resultDetails.persisted===false)modalButton('다시 저장',()=>{resultDetails.persisted=rememberSession();$('v2-result-save').textContent=resultDetails.persisted?'':'아직 저장할 수 없어요. 저장 공간을 확인해 주세요.';});
    modalButton('홈으로 돌아가기',goHome);
    updateFriendshipResult();
  }
  function storyScene(chapter,types) {
    return '<div class="story-diorama scene-chapter-'+chapter+'" aria-hidden="true"><span class="story-sun"></span><span class="story-cloud cloud-one"></span><span class="story-cloud cloud-two"></span><span class="story-hill hill-one"></span><span class="story-hill hill-two"></span><span class="story-lighthouse"><i>'+icon('flower')+'</i><b></b><em></em></span><span class="story-seed seed-one">'+icon('spark')+'</span><span class="story-seed seed-two">'+icon('spark')+'</span><div class="story-cast">'+types.map((type,i)=>'<span style="--cast-order:'+i+'">'+art(type,'happy')+'</span>').join('')+'</div></div>';
  }
  function worldVignette(chapterId,cast=true) {
    const chapter=LumiStory.chapters[chapterId-1],state=LumiJourney.getRestoration(profile,chapterId);
    if(!LumiArt.landmark)return storyScene(chapterId,cast?chapter.spotlight:[]);
    return '<div class="world-vignette" data-world-chapter="'+chapterId+'" data-restored="'+state.restored+'">'+
      '<span class="world-vignette-art" role="img" aria-label="'+esc(chapter.title)+' 배경">'+LumiArt.landmark(chapterId,state.restored,'world-'+(++uid),state.projects.map(p=>p.state==='restored'),Boolean(profile.stars[chapterId*10-1]))+'</span>'+
      (cast?'<div class="world-vignette-cast" aria-hidden="true">'+chapter.spotlight.map(type=>art(type,'happy')).join('')+'</div>':'')+
      '<span class="world-vignette-label">'+icon('leaf')+esc(chapter.title)+'</span></div>';
  }
  function chapterTabs(chapterId,attribute) {
    return '<div class="chapter-tabs world-tabs" role="tablist" aria-label="햇살밭 지역">'+LumiStory.chapters.map(c=>'<button role="tab" aria-selected="'+(chapterId===c.id)+'" '+attribute+'="'+c.id+'" aria-label="'+c.id+'장 '+esc(c.title)+'"><span>'+String(c.id).padStart(2,'0')+'</span><small>'+esc(['새싹','수로','온실','과수원','축제'][c.id-1])+'</small></button>').join('')+'</div>';
  }
  function storyDefinition(id){
    if(id===level&&mode==='campaign'&&game){
      return definitionForState(game.exportState(),id);
    }
    return activeDefinition(id);
  }
  function promiseCopy(id,task){
    const definition=storyDefinition(id);
    if(!definition.terrain?.length&&!definition.delivery?.length)return {description:task.description,tip:task.tip};
    const metric=LumiJourney.METRICS[task.metric];
    const description=!definition.buds.length&&task.description.includes('봉오리')?metric.label+' '+task.target+metric.unit+'에 도전해요.':task.description;
    return {description,tip:definition.recommendedSkill||task.tip};
  }
  function updateJourneyHUD() {
    return; // Character and garden presentation retired; stored data is retained.

    if(!journeyRun)return;
    const status=LumiJourney.status(level,journeyRun),earned=Boolean(profile.journey?.stamps[level-1]);
    const signature=[level,status.current,status.complete,earned].join('|');
    if(signature===journeySignature)return;
    const changed=Boolean(journeySignature);journeySignature=signature;
    $('promise-title').textContent=status.task.title;
    $('promise-caption').textContent=earned?'햇살 약속 · 도장 간직 중':status.complete?'약속 달성 · 클리어하면 도장!':'햇살 약속 · 선택 목표';
    $('promise-count').innerHTML=earned?icon('check')+' 도장':fmt(Math.min(status.current,status.target))+' / '+fmt(status.target);
    $('promise-fill').style.width=(earned?100:Math.min(100,status.progress*100))+'%';
    $('promise-button').classList.toggle('complete',status.complete||earned);
    $('promise-button').setAttribute('aria-label','이번 이야기와 햇살 약속: '+promiseCopy(level,status.task).description+', '+Math.min(status.current,status.target)+' / '+status.target+(earned?', 도장 획득':status.complete?', 이 판을 클리어하면 도장을 받아요':', 선택 목표'));
    if(changed&&status.complete&&!earned)pulse($('promise-count'));
  }
  function promiseCard(id,run=null) {
    const status=LumiJourney.status(id,run),earned=Boolean(profile.journey?.stamps[id-1]);
    const displayed=earned?status.target:Math.min(status.current,status.target),copy=promiseCopy(id,status.task);
    return '<section class="promise-detail '+(earned?'earned':'')+'"><div class="promise-detail-heading"><span class="promise-seal">'+icon(earned?'check':'leaf')+'</span><div><small>선택 목표 · 햇살 약속</small><h3>'+esc(status.task.title)+'</h3></div><b>'+ (earned?'도장 보관 중':Math.min(status.current,status.target)+' / '+status.target)+'</b></div><p>'+esc(copy.description)+'</p><div class="promise-detail-track" role="progressbar" aria-label="'+(earned?'간직한 햇살 약속 도장':'이번 판 햇살 약속')+'" aria-valuemin="0" aria-valuemax="'+status.target+'" aria-valuenow="'+displayed+'"><span style="width:'+(earned?100:status.progress*100)+'%"></span></div><p class="promise-tip">'+icon('bulb')+esc(copy.tip)+'</p><small class="promise-rule">'+(earned?'이 단계의 도장은 이미 간직했어요. 다시 도전해도 도장 수는 늘지 않아요.':'이번 판에서 약속을 이루고 클리어하면 도장 1개! 도장은 선택 목표를 달성한 기록이에요.')+'<br>약속을 놓쳐도 다음 단계로 갈 수 있어요.</small></section>';
  }
  function stageStoryCard(id,after=false) {
    const story=LumiStory.stageForLevel(id,storyDefinition(id)),friend=LumiArt.characters[story.speaker];
    return '<article class="stage-story-card" style="--story-friend:'+friend.lightColor+'"><span class="stage-story-avatar" aria-hidden="true">'+art(story.speaker,after?'happy':'idle')+'</span><div><small>'+esc(friend.name)+'의 빛씨앗 일기 · '+String(id).padStart(2,'0')+'</small><strong>'+esc(story.place)+'</strong><p>'+esc(after?story.after:story.before)+'</p></div></article>';
  }
  function promiseModal(id) {
    id=Math.max(1,Math.min(profile.unlocked,Math.floor(Number(id)||level)));
    const def=storyDefinition(id),story=LumiStory.stageForLevel(id,def);
    $('modal').classList.add('promise-modal');
    modalHeader('A LITTLE PROMISE · '+String(id).padStart(2,'0'),def.title,'happy',null);
    $('modal-content').innerHTML=worldVignette(def.chapter)+stageStoryCard(id)+
      '<div class="story-play-link"><span>'+icon('spark')+'이번에 함께 할 일</span><strong>'+esc(def.terrain?.length||def.delivery?.length?def.recommendedSkill:story.action)+'</strong><p>위쪽에 표시된 목표를 모두 채우면 다음 길이 열려요.</p></div>'+
      promiseCard(id,id===level?journeyRun:null);
    modalButton(id===level&&!gameEnded()?'약속 기억하고 계속하기':'이 단계 만나보기',()=>id===level&&!gameEnded()?closeModal():showModal('level',{id}),true);
    modalButton('햇살밭 일기 모아보기',()=>showModal('journal',{chapter:def.chapter}));
  }
  function journeyResultCard(win) {
    const status=LumiJourney.status(level,journeyRun),earned=Boolean(profile.journey?.stamps[level-1]),awarded=resultDetails.journey?.awarded;
    const title=awarded?'햇살 약속 도장을 받았어요!':earned?'간직한 약속 위에, 새로운 추억':status.complete?'약속은 이뤘어요. 다음에는 클리어까지!':'다음에는 이 약속도 함께해요';
    return '<button class="result-promise '+(awarded?'new-stamp':'')+'" data-promise-level="'+level+'"><span class="result-promise-seal">'+icon(awarded||earned?'check':'leaf')+'</span><span><strong>'+title+'</strong><small>'+esc(status.task.title)+' · '+Math.min(status.current,status.target)+' / '+status.target+'</small></span><b aria-hidden="true">›</b></button>';
  }
  function nextJourneyLevel(chapterId) {
    return LumiJourney.recommendLevel(profile,chapterId);
  }
  function journalModal(chapterId) {
    $('modal-actions').replaceChildren();
    chapterId=Math.max(1,Math.min(5,Math.floor(Number(chapterId)||1)));
    $('modal').classList.add('journal-modal');
    modalHeader('FIFTY LITTLE MEMORIES','빛씨앗 여행 일기','happy',null);
    $('modal-content').innerHTML=chapterTabs(chapterId,'data-journal-tab')+worldVignette(chapterId)+
      '<p class="journal-intro">걸어온 길은 이야기로, 지킨 약속은 작은 도장으로 남아요.</p><div class="journal-pages">'+LumiStory.stages.filter(s=>s.chapter===chapterId).map(s=>{
        const complete=profile.stars[s.level-1]>0,available=s.level<=profile.unlocked,stamp=Boolean(profile.journey?.stamps[s.level-1]);
        if(!available)return '<div class="journal-page locked"><span>'+String(s.level).padStart(2,'0')+'</span><strong>아직 펼치지 않은 하루</strong>'+icon('lock')+'</div>';
        return '<details class="journal-page" '+(s.level===level?'open':'')+'><summary><span>'+String(s.level).padStart(2,'0')+'</span><strong>'+esc(s.title)+'</strong><b>'+icon(stamp?'leaf':complete?'check':'book')+'</b></summary><div class="journal-page-body">'+stageStoryCard(s.level)+'<div class="journal-after"><small>'+(complete?'함께 지나온 뒤':'아직 이어 쓰는 중')+'</small><p>'+esc(complete?s.after:'이 단계를 클리어하면 다음 이야기가 기록돼요.')+'</p></div><button data-promise-level="'+s.level+'" class="journal-promise">'+icon(stamp?'check':'leaf')+esc(LumiJourney.taskForLevel(s.level).title)+(stamp?' · 도장 획득':' · 약속 보기')+'<span>→</span></button></div></details>';
      }).join('')+'</div>';
    $('modal-content').querySelectorAll('[data-journal-tab]').forEach(n=>n.addEventListener('click',()=>journalModal(Number(n.dataset.journalTab))));
    wireWorldLinks();modalButton('돌아가기',closeModal,true);
  }
  function worldGuideModal() {
    $('modal').classList.add('world-guide-modal');
    modalHeader('A SMALL WORLD, A SHARED HEART','햇살밭의 작은 약속들','happy',null);
    $('modal-content').innerHTML=worldVignette(1)+
      '<div class="world-rule-intro"><strong>'+esc(LumiStory.brand.tagline)+'</strong><p>'+esc(LumiStory.world.playerRole)+'</p></div><div class="world-glossary">'+LumiStory.glossary.map((g,i)=>'<details '+(i===0?'open':'')+'><summary><span>'+icon(i%2?'leaf':'spark')+'</span><strong>'+esc(g.term)+'</strong><b>+</b></summary><p>'+esc(g.meaning)+'</p><div>'+esc(g.play)+'</div></details>').join('')+'</div>';
    modalButton('친구들의 이야기 만나기',()=>showModal('album'),true);modalButton('지금 모험으로 돌아가기',closeModal);
  }
  function relationsModal(type) {
    const focus=Number.isInteger(type)&&type>=0&&type<6?type:null;
    const pairs=LumiStory.relations.filter(r=>focus===null||r.a===focus||r.b===focus);
    $('modal').classList.add('relations-modal');
    modalHeader('SIX FRIENDS, FIFTEEN CONNECTIONS',focus===null?'우리가 서로에게 주는 힘':LumiArt.names[focus]+'와 친구들','happy',null);
    $('modal-content').innerHTML='<p class="relations-intro">좋아하는 것도, 서툰 것도 서로 달라요.<br>함께 놀 때 새로운 이야기가 시작됩니다.</p><div class="relationship-list">'+pairs.map(r=>'<details class="relationship-pair"><summary><span class="relationship-portraits" aria-hidden="true">'+art(r.a,'happy')+art(r.b,'wink')+'</span><span><small>'+esc(LumiArt.names[r.a])+' × '+esc(LumiArt.names[r.b])+'</small><strong>'+esc(r.name)+'</strong></span><b>+</b></summary><div class="relationship-prose"><p>'+esc(r.tension)+'</p><p>'+esc(r.payoff)+'</p><div>'+[r.a,r.b].map(t=>'<button data-world-friend="'+t+'">'+esc(LumiArt.names[t])+' 만나기 →</button>').join('')+'</div></div></details>').join('')+'</div>';
    wireWorldLinks();modalButton('여섯 친구 도감',()=>showModal('album'),true);modalButton('지금 모험으로 돌아가기',closeModal);
  }
  function playCharacterLight(type,button) {
    audio.unlock();audio.playMatch?.(type,2,1);LumiMobile.feedback('light');
    const sprite=button.querySelector('.character-pop-art');
    button.getAnimations().forEach(a=>a.cancel());
    if(sprite&&!motion.matches){sprite.getAnimations().forEach(a=>a.cancel());sprite.animate([{transform:'scale(1)'},{transform:'scale(1.09,.91)',offset:.2},{transform:'translateY(-8px) scale(.96,1.05)',offset:.48},{transform:'scale(1.035,.98)',offset:.78},{transform:'scale(1)'}],{duration:620,easing:'cubic-bezier(.22,.8,.24,1)'}).finished.catch(()=>{});}
    const markers=[...button.querySelectorAll('.character-pop-light')];
    markers.forEach((n,i)=>{
      n.getAnimations().forEach(a=>a.cancel());
      const angle=(i/markers.length)*Math.PI*2,x=Math.cos(angle)*72,y=Math.sin(angle)*58;
      n.animate(motion.matches?[{opacity:0},{opacity:1,offset:.3},{opacity:0}]:[{opacity:0,transform:'translate(0,0) scale(.3)'},{opacity:1,transform:'translate('+x*.65+'px,'+y*.65+'px) scale(1.1)',offset:.4},{opacity:0,transform:'translate('+x+'px,'+y+'px) scale(.6) rotate(40deg)'}],{duration:motion.matches?250:620,delay:motion.matches?0:i*12,easing:'cubic-bezier(.18,.65,.25,1)'}).finished.catch(()=>{});
    });
  }
  function characterLightMarkup(type) {
    const c=LumiArt.characters[type];
    const motif=type===1?'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="4" ry="8" transform="rotate(24 12 12)" fill="currentColor" stroke="none"/></svg>':type===5?'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="10" cy="9" r="1.3" fill="currentColor" stroke="none"/></svg>':type===4?'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3A9 9 0 1 0 21 18 11 11 0 0 1 19 3Z" fill="currentColor" stroke="none"/></svg>':icon(['leaf','spark','heart','star','spark','flower'][type]);
    return '<button class="character-pop" id="character-pop" style="--produce-color:'+c.color+';--produce-light:'+c.lightColor+'" aria-label="'+esc(c.name)+'의 '+esc(['초록','주황','사과 빨강','토마토 다홍','노랑','크림빛'][type])+' 팡빛과 소리 느껴보기"><span class="character-pop-art">'+portrait(type,'happy')+'</span><span class="character-pop-lights" aria-hidden="true">'+Array.from({length:8},()=>'<span class="character-pop-light">'+motif+'</span>').join('')+'</span><span class="character-pop-caption">'+icon('spark')+'톡! '+esc(c.name)+'의 팡빛을 느껴봐요</span></button>';
  }
  function wireWorldLinks() {
    $('modal-content').querySelectorAll('[data-promise-level]').forEach(n=>n.addEventListener('click',()=>showModal('promise',{level:Number(n.dataset.promiseLevel)})));
    $('modal-content').querySelectorAll('[data-world-friend]').forEach(n=>n.addEventListener('click',()=>showModal('character',{type:Number(n.dataset.worldFriend)})));
  }
  function storybookModal() {
    $('modal').classList.add('storybook-modal');
    modalHeader('THE SUNPATCH CHRONICLES','햇살밭 이야기','happy',null);
    const restored=LumiStory.chapters.filter(c=>profile.stars[c.id*10-1]>0).length;
    $('modal-content').innerHTML=worldVignette(Math.ceil(level/10))+
      '<div class="world-intro"><strong>우리는 밭뭉치!</strong><p>과일과 채소에 빛씨앗이 깃들어 깨어난 친구들. 흩어진 빛씨앗을 찾아 함께 여행해요.</p><button id="story-prologue" class="story-inline-button">'+icon('book')+'처음 이야기 다시 읽기</button></div>'+
      '<div class="storybook-progress"><span>해바라기 등대의 빛</span><strong>'+restored+' / 5</strong><div><span style="width:'+restored*20+'%"></span></div></div>'+
      '<div class="world-hub-links"><button id="storybook-journal">'+icon('book')+'<span><strong>빛씨앗 여행 일기</strong><small>50번의 만남, 50개의 작은 약속</small></span><b>›</b></button><button id="storybook-guide">'+icon('spark')+'<span><strong>햇살밭의 작은 약속들</strong><small>팡빛과 씨앗 거울은 무엇일까요?</small></span><b>›</b></button></div>'+
      '<div class="story-chapters">'+LumiStory.chapters.map(c=>{
        const available=profile.unlocked>=(c.id-1)*10+1,complete=profile.stars[c.id*10-1]>0;
        return '<article class="story-chapter '+(complete?'complete':'')+'"><span class="chapter-seal">'+(complete?icon('flower'):String(c.id).padStart(2,'0'))+'</span><div><small>STAGE '+((c.id-1)*10+1)+'–'+c.id*10+'</small><h3>'+esc(c.title)+'</h3><p>'+esc(c.summary)+'</p><div class="story-chapter-actions"><button data-story-opening="'+c.id+'" '+(available?'':'disabled')+'>'+icon(available?'book':'lock')+(available?'이야기 읽기':((c.id-1)*10+1)+'단계에서 열려요')+'</button>'+(complete?'<button data-story-ending="'+c.id+'">'+icon('spark')+'빛씨앗의 기억</button>':'')+'</div><span class="story-keepsake">'+icon(complete?'check':'lock')+esc(c.keepsake.name)+(complete?' · 간직한 추억':' · '+c.id*10+'단계 완료 시')+'</span></div></article>';
      }).join('')+'</div>';
    $('story-prologue').addEventListener('click',()=>showModal('story',{phase:'prologue'}));
    $('storybook-journal').addEventListener('click',()=>showModal('journal'));
    $('storybook-guide').addEventListener('click',()=>showModal('world-guide'));
    wireStoryLinks();modalButton('빛씨앗 찾으러 가기',closeModal,true);modalButton('밭뭉치 친구들',()=>showModal('album'));
  }
  function wireStoryLinks() {
    $('modal-content').querySelectorAll('[data-story-opening]').forEach(n=>n.addEventListener('click',()=>showModal('story',{chapter:Number(n.dataset.storyOpening),phase:'opening'})));
    $('modal-content').querySelectorAll('[data-story-ending]').forEach(n=>n.addEventListener('click',()=>showModal('story',{chapter:Number(n.dataset.storyEnding),phase:'ending'})));
  }
  function storyModal(data={}) {
    const prologue=data.phase==='prologue',chapter=LumiStory.chapters[Math.max(0,Math.min(4,(Number(data.chapter)||1)-1))];
    const ending=data.phase==='ending';
    if(!prologue && (profile.unlocked<(chapter.id-1)*10+1 || ending && !profile.stars[chapter.id*10-1])){storybookModal();return;}
    const page=prologue?LumiStory.prologue:ending?chapter.ending:chapter.opening;
    $('modal').classList.add('story-modal');
    modalHeader(prologue?LumiStory.prologue.eyebrow:'CHAPTER '+String(chapter.id).padStart(2,'0')+' · '+(ending?'OUR LITTLE KEEPSAKE':'A NEW LITTLE JOURNEY'),page.title,'happy',null);
    $('modal-content').innerHTML=worldVignette(prologue?1:chapter.id)+'<div class="story-prose">'+page.body.map(p=>'<p>'+esc(p)+'</p>').join('')+'</div>'+
      (prologue?'<div class="story-world-rule">'+icon('spark')+'<p>퍼즐 속 친구는 씨앗 거울에 비친 <strong>빛모습</strong>이에요. 셋이 만나면 각자의 색으로 <strong>팡빛</strong>을 나누고, 친구는 우리 곁에 남아요.</p></div>':ending?'<div class="keepsake-card">'+icon('flower')+'<div><small>우리의 추억을 간직했어요</small><strong>'+esc(chapter.keepsake.name)+'</strong><p>'+esc(chapter.keepsake.description)+'</p></div></div>':'<div class="story-mission"><span>이번 여행의 약속</span><strong>'+esc(chapter.goal)+'</strong></div>');
    if(prologue){profile.storySeen.prologue=true;}
    else profile.storySeen[ending?'endings':'openings'][chapter.id-1]=true;
    persist();
    const justFinished=ending && level===chapter.id*10 && game?.won;
    modalButton(prologue?LumiStory.prologue.cta:justFinished?(level<TOTAL?'다음 단계로 →':'햇살밭 지도 보기'):'지금 모험으로 돌아가기',()=>justFinished?(level<TOTAL?openGarden(level+1):showModal('map')):closeModal(),true);
    if(prologue&&!profile.storySeen.openings[0])modalButton('포포와 캐로의 첫 출발 읽기',()=>showModal('story',{chapter:1,phase:'opening'}));
    modalButton('이야기 모아보기',()=>showModal('storybook'));
  }
  function chapterResultCard() {
    const chapter=LumiStory.chapterForLevel(level);
    if(level%10!==0){
      const moment=chapter.milestones.find(m=>m.level===level);
      return moment?'<div class="chapter-moment">'+icon('book')+'<div><small>우리 여행의 한 장면</small><strong>'+esc(moment.title)+'</strong><p>'+esc(moment.text)+'</p></div></div>':'';
    }
    return '<button class="chapter-result" data-story-ending="'+chapter.id+'">'+icon('flower')+'<span><small>'+chapter.id+'장 · '+(level===TOTAL?'해바라기 등대를 밝혔어요':'빛씨앗을 찾았어요')+'</small><strong>'+esc(chapter.keepsake.name)+'</strong><span>'+esc(chapter.ending.title)+' →</span></span></button>';
  }
  function memoryMarkup(type,bond) {
    const character=LumiStory.characters[type];
    return '<section class="character-memories"><div class="memories-heading"><h3>둘만의 작은 기억</h3><span>'+bond.level+' / 5</span></div><p class="memory-note">한 번 가까워진 마음은, 어느 모드에서도 간직해요.</p>'+character.memories.map(m=>m.tier<=bond.level?'<details class="memory-entry" id="memory-'+type+'-'+m.tier+'" '+(m.tier===bond.level?'open':'')+'><summary><span>Lv.'+m.tier+'</span><strong>'+esc(m.title)+'</strong>'+icon('heart')+'</summary><p>'+esc(m.text)+'</p></details>':'<div class="memory-entry locked"><span>Lv.'+m.tier+'</span>'+icon('lock')+'<span>친해지면 꺼내 줄 이야기</span></div>').join('')+'</section>';
  }
  function mapModal(page=Math.floor(((storedSession?.level||competition.unlocked)-1)/24)){
    const lastPage=Math.floor((competition.unlocked-1)/24);page=Math.max(0,Math.min(lastPage,Number(page)||0));
    const start=page*24+1,end=Math.min(TOTAL,start+23,Math.max(6,Math.ceil((competition.unlocked+1)/6)*6));
    $('modal-actions').replaceChildren();$('modal').classList.add('competition-map');
    modalHeader('','단계 선택','idle',null);
    const highest=LumiCompetitionProgress.summary(competition).highestLevel;
    $('modal-content').innerHTML='<div class="competition-map-head"'+(lastPage===0&&!highest?' hidden':'')+'><strong>'+start+'–'+end+'단계</strong>'+(highest?'<span>'+highest+'단계까지 완료</span>':'')+'</div><div class="competition-stage-grid" data-count="'+(end-start+1)+'">'+Array.from({length:end-start+1},(_,i)=>{const id=start+i,r=competition.records[id],locked=id>competition.unlocked;return '<button type="button" data-level="'+id+'" '+(locked?'disabled':'')+' class="'+(id===(storedSession?.level||competition.unlocked)?'current':'')+'" aria-label="'+id+'단계, '+(locked?'잠김':r?'완료, 최고 '+r.score+'점':'도전 가능')+'"><strong>'+id+'</strong><small>'+(locked?icon('lock'):r?icon('check'):'도전')+'</small></button>';}).join('')+'</div><div class="competition-page"'+(lastPage===0?' hidden':'')+'><button type="button" data-page="-1" '+(!page?'disabled':'')+' aria-label="이전 24단계">이전</button><span>'+(page+1)+' / '+(lastPage+1)+'</span><button type="button" data-page="1" '+(page>=lastPage?'disabled':'')+' aria-label="다음 24단계">다음</button></div><form id="stage-jump"'+(competition.unlocked===1?' hidden':'')+' class="stage-jump"><label for="stage-jump-input">열린 단계</label><input id="stage-jump-input" type="number" inputmode="numeric" min="1" max="'+competition.unlocked+'" value="'+competition.unlocked+'" required><button type="submit">이동</button><p id="stage-jump-status" role="status"></p></form>';
    $('modal-content').querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>showModal('level',{id:Number(b.dataset.level)}));
    $('modal-content').querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{
      const direction=b.dataset.page;mapModal(page+Number(direction));
      ($('modal-content').querySelector('[data-page="'+direction+'"]:not([disabled])')||$('modal-content').querySelector('[data-level]:not([disabled])'))?.focus({preventScroll:true});
    });
    $('stage-jump').onsubmit=e=>{e.preventDefault();const id=Number($('stage-jump-input').value);if(!Number.isSafeInteger(id)||id<1||id>competition.unlocked){$('stage-jump-status').textContent='1부터 '+competition.unlocked+'단계까지 선택할 수 있어요.';return;}mapModal(Math.floor((id-1)/24));$('modal-content').querySelector('[data-level="'+id+'"]')?.focus();};
    modalButton('닫기',closeModal,true);
  }
  function levelModal(id,fromHome=false){
    if(!Number.isSafeInteger(id)||id<1||id>competition.unlocked){showModal('map');return;}
    const saved=storedSession?.level===id?storedSession:null;
    const def=saved?LumiCompetitionLevels.forState(saved.game):LumiCompetitionLevels.get(id),record=competition.records[id],replacing=Boolean(storedSession&&!saved&&hasCampaignProgress());
    const preview=saved?LumiCompetitionEngine.Game.fromState(saved.game).snapshot():new LumiCompetitionEngine.Game(def).snapshot();
    modalHeader(fromHome?'미리보기':'단계 선택',id+'단계','idle',null);
    $('modal-content').innerHTML='<div class="competition-level-preview">'+LumiHome.boardPreview(preview)+'</div><p class="vp-mission">'+esc(LumiHome.describeStage(def))+'</p><p class="vp-stage-stats">'+esc(def.difficultyLabel==='적응'?'쉬움':def.difficultyLabel||'일반')+(saved&&hasCampaignProgress()?' · 남은 시간 ':' · 제한 시간 ')+LumiPlayStatus.formatDuration(LumiTimeLimit.remaining(profile,def,Boolean(saved)),{countdown:true})+' · 교환 '+preview.moves+'회'+(record?' · 최고 '+fmt(record.score)+'점':'')+'</p>'+(replacing?'<p class="save-note">'+storedSession.level+'단계의 진행 상황은 새 판을 시작하면 사라져요. 완료 기록은 유지돼요.</p>':'');
    if(fromHome){modalButton(saved&&hasCampaignProgress()?'이어서 하기':'게임 시작',resumeCampaign,true);return;}
    modalButton(saved?(hasCampaignProgress()?'이어서 하기':'게임 시작'):'이 단계 시작',()=>storedSession?.level===id?resumeCampaign():openGarden(id),true);
    if(replacing)modalButton(storedSession.level+'단계 이어서 하기',resumeCampaign);
    modalButton('단계 선택',()=>showModal('map'));
  }
  function albumModal() {
    $('modal').classList.add('album');modalHeader('MEET THE BATMUNGCHI','우리는 밭뭉치!','idle',null);
    $('modal-content').innerHTML='<p>햇살밭에서 태어난 과일·채소 친구들.<br>마음이 가까워질수록 작은 비밀을 들려줘요.</p><div class="album-grid">'+LumiArt.characters.map((c,i)=>{
      const xp=companionXp(i,false),bond=LumiRewards.bond(xp),benefit=LumiRewards.bond(companionXp(i));
      return '<button class="album-card '+(profile.selectedBuddy===i?'selected':'')+'" data-type="'+i+'" style="--friend-light:'+c.lightColor+'" aria-label="'+esc(c.name)+', '+esc(c.species)+', '+bond.label+'"><span class="album-art">'+art(i,i===profile.selectedBuddy?'happy':'idle')+'</span><strong>'+esc(c.name)+'</strong><small>'+esc(c.species)+' · '+c.en+'</small><span class="friend-bond">'+icon('heart')+'Lv.'+bond.level+' · '+fmt(xp)+' XP</span><span class="album-perk">'+(rankRun&&rankRun.gameplay!=='campaign-v2'?'리그 Lv.'+benefit.level+' · ':'')+esc(benefit.level===1?'첫 만남':benefit.perkLabel)+'</span></button>';
    }).join('')+'</div>';
    $('modal-content').querySelectorAll('.album-card').forEach(n=>n.addEventListener('click',()=>{audio.play('select');showModal('character',{type:Number(n.dataset.type)});}));
    const relations=document.createElement('button');relations.className='world-text-link';relations.innerHTML=icon('heart')+'여섯 친구, 열다섯 가지 사이 <span>→</span>';relations.addEventListener('click',()=>showModal('relations'));$('modal-content').appendChild(relations);
    modalButton('게임으로 돌아가기',closeModal,true);
  }
  function characterGreetingMarkup(type){
    const greeted=LumiWardrobe.normalize(profile.wardrobe,profile).greetings[type]===LumiWardrobe.today();
    return '<section class="v2-character-greeting"><button class="v2-greet" id="friend-greet">'+icon('heart')+(greeted?'한 번 더 인사하기':'오늘의 인사 건네기')+'</button><p id="friend-feedback" role="status" aria-live="polite">'+(greeted?'오늘 인사를 나눴어요.':'친구에게 먼저 손을 흔들어 봐요.')+'</p></section>';
  }
  function greetFriend(type){
    if(sessionInterrupted||!sessionGuard.canWrite())return;
    const result=LumiWardrobe.greet(profile,type);if(!result.ok)return;
    const before=profile.wardrobe;profile.wardrobe=result.state;
    if(!persist()){profile.wardrobe=before;$('friend-feedback').textContent='인사를 기록하지 못했어요.';return;}
    const lines=['네 자리를 따뜻하게 준비했어!','오늘도 함께 탐험할래?','작은 흠까지 반짝이는 하루야.','네 목소리를 들으니 좋아.','우리 잠깐 웃고 시작하자!','오늘의 작은 별을 같이 찾아보자.'];
    $('friend-feedback').textContent=lines[type];
    $('friend-greet').innerHTML=icon('heart')+'한 번 더 인사하기';
    playCharacterLight(type,$('character-pop'));if(screen!=='play')renderHome();
  }
  function characterModal(type) {
    const c=LumiArt.characters[type];if(!c){showModal('album');return;}
    const lore=LumiStory.characters[type];
    const total=companionXp(type),bond=LumiRewards.bond(total),local=companionXp(type,false),memoryBond={level:LumiProgress.memoryLevel(profile,type)};
    const verified=Boolean(rankRun && rankRun.gameplay!=='campaign-v2' && profile.verifiedBuddyPlayerId===ranking.getIdentity()?.id);
    $('modal').classList.add('character-modal');
    modalHeader(c.species+' · BATMUNGCHI',c.name,'happy',null);
    const signatureItem=LumiCultivation.ITEMS[type];
    $('modal-content').innerHTML=characterLightMarkup(type)+'<section class="cult-signature"><strong>'+esc(signatureItem.name)+' · Lv.'+LumiRewards.bond(companionXp(type,false)).level+'</strong><p>'+esc(signatureItem.description)+' Lv.3과 Lv.5에서 범위가 넓어져요.</p><button data-cult-action="garden">재배에서 '+esc(c.name)+' 아이템 키우기 ›</button></section>'+characterGreetingMarkup(type)+
      '<span class="character-tag" style="--friend-light:'+c.lightColor+'">'+esc(c.tagline)+'</span>'+
      '<p>'+esc(lore.personality)+'</p><div class="character-story">'+esc(lore.story)+'</div>'+
      '<div class="character-traits">'+c.signature.split(',').map(t=>'<span>'+esc(t.trim())+'</span>').join('')+'</div>'+
      '<dl class="character-heart"><div><dt>작은 꿈</dt><dd>'+esc(lore.want)+'</dd></div><div><dt>아직 서툰 것</dt><dd>'+esc(lore.flaw)+'</dd></div><div><dt>친구에게 주는 힘</dt><dd>'+esc(lore.gift)+'</dd></div></dl>'+
      '<button class="character-relationship" id="relationship-friend"><span>'+art(lore.relationship.with,'happy')+'</span><span><small>'+esc(LumiArt.names[lore.relationship.with])+'와의 이야기</small>'+esc(lore.relationship.text)+'</span></button>'+
      '<div class="bond-meter"><div class="bond-head"><strong>'+icon('heart')+(verified?'리그 ':'')+'Lv.'+bond.level+' '+bond.label+'</strong><span>'+fmt(total)+(bond.next===null?'':' / '+bond.next)+'</span></div><div class="bond-track"><span style="width:'+bond.progress*100+'%"></span></div></div>'+
      '<p class="bond-description">'+(bond.next===null?'모든 응원 혜택이 열렸어요. 오래오래 함께해요!':'다음 선물까지 '+fmt(bond.next-total)+' XP · 팡빛 모으기 + 단계 클리어로 모아요.')+'</p>'+
      '<div class="perk-ladder">'+LumiRewards.BONDS.map((b,i)=>'<div class="perk-step '+(i<bond.level?'unlocked':'')+' '+(i===bond.level-1?'current':'')+'"><span class="perk-level">'+(i<bond.level?icon('check'):icon('lock'))+'Lv.'+(i+1)+'</span><div><strong>'+esc(b.perkLabel)+'</strong><p>'+esc(b.perkDescription)+'</p><small>'+(b.at?fmt(b.at)+' XP':'우리의 첫 만남')+'</small></div></div>').join('')+'</div>'+
      '<p class="perk-note">캐릭터 혜택은 판을 시작할 때 정해져요. 플레이 중 친구를 바꾸거나 레벨이 오르면 다음 판부터 새 혜택이 적용돼요.'+(game?.scoringVersion===4?' 이번 판 응원과 클리어 XP는 '+esc(LumiArt.names[game.buddy.type])+'에게 전해요.':'')+'</p>'+
      '<p class="save-note">'+(verified?'리그 친밀도 '+fmt(total)+' XP · 온라인 클리어와 주간 선물로 모아요.':'친구 친밀도 '+fmt(total)+' XP · 퍼즐을 풀고 단계를 완성하면 자라요.')+(verified&&local>total?'<br>추억은 '+fmt(local)+' XP, Lv.'+memoryBond.level+'까지 그대로 열려 있어요.':'')+'</p>'+memoryMarkup(type,memoryBond);
    $('relationship-friend').addEventListener('click',()=>showModal('character',{type:lore.relationship.with}));
    $('character-pop').addEventListener('click',()=>playCharacterLight(type,$('character-pop')));
    $('friend-greet').addEventListener('click',()=>greetFriend(type));
    const links=document.createElement('button');links.className='world-text-link';links.innerHTML=icon('heart')+esc(c.name)+'와 다섯 친구의 이야기 <span>→</span>';links.addEventListener('click',()=>showModal('relations',{type}));$('relationship-friend').after(links);
    modalButton(profile.selectedBuddy===type?'지금 함께하는 친구':'오늘은 '+c.name+'와 함께!',()=>{
      const previous=profile.selectedBuddy;profile.selectedBuddy=type;weeklyRecipient=type;if(!persist()){profile.selectedBuddy=previous;weeklyRecipient=previous;$('friend-feedback').textContent='친구 선택을 저장하지 못했어요.';return;}sidebars();updateCompanion();closeModal();if(screen!=='play')renderHome();buddy('wink',c.tagline,'selected');audio.play('collect');
    },true);
    modalButton('다른 친구 만나보기',()=>showModal('album'));
  }
  function moreModal() {
    modalHeader('MORE TO EXPLORE','햇살밭 더 둘러보기','happy',null);
    $('modal-content').innerHTML='<p>퍼즐에 집중할 수 있도록 부가 메뉴를 이곳에 모았어요.</p>';
    for(const [label,type] of [['이야기','storybook'],['게임 방법','help'],['이번 약속','promise'],['환경 설정·계정 백업','settings']]) modalButton(label,()=>showModal(type));
    modalButton('게임으로 돌아가기',closeModal,true);
  }
  function backupModal(mode) {
    const exporting=mode==='backup-export';
    modalHeader('ACCOUNT RECOVERY',exporting?'백업 파일 만들기':'백업 파일에서 복원하기','idle',null);
    $('modal').classList.add('backup-modal');
    $('modal-content').innerHTML='<p>'+(exporting?'진행 기록과 랭킹 계정을 암호화하여 이 기기에 파일로 저장해요.':'백업 당시의 게임 기록으로 현재 기기 데이터를 교체합니다. 온라인 랭킹은 백업 계정의 소유권을 서버에서 검증해요.')+'</p>'+
      '<p class="save-note">현재 연결된 계정과 기기 진행을 옮겨요. 따로 보관한 이전 계정 기록은 백업에 포함되지 않고 기존 기기에 남아 있어요.</p>'+
      '<p class="save-note">암호는 12자 이상이며 서버로 전송되지 않습니다. 암호 또는 백업 파일을 잃으면 이 방법으로 복구할 수 없어요.</p>'+
      '<label class="backup-field">복구 암호<input id="backup-password" type="password" minlength="12" autocomplete="new-password" placeholder="12자 이상 입력"></label>'+
      (exporting?'<label class="backup-field">암호 다시 입력<input id="backup-confirm" type="password" minlength="12" autocomplete="new-password" placeholder="암호 확인"></label>':'<label class="backup-field">암호화 백업 파일<input id="backup-file" type="file" accept=".json,application/json"></label>')+
      '<p id="backup-status" role="status" aria-live="polite"></p>';
    modalButton(exporting?'암호화 파일 저장':'복원 실행',async()=>{
      const pw=$('backup-password').value,status=$('backup-status');status.textContent='';
      if(pw.length<12){status.textContent='암호를 12자 이상 입력해 주세요.';return;}
      if(exporting&&pw!==$('backup-confirm').value){status.textContent='입력한 암호가 서로 달라요.';return;}
      const file=!exporting?$('backup-file').files[0]:null;
      if(!exporting&&!file){status.textContent='백업 파일을 선택해 주세요.';return;}
      if(!exporting&&!confirm('현재 기기의 진행 기록과 계정이 백업 파일의 기록으로 교체됩니다. 계속할까요?'))return;
      if(backupBusy||!sessionGuard.canWrite())return;
      if(exporting&&!persist()){status.textContent='현재 기록을 저장하지 못했어요. 저장 공간을 확인해 주세요.';return;}
      backupBusy=true;$('modal-close').disabled=true;
      const buttons=[...$('modal-actions').querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
      status.textContent=exporting?'암호화 파일을 만들고 있어요.':'계정을 확인하고 있어요.';
      try {
        const result=exporting?await LumiAccountBackup.create(pw):await LumiAccountBackup.restore(file,pw,ranking.baseUrl);
        status.textContent=exporting
          ?result.destination==='share'?'공유 메뉴에서 저장을 선택했다면 해당 폴더를 확인하세요.':'다운로드 폴더에서 백업 파일을 확인해 주세요.'
          :'복원 성공. 게임을 다시 불러옵니다.';
        if(!exporting){sessionInterrupted=true;location.reload();}
      }catch(error){status.textContent=error.message||'작업에 실패했어요. 현재 기록은 유지됩니다.';}
      finally{backupBusy=false;$('modal-close').disabled=false;buttons.forEach(b=>{if(b.isConnected)b.disabled=false;});}
    },true);
    modalButton('돌아가기',()=>showModal('settings'));
  }
  function settingsModal() {
    modalHeader('','설정','idle',null);
    $('modal').classList.add('settings-modal');
    $('modal-content').innerHTML='<div class="settings-list">'+
      '<label class="setting-row"><span><strong>배경 음악</strong></span><input class="switch" id="music-setting" type="checkbox" '+(settings.music?'checked':'')+' aria-label="배경 음악"></label>'+
      '<label class="setting-row"><span><strong>효과음</strong></span><input class="switch" id="sfx-setting" type="checkbox" '+(settings.sfx?'checked':'')+' aria-label="효과음"></label>'+
      '<label class="setting-row"><span><strong>진동</strong></span><input class="switch" id="haptics-setting" type="checkbox" '+(settings.haptics?'checked':'')+' aria-label="진동"></label>'+
      '<label class="volume-row" for="volume-setting"><span>음량</span><input id="volume-setting" type="range" min="0" max="100" step="1" value="'+Math.round(settings.volume*100)+'" aria-label="음량"><output id="volume-value" for="volume-setting">'+Math.round(settings.volume*100)+'%</output></label></div>'+
      '<details class="settings-storage"><summary>백업 및 복원</summary><p class="save-note">진행 기록은 이 기기에 자동 저장돼요.<br>기기를 바꾸기 전에 백업해 주세요.</p><div class="backup-actions"><button id="backup-export-button" type="button">백업 파일 만들기</button><button id="backup-import-button" type="button">백업에서 복원</button></div></details>';
    $('backup-export-button').addEventListener('click',()=>showModal('backup-export'));
    $('backup-import-button').addEventListener('click',()=>showModal('backup-import'));
    if(legacySession){const old=document.createElement('button');old.type='button';old.className='secondary-button';old.textContent='이전 게임 이어하기 · '+legacySession.level+'단계';old.onclick=async()=>{detachPlayClock();closeModal();setScreen('play',false);await startGarden(legacySession.level,legacySession);};$('modal-content').querySelector('.settings-storage').append(old);}
    $('music-setting').addEventListener('change',e=>{settings.music=e.target.checked;applyAudio();unlockAudio();persist();});
    $('sfx-setting').addEventListener('change',e=>{settings.sfx=e.target.checked;applyAudio();unlockAudio();if(settings.sfx)audio.play('button');persist();});
    $('volume-setting').addEventListener('input',e=>{settings.volume=Number(e.target.value)/100;audio.setVolume(settings.volume);$('volume-value').textContent=e.target.value+'%';});
    $('volume-setting').addEventListener('change',()=>{
      applyAudio();unlockAudio();
      if(settings.sfx&&settings.volume>0)audio.play('button');
      persist();
    });
    $('haptics-setting').addEventListener('change',e=>{settings.haptics=e.target.checked;LumiMobile.setHaptics(settings.haptics);LumiMobile.feedback();persist();});
    modalButton('닫기',closeModal,true);
  }

  $('v2-storage-retry').addEventListener('click',()=>{if(persist()){controls();}});
  $('v2-home-back').addEventListener('click',goHome);
  $('v2-nav').addEventListener('click',event=>{const button=event.target.closest('[data-v2-nav]');if(button)homeAct(button.dataset.v2Nav);});
  $('hint-button').addEventListener('click',showHint);
  $('coach-dismiss').addEventListener('click',()=>dismissSpecialCoach(true));
  $('goal-help').addEventListener('click',()=>showModal(mode==='duel'?'duel-rules':mode==='daily'?'daily-info':'goals'));
  $('score-help').addEventListener('click',()=>showModal(mode==='duel'?'duel-rules':mode==='daily'?'daily-info':'score-info'));
  $('companion-button').addEventListener('click',()=>showModal('character',{type:profile.selectedBuddy}));
  $('finish-next').addEventListener('click',()=>mode==='duel'?showModal('duel-result'):mode==='daily'?showModal('daily-result'):!isCompetition()?resumeCampaign():game.won?(level<TOTAL?openGarden(level+1):showModal('map')):openGarden(level));
  $('finish-retry').addEventListener('click',()=>mode==='duel'?startDuel(false):mode==='daily'?showModal('daily-info'):openGarden(level));
  $('finish-map').addEventListener('click',()=>mode!=='campaign'?goHome():showModal('map'));
  $('finish-result').addEventListener('click',()=>showModal(mode==='duel'?'duel-result':mode==='daily'?'daily-result':game.won?'win':'lose'));
  $('duel-actions').addEventListener('click',event=>{const button=event.target.closest('[data-duel-action]');if(button)performDuelAction(button.dataset.duelAction,button.dataset.item);});
  $('duel-panel').addEventListener('click',event=>{if(mode==='duel'&&event.target.closest('[data-duel-pause]'))$('pause-button').click();});
  $('shuffle-button').addEventListener('click',()=>{
    if(sessionInterrupted || busy || modalType || mode!=='campaign' || shuffles<1 || gameEnded() || !sessionGuard.canWrite() || !hasTimeToAct())return;
    const before=game.collected.slice();playResult(computePlayAction(()=>{const result=game.shuffle();if(result.valid){if(isCompetition())shuffles=game.tools.shuffle;else shuffles--;}return result;}),before,{kind:'shuffle'});
  });
  $('blast-button').addEventListener('click',()=>{
    if(sessionInterrupted || busy || modalType || mode!=='campaign' || blasts<1 || gameEnded() || !sessionGuard.canWrite() || !hasTimeToAct())return;
    clearHints();view.select(null);selectedItem=null;blastMode=!blastMode;controls();setHint();audio.play('select');

  });
  for(const id of ['ranking-button','header-ranking'])$(id).addEventListener('click',()=>showModal('ranking'));
  $('rank-mode').addEventListener('click',()=>showModal(mode==='duel'?'duel-rules':mode==='daily'?'daily-info':'ranking'));
  $('pause-button').addEventListener('click',()=>showModal(mode==='duel'?(duel.finished?'duel-result':'pause'):mode==='daily'&&game.over?'daily-result':game.won?'win':gameEnded()?'lose':'pause'));
  $('help-button').addEventListener('click',()=>showModal(mode==='duel'?'duel-rules':'help'));
  $('story-button').addEventListener('click',()=>showModal('storybook'));
  $('more-button').addEventListener('click',()=>showModal('more'));
  $('promise-button').addEventListener('click',()=>showModal('promise'));
  $('attendance-button').addEventListener('click',()=>showModal('cult-attendance'));
  $('settings-button').addEventListener('click',()=>showModal('settings'));
  $('brand-button').insertAdjacentHTML('beforeend','<span class="vp-mini-logo" aria-hidden="true">'+LumiHome.compactMark()+'</span>');
  $('brand-button').addEventListener('click',goHome);
  for(const id of ['stars-button','map-button'])$(id).addEventListener('click',()=>showModal('map'));
  $('stage-map-button').addEventListener('click',()=>showModal(mode==='duel'?'competition':mode==='daily'?'daily-info':'map'));
  for(const id of ['album-button','side-album-button'])$(id).addEventListener('click',()=>showModal('album'));
  $('friend-card').addEventListener('click',()=>{
    const lines=[LumiArt.characters[profile.selectedBuddy].tagline,'너랑 함께면 매일이 소풍 같아!','작은 행복도, 같이 모아보자.','잘하고 있어. 우리 천천히 가자!'];
    buddy('wink',lines[Math.floor(Math.random()*lines.length)],'greet');audio.play('select');
    pulse($('friend-card'));
  });
  $('sound-button').addEventListener('click',()=>{
    const enabled=settings.volume>0 && (settings.music||settings.sfx);
    if(enabled){
      audibleMix={music:settings.music,sfx:settings.sfx};
      settings.music=false;settings.sfx=false;
    }else{
      if(settings.volume<=0)settings.volume=.55;
      if(!settings.music&&!settings.sfx)Object.assign(settings,audibleMix||{music:true,sfx:true});
    }
    applyAudio();unlockAudio();persist();if(!enabled&&settings.sfx)audio.play('button');
  });
  $('modal-close').addEventListener('click',closeModal);
  $('modal-backdrop').addEventListener('click',e=>{if(e.target===$('modal-backdrop'))closeModal();});
  document.addEventListener('keydown',e=>{
    if(!modalType)return;
    if(e.key==='Escape'){e.preventDefault();closeModal();}
    if(e.key==='Tab'){
      const focusable=[...$('modal').querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),summary')].filter(n=>!n.hidden&&n.getClientRects().length);
      const first=focusable[0],last=focusable.at(-1);
      if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}
    }
  });
  document.addEventListener('visibilitychange',()=>{
    onlineController?.setActive(!document.hidden&&nativeActive&&!sessionInterrupted);
    syncPlayClock();updateAttendance();if(document.hidden)persist();
    if(sessionInterrupted){fx.setPaused(true);audio.suspend(true);return;}
    fx.setPaused(document.hidden || Boolean(modalType && modalType!=='win'));
    audio.suspend(document.hidden || modalType==='pause');
    if(document.hidden){clearHints();LumiMobile.stopFeedback?.();}
  });
  window.addEventListener('pagehide',()=>{onlineController?.close();nativeActive=false;syncPlayClock();persist();clearTimeout(playClockTimer);sessionGuard.release();});
  window.addEventListener('lumi:back',event=>{
    if(sessionInterrupted)return;
    if(backupBusy||recoveryBusy||busy&&!turnInFlight){event.preventDefault();return;}
    if(modalType){event.preventDefault();closeModal();}
    else if(screen==='play'){event.preventDefault();showModal(mode==='duel'&&duel.finished?'duel-result':gameEnded()?(game.won?'win':'lose'):'pause');}
    else if(screen==='online'){event.preventDefault();onlineController?.requestLeave();}
    else if(['garden','duels','ranking'].includes(screen)){event.preventDefault();goHome();}
    else if(!persist())event.preventDefault();
  });
  window.addEventListener('lumi:app-state',e=>{nativeActive=Boolean(e.detail.active);onlineController?.setActive(nativeActive&&!document.hidden&&!sessionInterrupted);syncPlayClock();if(sessionInterrupted){fx.setPaused(true);audio.suspend(true);return;}persist();audio.suspend(!e.detail.active||modalType==='pause');fx.setPaused(!e.detail.active||Boolean(modalType&&modalType!=='win'));if(!e.detail.active){clearHints();LumiMobile.stopFeedback?.();}else{retryRankings();}});
  window.addEventListener('online',retryRankings);
  document.addEventListener('click',event=>{const button=event.target.closest('[data-cult-action]');if(!button||button.disabled)return;if(button.dataset.cultAction==='profile')showModal('cult-profile');});
  if(duelsEnabled)onlineController=LumiOnlineDuelUI.create({
    container:$('online-screen'),request:(route,options)=>ranking.duelRequest(route,options),
    identity:()=>ranking.getIdentity(),buddyType:()=>0,
    cpuTest:LumiCpuDuelTest.enabled()?LumiCpuDuelTest.create({nickname}):null,
    onExit:destination=>setScreen(destination==='home'?'home':onlineReturnScreen,true,true),
    onMainRanking:()=>{onlineController.close();setScreen('ranking',true,true);},
    audio,feedback:kind=>LumiMobile.feedback(kind)
  });
  retryRankings();
  window.LumiEntry?.stage('screen');
  if(ranking.getIdentity()?.nickname)competition.nickname=ranking.getIdentity().nickname;
  if(ranking.getIdentity())competition.onboarded=true;
  await startGarden(storedSession?.level || competition.unlocked,storedSession,{silent:true});
  if(!sessionInterrupted&&!modalType)setScreen('home',false);
  if(!sessionInterrupted&&!hasNickname())showModal('cult-profile');
  if(!sessionInterrupted){
    appReady=true;window.LumiEntry?.complete();tickPlayClock();
    if(initial.recoveryNotice){
      const showRecovery=()=>{if(sessionInterrupted)return;if(window.LumiEntry?.isPreparing()){setTimeout(showRecovery,100);return;}window.LumiEntry?.alert(initial.recoveryNotice,{title:'저장 기록을 확인해 주세요'});};
      showRecovery();
    }
  }
})().catch(error=>{
  console.error('베지팡 시작 오류:',error);
  window.LumiSession?.current?.release();
  const startupMessage='게임을 준비하지 못했어요. 저장된 기록은 유지됩니다. 다시 불러와 주세요.';
  if(window.LumiEntry){window.LumiEntry.fail(startupMessage);return;}
  if(window.LumiEntryBootstrap){window.LumiEntryBootstrap.fail(startupMessage);return;}
  const notice=document.getElementById('session-notice');
  if(notice){
    document.getElementById('session-title').textContent='게임을 다시 불러와 주세요';
    document.getElementById('session-description').textContent='게임을 시작하는 중 연결이나 화면 준비를 마치지 못했어요. 저장된 기록을 다시 확인할게요.';
    document.querySelector('.app-shell').inert=true;
    document.getElementById('modal-backdrop').inert=true;
    notice.hidden=false;
  }
});
