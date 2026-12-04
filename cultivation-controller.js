/* Farming UI orchestration. The app owns its one atomic progress save. */
(function(root){
  'use strict';
  const C=root.LumiCultivation,V=root.LumiCultivationView;
  const $=id=>document.getElementById(id);
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=name=>'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  const messages={NEEDS_SETUP:'먼저 닉네임과 함께할 친구를 정해 주세요.',NO_FERTILIZER:'비료가 부족해요. 퍼즐 한 판을 완성하면 비료 10개를 받아요.',NO_SEED:'이 친구의 씨앗이 아직 없어요. 퍼즐을 완성해 새 씨앗을 만나세요.',PLOT_LOCKED:'퍼즐을 더 완성하면 이 밭도 열려요.',PLOT_OCCUPIED:'먼저 이 친구를 보관하면 새 씨앗을 심을 수 있어요.',EMPTY_PLOT:'씨앗을 심을 밭을 골라 주세요.',HARVEST_READY:'친구가 준비한 선물을 먼저 받아 주세요.',NOT_READY:'비료를 주면 친구가 자라요.',NO_ITEM:'아직 이 아이템이 없어요. 아이템 재배에서 캐릭터를 키워 보세요.',ALREADY_CLAIMED:'오늘 출석 선물은 이미 받았어요.',CLOCK_ROLLBACK:'기기의 날짜를 확인해 주세요. 마지막 출석일 이후에 다시 받을 수 있어요.',DATE_ROLLBACK:'기기의 날짜를 확인해 주세요. 마지막 출석일 이후에 다시 받을 수 있어요.',INVENTORY_FULL:'보관함이 가득 찼어요. 모아 둔 아이템을 먼저 사용해 주세요.',STORAGE_FULL:'친구 보관함이 가득 찼어요.',INVALID_DAY:'기기의 날짜를 확인해 주세요.',ALREADY_SETUP:'친구를 고른 기록이 있어요.'};
  function create(ctx){
    const p=ctx.profile;
    let selectedPlot=0,selectedType=p.selectedBuddy,feedback='',formBusy=false,formError='',nickname=ctx.ranking.getIdentity()?.nickname||ctx.ranking.getPendingRegistration?.()?.nickname||'';
    let renderedBar=null,barMarkup=null;
    const today=()=>C.dayKey(Date.now());
    const state=()=>p.cultivation;
    const allowed=()=>{const s=ctx.status();return !s.sessionInterrupted&&!s.busy&&!formBusy;};
    const context=()=>({profile:p,day:today(),selectedPlot,selectedType,feedback});
    function pendingMarkup(){
      const count=state().pendingClears?.length||0;
      return count?'<section class="cult-pending-rewards"><strong>보관 중인 클리어 선물 '+count+'개</strong><p>가방에 여유가 생기면 이어서 받을 수 있어요.</p><button class="cult-secondary" data-cult-action="claim-pending">보관 선물 받기</button></section>':'';
    }
    function announce(message){
      feedback=message;
      const status=(ctx.status().modalType?$('modal-content').querySelector('.cult-status'):null)||$('v2-home').querySelector('.cult-status, .cult-feedback');
      if(status)status.textContent=message;
      $('announcer').textContent=message;
    }
    function renderGarden(node){
      node.innerHTML=V.garden(state(),context())+pendingMarkup()+'<div class="cult-garden-actions"><button class="cult-primary" data-cult-action="play">'+icon('play')+'퍼즐에서 비료 모으기</button><button class="cult-secondary" data-cult-action="home">홈으로</button></div>';
    }
    function decorateHome(node){
      const target=node.querySelector('.v2-main-action');
      if(target)target.insertAdjacentHTML('afterend',V.homeSummary(state(),context()));
      else node.insertAdjacentHTML('beforeend',V.homeSummary(state(),context()));
    }
    function renderModal(type){
      const s=ctx.status();
      $('modal').classList.add('cult-modal');
      if(type==='cult-profile'){
        ctx.header('WELCOME TO VEGGIE PANG',state().initialized?'함께할 캐릭터':'닉네임과 캐릭터 선택','happy',null);
        $('modal-content').innerHTML=V.profile(state(),{...context(),nickname,selectedType,busy:formBusy,error:formError,registered:Boolean(ctx.ranking.getIdentity())});
        $('modal-close').hidden=!state().initialized;
        $('modal-close').disabled=formBusy;
      }else if(type==='cult-attendance'){
        ctx.header('DAILY GIFT','출석 선물','happy',null);
        $('modal-content').innerHTML=V.attendance(state(),{...context(),day:today()});
        ctx.button('확인',ctx.close,true);
      }else if(type==='cult-items'){
        ctx.header('FRIENDS’ GIFTS','친구가 준비한 아이템','excited',null);
        const usable=s.screen==='play'&&s.mode==='campaign'&&(!s.rankRun||s.rankRun.gameplay==='campaign-v2')&&s.game&&!s.game.won&&!s.game.over;
        $('modal-content').innerHTML=V.inventory(state(),{...context(),activeItem:ctx.selectedItem(),trapTools:usable?s.game.trapTools||0:0,disabled:!usable,playable:usable})+pendingMarkup();
        if(!usable)$('modal-content').insertAdjacentHTML('beforeend','<p class="cult-note">'+(s.rankRun&&s.rankRun.gameplay!=='campaign-v2'?'리그에서는 정해진 기본 도구로 도전해요. 수확 아이템은 모험에서 사용할 수 있어요.':s.mode==='daily'?'일일 도전은 모두 같은 조건으로 진행해요. 모험에서 수확 아이템을 사용해 보세요.':'모험을 시작한 뒤 가방에서 아이템을 고르고 사용할 칸을 눌러 주세요.')+'</p>');
        ctx.button('아이템 재배',()=>{ctx.close();ctx.navigate('garden');});
        ctx.button('돌아가기',ctx.close);
      }
    }
    function rerender(){
      const s=ctx.status();
      if(s.modalType?.startsWith('cult-')){ $('modal-actions').replaceChildren();renderModal(s.modalType); }
      if(s.screen!=='play')ctx.refresh();
      ctx.controls();
    }
    function focusGardenSelection(){
      const selection=$('v2-home').querySelector('.cult-selection');
      selection?.focus({preventScroll:true});
      selection?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    }
    function mutate(operation,options,message){
      if(!allowed())return;
      const result=C[operation](state(),options);
      if(!result.ok){
        const message=messages[result.reason]||'지금은 사용할 수 없어요. 상태를 확인해 주세요.';
        if(operation==='fertilize'&&result.reason==='NO_FERTILIZER'&&ctx.status().screen==='garden'){
          selectedPlot=options.plot;feedback=message;ctx.refresh();focusGardenSelection();
        }
        announce(message);return;
      }
      const previous=state();p.cultivation=result.state;
      if(!ctx.save()){
        p.cultivation=previous;ctx.save();announce('저장 공간을 확인해 주세요. 이번 재료는 사용하지 않았어요.');return;
      }
      feedback=typeof message==='function'?message(result):message;
      ctx.sound(operation==='harvest'?'seedReward':'collect');
      rerender();announce(feedback);
      if(operation==='plant'&&ctx.status().screen==='garden')focusGardenSelection();
      const plot=document.querySelector('#v2-home [data-cult-action="select-plot"][data-plot="'+selectedPlot+'"]');
      if(plot&&['plant','fertilize','harvest','placePlant'].includes(operation)){
        plot.classList.add('cult-celebrate');setTimeout(()=>plot.isConnected&&plot.classList.remove('cult-celebrate'),900);
      }
      return result;
    }
    function profileAlert(message,{select=false}={}){
      const options={title:'닉네임을 확인해 주세요',focus:()=>$('cult-nickname'),select};
      if(root.LumiEntry?.alert)return root.LumiEntry.alert(message,options);
      // Keep an understandable fallback if a stale cached page lacks the UI module.
      if(typeof root.alert==='function')root.alert(message);
      const field=$('cult-nickname');
      if(field){field.focus({preventScroll:true});if(select)field.select();field.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});}
      return Promise.resolve();
    }
    async function finishProfile(){
      if(!allowed())return;
      const field=$('cult-nickname');if(field)nickname=field.value;
      nickname=nickname.normalize('NFKC').trim().replace(/ +/g,' ');
      const length=Array.from(nickname).length;
      if(!nickname||length<2||length>16||!/^[\p{L}\p{N}][\p{L}\p{N} _.-]*[\p{L}\p{N}]$/u.test(nickname)){
        formError=!nickname?'닉네임을 입력해 주세요.':length<2||length>16?'닉네임은 2~16자로 입력해 주세요.':'닉네임은 글자·숫자로 시작하고 끝나야 해요. 가운데 공백, _, -, .을 사용할 수 있어요.';
        renderModal('cult-profile');await profileAlert(formError,{select:Boolean(nickname)});return;
      }
      const selected=selectedType;let errorCode='';formBusy=true;formError='';renderModal('cult-profile');
      try{
        const identity=ctx.ranking.getIdentity();
        if(!identity)await ctx.ranking.register(nickname);
        else if(identity.nickname!==nickname)await ctx.ranking.setNickname(nickname);
        if(ctx.status().sessionInterrupted)return;
        const before=state(),oldType=p.selectedBuddy,first=!before.initialized;
        if(first){
          const setup=C.setup(before,{type:selected,clearedLevels:p.stars.map(n=>n>0)});
          if(!setup.ok)throw Error(messages[setup.reason]||'친구 선택을 저장하지 못했어요.');
          p.cultivation=setup.state;
        }
        p.selectedBuddy=selected;
        if(!ctx.save()){p.cultivation=before;p.selectedBuddy=oldType;ctx.save();throw Error('닉네임은 저장됐어요. 기기 저장 공간을 확인한 뒤 다시 눌러 주세요.');}
        formBusy=false;formError='';$('modal-close').hidden=false;$('modal-close').disabled=false;ctx.close();
        feedback=first?C.CHARACTERS[selected].name+'의 씨앗과 비료 15개를 받았어요. 빈 밭에 첫 씨앗을 심어 보세요.':'이제 '+C.CHARACTERS[selected].name+'와 함께 놀아요!';
        if(first)await ctx.onSetup();else ctx.refresh();
        announce(feedback);
      }catch(error){
        errorCode=error.code||'';
        formError=error.code==='NICKNAME_TAKEN'?'이미 사용 중인 닉네임이에요. 다른 이름을 골라 주세요.':error.code==='REQUEST_TIMEOUT'||error.code==='NETWORK_ERROR'?'닉네임 중복 확인에 연결하지 못했어요. 인터넷 연결을 확인한 뒤 다시 눌러 주세요.':error.message||'닉네임을 확인하지 못했어요. 다시 시도해 주세요.';
      }finally{
        formBusy=false;$('modal-close').disabled=false;
        if(!ctx.status().sessionInterrupted&&ctx.status().modalType==='cult-profile'){
          renderModal('cult-profile');
          if(formError)await profileAlert(formError,{select:['NICKNAME_TAKEN','INVALID_NICKNAME'].includes(errorCode)});
        }
      }
    }
    function dispatch(action,button){
      if(!allowed())return;
      const plot=Number(button?.dataset.plot),type=Number(button?.dataset.type);
      if(button?.dataset.plot!==undefined&&Number.isInteger(plot))selectedPlot=plot;
      if(action==='select-plot'){
        selectedPlot=plot;feedback='';ctx.refresh();
        focusGardenSelection();
      }
      else if(action==='choose-character'){
        nickname=$('cult-nickname')?.value??nickname;selectedType=type;renderModal('cult-profile');
      }else if(action==='finish-profile')finishProfile();
      else if(action==='plant')mutate('plant',{plot,type},C.CHARACTERS[type].name+'의 씨앗을 심었어요. 비료를 주면 쑥쑥 자라요.');
      else if(action==='fertilize')mutate('fertilize',{plot},r=>r.plant.ready?C.CHARACTERS[r.plant.type].name+'가 선물을 준비했어요!':'한 뼘 더 자랐어요. 비료 '+r.cost+'개를 사용했어요.');
      else if(action==='harvest')mutate('harvest',{plot},r=>C.ITEMS.find(i=>i.id===r.reward.itemId).name+' 1개를 받았어요!');
      else if(action==='store-plant')mutate('storePlant',{plot},'친구를 보관했어요. 성장한 모습 그대로 다시 심을 수 있어요.');
      else if(action==='place-plant')mutate('placePlant',{plot,plantId:button.dataset.plantId},'친구가 밭으로 돌아왔어요!');
      else if(action==='recycle-seed')mutate('recycleSeed',{type,count:1},'씨앗 1개를 비료 3개로 바꿨어요.');
      else if(action==='claim-attendance')mutate('claimAttendance',{day:today(),type:p.selectedBuddy},'오늘의 출석 선물을 받았어요! 내일 또 만나요.');
      else if(action==='claim-pending')mutate('claimPending',{},r=>'보관 중인 클리어 선물 '+r.claimed+'개를 받았어요.');
      else if(action==='choose-item'){
        if(ctx.canUseItem(button.dataset.item)){ctx.close();ctx.selectItem(button.dataset.item);}
      }else if(action==='cancel-item')ctx.selectItem(null);
      else if(action==='attendance')ctx.show('cult-attendance');
      else if(action==='inventory')ctx.show('cult-items');
      else if(action==='ranking'&&state().initialized&&ctx.status().modalType==='cult-profile')ctx.show('ranking');
      else if(action==='profile'){nickname=ctx.ranking.getIdentity()?.nickname||ctx.ranking.getPendingRegistration?.()?.nickname||'';selectedType=p.selectedBuddy;formError='';ctx.show('cult-profile');}
      else if(action==='garden'||action==='home'){if(ctx.status().modalType)ctx.close();ctx.navigate(action);}
      else if(action==='play'){if(ctx.status().modalType)ctx.close();ctx.play();}
      else if(action==='competition')ctx.show('competition');
    }
    document.addEventListener('click',event=>{
      const button=event.target.closest('button[data-cult-action]');
      if(!button||button.disabled)return;
      event.preventDefault();dispatch(button.dataset.cultAction,button);
    });
    document.addEventListener('submit',event=>{if(event.target.id==='cult-profile-form'){event.preventDefault();finishProfile();}});
    document.addEventListener('keydown',event=>{
      if(event.target.id==='cult-nickname'&&event.key==='Enter'&&(event.isComposing||event.keyCode===229))event.preventDefault();
    });
    function renderBar(){
      const node=$('cult-item-bar');if(!node)return;
      const s=ctx.status(),g=s.game,active=ctx.selectedItem();
      node.hidden=s.mode!=='campaign'||!g||s.ended||g.won||g.over||Boolean(s.rankRun&&s.rankRun.gameplay!=='campaign-v2');
      if(node.hidden)return;
      const total=Object.values(state().items).reduce((a,b)=>a+b,0),tools=g.trapTools||0;
      const item=C.ITEMS.find(i=>i.id===active),locked=s.busy||s.sessionInterrupted||Boolean(s.modalType);
      const markup='<button data-cult-action="inventory" '+(locked?'disabled':'')+'>'+icon('gift')+'<span>친구 아이템 <b>'+total+'</b></span></button>'+
        (g.trapGoal?'<button class="cult-tool '+(active==='trap-tool'?'is-active':'')+'" data-cult-action="choose-item" data-item="trap-tool" '+(locked||!tools?'disabled':'')+'>'+icon('wand')+'<span>함정 도구 <b>'+tools+'</b></span></button>':'')+
        (active?'<div class="cult-item-aim" role="status"><span>'+esc(active==='trap-tool'?'자물쇠가 있는 함정 칸을 눌러 주세요.':item.name+' · 사용할 칸을 눌러 주세요.')+'</span><button data-cult-action="cancel-item" '+(locked?'disabled':'')+' aria-label="아이템 사용 취소">취소</button></div>':'');
      // Automatic hints do not change this bar. Preserve its focused/touched
      // controls unless inventory, selection or the disabled state changes.
      if(node!==renderedBar||markup!==barMarkup){node.innerHTML=markup;renderedBar=node;barMarkup=markup;}
    }
    return {renderGarden,decorateHome,renderModal,renderBar,dispatch,finishProfile,
      lockClose:()=>formBusy||ctx.status().modalType==='cult-profile'&&!state().initialized,
      needsSetup:()=>!state().initialized,
      rewardMarkup:reward=>reward?'<section class="cult-clear-reward"><span>'+icon('leaf')+'</span><div><strong>비료 +'+reward.fertilizer+' · '+esc(C.CHARACTERS[reward.seedType].name)+' 씨앗 +1</strong><p>'+ (reward.firstClear?'첫 클리어 비료 5개를 더 받았어요.':'')+'재배에서 캐릭터를 키우고 아이템을 받아요.</p></div><button data-cult-action="garden">심으러 가기 ›</button></section>':''};
  }
  root.LumiCultivationController=Object.freeze({create});
})(typeof globalThis!=='undefined'?globalThis:this);
