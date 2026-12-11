/* First paint, startup failures and focused confirmation alerts. */
(function(root){
  'use strict';
  const doc=root.document;
  const $=id=>doc.getElementById(id);
  const stages=['assets','records','screen'];
  const labels={assets:'게임을 불러오는 중',records:'기록을 불러오는 중',screen:'퍼즐을 준비하는 중'};
  const progress={assets:12,records:48,screen:82};
  let prepared=false;
  let phase='assets',finished=false,failed=false,pendingAlert=null;
  const bootstrap=root.LumiEntryBootstrap;
  const startedAt=bootstrap?.startedAt??root.performance.now();
  const minimumVisibleMs=900;
  const live=()=>!finished;
  const frame=callback=>typeof root.requestAnimationFrame==='function'?root.requestAnimationFrame(callback):root.setTimeout(callback,0);
  function paint(){
    const screen=$('startup-screen');if(!screen)return;
    screen.hidden=finished;
    screen.dataset.state=failed?'error':'loading';
    screen.setAttribute('aria-busy',String(!finished&&!failed));
    if(!failed&&$('startup-step'))$('startup-step').textContent=labels[phase];
    const indicator=$('startup-spinner'), fill=$('startup-fill');
    if(fill && indicator){
      const percent=prepared?100:progress[phase];
      indicator.setAttribute('aria-valuenow',String(percent));
      fill.style.width=percent+'%';
    }
    const index=stages.indexOf(phase);
    for(const node of screen.querySelectorAll('[data-startup-stage]')){
      const order=stages.indexOf(node.dataset.startupStage);
      node.dataset.state=order<index?'done':order===index?(failed?'error':'current'):'waiting';
      if(order===index)node.setAttribute('aria-current','step');else node.removeAttribute('aria-current');
    }
    if($('startup-retry'))$('startup-retry').hidden=!failed;
    if($('startup-error'))$('startup-error').hidden=!failed;
    if($('startup-spinner'))$('startup-spinner').hidden=failed;
  }
  function stage(next){
    if(finished||failed||!stages.includes(next))return;
    if(stages.indexOf(next)<stages.indexOf(phase))return;
    phase=next;paint();
  }
  function hide(focusForm=false){
    finished=true;
    if(bootstrap)bootstrap.ready=true;
    paint();
    doc.documentElement.classList.remove('entry-pending');
    const field=focusForm?$('cult-nickname'):null;
    if(field&&!field.disabled&&field.getClientRects().length&&!field.closest('[inert]'))field.focus({preventScroll:true});
  }
  function complete(){
    if(failed||finished)return;
    phase='screen';paint();
    // Give the app's saved-record preparation a brief, recognizable first screen.
    // Slow preparation is never cut short and errors keep their retry screen.
    const remaining=Math.max(0,minimumVisibleMs-(root.performance.now()-startedAt));
    root.setTimeout(()=>frame(()=>{
      if(failed||finished)return;
      prepared=true;paint();
      root.setTimeout(()=>frame(()=>{if(!failed&&!finished)hide(true);}),380);
    }),Math.max(0,remaining-380));
  }
  function handoff(){
    if(pendingAlert)dismissAlert(false);
    // A session-ownership warning is a completed handoff, not a loading error.
    hide();
  }
  function fail(message){
    if(finished)return;
    failed=true;
    if(pendingAlert)dismissAlert(false);
    paint();
    const text=String(message||'게임을 준비하지 못했어요. 연결을 확인한 뒤 다시 불러와 주세요.');
    if($('startup-error'))$('startup-error').textContent=text;
    if($('startup-step'))$('startup-step').textContent='준비를 마치지 못했어요';
    frame(()=>$('startup-retry')?.focus({preventScroll:true}));
  }
  function restoreFocus(request){
    let target=typeof request.focus==='function'?request.focus():request.focus;
    if(!target?.isConnected)target=request.previous?.isConnected?request.previous:null;
    if(!target||target.disabled||target.closest('[inert]'))return;
    target.focus({preventScroll:true});
    if(request.select&&typeof target.select==='function')target.select();
    if(target.getClientRects().length)target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});
  }
  function dismissAlert(restore=true){
    const request=pendingAlert;if(!request)return;
    pendingAlert=null;
    const dialog=$('entry-alert');
    if(dialog){
      if(dialog.open&&typeof dialog.close==='function')dialog.close();
      dialog.removeAttribute('open');dialog.hidden=true;delete dialog.dataset.fallback;
    }
    if($('entry-alert-shade'))$('entry-alert-shade').hidden=true;
    if(restore)restoreFocus(request);
    request.resolve();
  }
  function alert(message,options={}){
    if(pendingAlert)return pendingAlert.promise;
    const dialog=$('entry-alert'),ok=$('entry-alert-confirm');
    if(!dialog||!ok){
      // A damaged/old cached document can still explain the input error.
      if(typeof root.alert==='function')root.alert(String(message));
      restoreFocus({...options,previous:doc.activeElement});
      return Promise.resolve();
    }
    let resolve;const promise=new Promise(done=>{resolve=done;});
    pendingAlert={...options,previous:doc.activeElement,resolve,promise};
    $('entry-alert-title').textContent=String(options.title||'확인해 주세요');
    $('entry-alert-message').textContent=String(message);
    dialog.hidden=false;
    try{
      if(typeof dialog.showModal!=='function')throw Error('dialog fallback');
      dialog.showModal();
    }catch{
      dialog.dataset.fallback='true';dialog.setAttribute('open','');
      if($('entry-alert-shade'))$('entry-alert-shade').hidden=false;
    }
    ok.focus({preventScroll:true});
    return promise;
  }
  function captureKeys(event){
    if(pendingAlert){
      if(event.isComposing)return;
      if(['Tab','Enter','Escape'].includes(event.key)){
        event.preventDefault();event.stopImmediatePropagation();
        if(event.key==='Tab')$('entry-alert-confirm')?.focus({preventScroll:true});else dismissAlert();
      }
    }else if(live()&&['Tab','Enter','Escape'].includes(event.key)){
      event.preventDefault();event.stopImmediatePropagation();
      if(failed){if(event.key==='Enter')root.location.reload();else $('startup-retry')?.focus({preventScroll:true});}
    }
  }
  root.addEventListener('keydown',captureKeys,true);
  root.addEventListener('focusin',event=>{
    // Deferred app initialization must not focus a form behind a failed startup.
    if(!live()||!failed||$('startup-screen')?.contains(event.target))return;
    event.stopImmediatePropagation();
    $('startup-retry')?.focus({preventScroll:true});
  },true);
  root.addEventListener('lumi:back',event=>{
    if(pendingAlert){event.preventDefault();event.stopImmediatePropagation();dismissAlert();}
    // Loading itself does not trap the host's exit/back command.
  },true);
  function mount(){
    $('entry-alert-confirm')?.addEventListener('click',()=>dismissAlert());
    $('entry-alert')?.addEventListener('cancel',event=>{event.preventDefault();dismissAlert();});
    $('entry-alert')?.addEventListener('close',()=>{if(pendingAlert&&!$('entry-alert').open)dismissAlert();});
    $('startup-retry')?.addEventListener('click',()=>root.location.reload());
    paint();
    if(bootstrap?.failure)fail(bootstrap.failure);
  }
  root.LumiEntry=Object.freeze({stage,complete,handoff,fail,alert,isAlertOpen:()=>Boolean(pendingAlert),isPreparing:live});
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})(window);
