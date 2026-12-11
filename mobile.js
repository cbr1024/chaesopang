/* Native lifecycle and small tactile cues; the web version remains standalone. */
(function (root) {
  'use strict';
  // One tactile cue per actual impact. Stronger cues may replace weaker ones,
  // never build an asynchronous vibration queue or punish the user with repeated buzzes.
  const PATTERNS=Object.freeze({
    light:{pattern:7,priority:1,hold:38,style:'LIGHT'},
    invalid:{pattern:8,priority:1,hold:55,style:'LIGHT'},
    match:{pattern:10,priority:2,hold:45,style:'LIGHT'},
    cascade:{pattern:14,priority:3,hold:55,style:'MEDIUM'},
    special:{pattern:[13,22,12],priority:4,hold:76,style:'MEDIUM'},
    combo:{pattern:[18,27,19],priority:5,hold:90,style:'HEAVY'},
    fever:{pattern:[13,24,14,24,20],priority:6,hold:114,style:'HEAVY'},
    win:{pattern:[12,36,18,36,24],priority:7,hold:146,notification:'SUCCESS'}
  });
  function createFeedback({now,active,send,cancel}){
    let enabled=true,last=-Infinity,until=-Infinity,priority=0;
    function stop(){try{cancel?.();}catch{}last=-Infinity;until=-Infinity;priority=0;}
    return Object.freeze({
      setEnabled(value){enabled=Boolean(value);if(!enabled)stop();},
      stop,
      feedback(kind='light'){
        if(!enabled||!active())return false;
        const cue=PATTERNS[kind]||PATTERNS.light,t=now();
        if(t-last<18||(t<until&&cue.priority<=priority))return false;
        try{if(send(cue)===false)return false;}catch{return false;}
        last=t;until=t+cue.hold;priority=cue.priority;return true;
      }
    });
  }
  const cap = root.Capacitor;
  const toss = root.LumiToss;
  let appActive=true,webVibrating=false,lastPointer='';
  document.addEventListener('pointerdown',event=>{lastPointer=event.pointerType||'';},{capture:true,passive:true});
  const native = (() => {try{return Boolean(cap?.isNativePlatform?.());}catch{return false;}})();
  const plugin = name => {try{return native ? (cap?.Plugins?.[name] || cap?.registerPlugin?.(name) || null) : null;}catch{return null;}};
  const Haptics = plugin('Haptics'), App = plugin('App'), Orientation = plugin('ScreenOrientation');
  // An optional bridge may be missing, reject asynchronously, or throw before
  // returning a Promise. None of those cases should prevent the web game loading.
  const quiet = operation => {try{Promise.resolve(operation()).catch(() => {});return true;}catch{return false;}};
  const emit = (name, detail) => root.dispatchEvent(new CustomEvent(name, {detail}));
  const tactile=createFeedback({
    now:()=>performance.now(),
    active:()=>appActive&&!document.hidden,
    send:cue=>{
      if(toss)return quiet(()=>toss.feedback(cue));
      const method=cue.notification?'notification':'impact';
      if(typeof Haptics?.[method]==='function')return quiet(()=>Haptics[method](cue.notification?{type:cue.notification}:{style:cue.style}));
      if(typeof navigator.vibrate==='function'&&(lastPointer==='touch'||lastPointer==='pen'||Number(navigator.maxTouchPoints)>0||root.matchMedia('(pointer:coarse)').matches)){
        const ok=navigator.vibrate(Array.isArray(cue.pattern)?cue.pattern.slice():cue.pattern);
        webVibrating=ok!==false;return webVibrating;
      }
      return false;
    },
    cancel:()=>{if(webVibrating){navigator.vibrate?.(0);webVibrating=false;}}
  });
  function handleBack(exit){
    const event=new CustomEvent('lumi:back',{cancelable:true});
    if(root.dispatchEvent(event))quiet(exit);
  }
  const saveBackup = toss ? toss.saveBackup : native ? async (fileName, data) => {
    const filesystem=plugin('Filesystem'),share=plugin('Share');
    if(!filesystem||!share)throw Error('백업 파일을 저장하는 앱 기능을 사용할 수 없어요.');
    const { uri } = await filesystem.writeFile({ path:fileName, data, directory:'CACHE' });
    await share.share({ files:[uri], dialogTitle:'베지팡 복구 파일 저장' });
    return 'share';
  } : null;
  if (native) {
    document.documentElement.classList.add('native-app');
    // The native game stays portrait; browser windows still resize naturally.
    quiet(()=>Orientation?.lock?.({orientation:'portrait'}));
    quiet(()=>App?.addListener?.('appStateChange', state => {appActive=Boolean(state.isActive);if(!appActive)tactile.stop();emit('lumi:app-state', {active:appActive});}));
    quiet(()=>App?.addListener?.('backButton', () => handleBack(()=>App?.exitApp?.())));
  }else if(toss){
    quiet(()=>toss.onBack(()=>handleBack(()=>toss.close())));
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)tactile.stop();});
  root.addEventListener('pagehide',()=>tactile.stop());
  root.LumiMobile = {
    native,
    setHaptics:tactile.setEnabled,
    stopFeedback:tactile.stop,
    feedback:tactile.feedback,
    saveBackup,
    createFeedback
  };
  // Keyboard and browser chrome may resize or pan only the visual viewport.
  // Keep overlays inside that visible area without moving the focused input.
  function visibleViewport(){
    const height=Number(root.visualViewport?.height),top=Number(root.visualViewport?.offsetTop);
    return {
      height:Number.isFinite(height)&&height>0?height:Math.max(0,Number(root.innerHeight)||0),
      top:Number.isFinite(top)?Math.max(0,top):0
    };
  }
  function syncVisibleViewport(){
    const style=document.documentElement?.style;
    if(typeof style?.setProperty!=='function')return;
    const viewport=visibleViewport();
    for(const [name,value] of [['--visible-viewport-height',viewport.height+'px'],['--visible-viewport-top',viewport.top+'px']]){
      if(style.getPropertyValue?.(name)!==value)style.setProperty(name,value);
    }
  }
  // Only the square board shrinks. HUD text and controls keep their readable
  // size; a short window scrolls once the board reaches its usable minimum.
  // The same calculation applies to portrait, wide windows and foldables.
  let fitFrame=0,fitObserver=null;
  function fit() {
    syncVisibleViewport();
    cancelAnimationFrame(fitFrame);
    fitFrame=requestAnimationFrame(()=>{
      fitFrame=0;
      const shell=document.querySelector('.app-shell'),game=document.querySelector('.game'),board=document.querySelector('.board-wrap');
      if(!shell||!game||!board||typeof getComputedStyle!=='function')return;
      if(!game.getClientRects().length||!board.clientWidth)return;
      shell.style.removeProperty('--mobile-board-width');
      const number=value=>Number.parseFloat(value)||0;
      const css=getComputedStyle(shell),gameCss=getComputedStyle(game);
      const rect=game.getBoundingClientRect(),boardRect=board.getBoundingClientRect();
      const header=document.querySelector('.app-header')?.getBoundingClientRect().height||0;
      const footer=document.querySelector('.page-footer')?.getBoundingClientRect().height||0;
      const warning=document.querySelector('.v2-storage-warning')?.getBoundingClientRect().height||0;
      const layout=document.querySelector('.game-layout'),layoutCss=layout?getComputedStyle(layout):null;
      const pads=number(css.paddingTop)+number(css.paddingBottom)+(layoutCss?number(layoutCss.paddingTop)+number(layoutCss.paddingBottom):0);
      const maxBoard=number(css.getPropertyValue('--play-board-max'))||420;
      const minBoard=number(css.getPropertyValue('--play-board-min'))||308;
      const availableWidth=Math.min(maxBoard,
        game.clientWidth-number(gameCss.paddingLeft)-number(gameCss.paddingRight),
        shell.clientWidth-number(css.paddingLeft)-number(css.paddingRight));
      if(availableWidth<=0)return;
      const viewportHeight=visibleViewport().height;
      const availableHeight=viewportHeight-header-footer-warning-pads-Math.max(0,rect.height-boardRect.height)-8;
      const minimum=Math.min(minBoard,availableWidth);
      const value=Math.floor(Math.max(minimum,Math.min(availableWidth,availableHeight)))+'px';
      if(shell.style.getPropertyValue('--board-fit-size')!==value)shell.style.setProperty('--board-fit-size',value);
    });
  }
  root.LumiMobile.fit=fit;
  root.addEventListener('resize',fit,{passive:true});
  root.visualViewport?.addEventListener?.('resize',fit,{passive:true});
  root.visualViewport?.addEventListener?.('scroll',syncVisibleViewport,{passive:true});
  document.addEventListener('DOMContentLoaded',()=>{
    fit();requestAnimationFrame(fit);
    if(root.ResizeObserver){fitObserver=new root.ResizeObserver(fit);const game=document.querySelector('.game');if(game)fitObserver.observe(game);}
  });
})(window);

/* Android's app-private DATA directory survives WebView cache eviction.
 * Keep two generations, separate from credentials and shared backup files.
 * The synchronous commit stays authoritative on every platform. */
(function (root) {
  'use strict';
  const cap = root.Capacitor;
  if (!root.LumiMobile?.native || root.LumiToss || !cap) return;
  const names = ['veggiepang-play-0.json', 'veggiepang-play-1.json'];
  const directory = 'DATA', encoding = 'utf8';
  let files, previous = null, version = 0, pending = null, writing = null, initialized = false;
  const commitAllowed = () => (!root.LumiSession?.current || root.LumiSession.current.canWrite()) &&
    root.localStorage.getItem(root.LumiProgress.RESTORE_KEY) === null;
  function ownerId() {
    const raw = root.localStorage.getItem('lumi.ranking.identity.v1');
    if (!raw) return null;
    return JSON.parse(raw)?.player?.id ?? null;
  }
  function same(a,b) { return a && b && a.owner === b.owner && a.data === b.data; }
  async function writePending() {
    while (pending) {
      const item = pending;
      pending = null;
      if (same(previous,item)) continue;
      if (!commitAllowed() || root.localStorage.getItem(root.LumiProgress.KEY) !== item.data) continue;
      const next = version + 1;
      const path = names[next % names.length];
      const data = JSON.stringify({format:1, sequence:next, ...item});
      // Never replace the previous slot until the other one reads back intact.
      await files.writeFile({path, directory, encoding, data});
      const check = await files.readFile({path, directory, encoding});
      if (check.data !== data) throw Error('저장한 기록을 확인하지 못했어요.');
      previous = item;
      version = next;
    }
  }
  function queue(data) {
    if (!initialized || !data) return;
    try {
      const item = {data,owner:ownerId()};
      if (!writing && same(previous,item)) return;
      pending = item;
      if (!writing) {
        writing = writePending().catch(() => {
          // The normal WebView commit is still intact. Retry on the next save.
          root.dispatchEvent(new root.CustomEvent('lumi:device-write-error'));
        }).finally(() => { writing = null; if (pending) queue(pending.data); });
      }
      return writing;
    } catch { /* A mirror failure cannot undo a committed WebView save. */ }
  }
  async function prepare() {
    const progress = root.LumiProgress;
    const local = root.localStorage;
    const missing = () => local.getItem(progress.KEY) === null && local.getItem(progress.PREVIOUS_KEY) === null;
    try {
      files = cap.Plugins?.Filesystem || cap.registerPlugin?.('Filesystem');
      if (!files?.readdir || !files?.readFile || !files?.writeFile) throw Error('Filesystem unavailable');
      const {files:entries} = await files.readdir({path:'',directory});
      const present = names.filter(name => entries.some(e => e.name === name));
      const valid = [];
      for (const path of present) {
        const result = await files.readFile({path,directory,encoding});
        let item;
        try { item = JSON.parse(result.data); } catch { continue; }
        if (item?.format > 1) throw Error('Unsupported device record');
        if (item?.format !== 1 || !Number.isSafeInteger(item.sequence) || item.sequence < 1 ||
            names[item.sequence % 2] !== path || typeof item.data !== 'string') continue;
        let payload;
        try { payload = JSON.parse(item.data); } catch { continue; }
        const state = progress.inspectEnvelope(payload);
        if (state.unsupported) throw Error('Unsupported device save');
        if (state.valid) valid.push(item);
      }
      const latest = valid.sort((a,b) => b.sequence - a.sequence)[0];
      if (latest) {
        previous = latest;
        version = latest.sequence;
        if (missing()) {
          const owner = ownerId();
          if (!commitAllowed() || owner != null && latest.owner !== owner) throw Error('Owner changed');
          local.setItem(progress.KEY,latest.data);
          if (local.getItem(progress.KEY) !== latest.data) throw Error('Could not recover progress');
        }
      } else if (present.length && missing()) throw Error('Unreadable device records');
      initialized = true;
    } catch {
      if (missing()) throw Error('기기에서 기록을 불러올 수 없어요. 저장 공간을 확인하고 다시 시도해 주세요.');
      root.dispatchEvent(new root.CustomEvent('lumi:device-write-error'));
    }
  }
  root.LumiDeviceProgress = Object.freeze({prepare,queue});
})(window);
