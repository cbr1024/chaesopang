/* 채소팡 · 햇살밭의 밭뭉치. Soft dimensional produce for all board sizes. */
(function (root) {
  'use strict';
  // Numeric slots and legacy ids stay fixed so existing collections and saves
  // retain their ownership. Display names, species and artwork are the new cast.
  const characters = [
    {"id":"moru","kind":"cabbage","species":"양배추","name":"포포","en":"POPO","tagline":"내 잎 한 장, 네 자리 한 칸.","personality":"준비를 잘하는 살뜰한 집 지킴이. 걱정이 많아 부탁하기보다 혼자 짐을 챙겨요.","signature":"포개진 초록 잎 모자, 접힌 지도 잎, 둥근 크림빛 얼굴","color":"#59b875","lightColor":"#eaf6e1","story":"겹겹이 접힌 양배추 잎에 첫 빛씨앗이 깃들어 깨어났어요. 잎 사이에 작은 지도와 친구들의 약속을 넣어 둡니다.","type":0,"want":"어떤 여행을 해도 여섯 친구가 편히 돌아올 집을 만들고 싶어요.","flaw":"친구를 아끼는 만큼 모든 짐을 혼자 들려 해요.","gift":"접힌 잎 지도로 길을 기억하고, 넓은 잎을 펼쳐 쉴 자리를 만들어요.","relationship":{"with":1,"text":"캐로가 서두르면 지도가 엉망이 되지만, 캐로가 길을 잃으면 가장 먼저 잎을 펼쳐 줘요."},"family":"채소"},
    {"id":"pomi","kind":"carrot","species":"당근","name":"캐로","en":"CARO","tagline":"먼저 갈게! …아, 같이 가자!","personality":"새 길을 발견하면 몸부터 통통 뛰는 탐험가. 신나면 설명을 끝까지 듣지 못해요.","signature":"통통한 주황 쐐기 몸, 세 갈래 초록 잎, 짧은 당근 줄무늬","color":"#f3903d","lightColor":"#fff0dd","story":"흙 위로 처음 고개를 내민 날, 빛씨앗을 쫓아 통통 뛰기 시작했어요. 머리의 세 잎은 바람이 오는 쪽으로 먼저 기울어요.","type":1,"want":"아무도 찾지 못한 지름길을 발견해 친구들에게 보여 주고 싶어요.","flaw":"신나서 먼저 달려가느라 뒤에서 부르는 목소리를 놓쳐요.","gift":"작은 틈과 먼 길을 잘 찾아내고, 망설이는 첫걸음을 가볍게 만들어요.","relationship":{"with":0,"text":"포포의 준비가 길게 느껴지지만, 막상 헤매면 그 지도가 든든해요. 이제 먼저 달린 뒤 꼭 돌아봐요."},"family":"채소"},
    {"id":"bobo","kind":"apple","species":"사과","name":"루비","en":"RUBY","tagline":"조금 달라도, 반짝일 수 있어.","personality":"빛과 모양을 가지런히 맞추는 작은 수선가. 자기 것의 작은 흠은 유난히 신경 써요.","signature":"움푹 팬 사과 머리, 휘어진 갈색 꼭지, 한 장의 잎, 진홍빛 몸","color":"#df4e60","lightColor":"#ffeaeb","story":"첫 아침빛이 사과의 움푹한 꼭지에 고이자 눈을 떴어요. 휘어진 꼭지를 몰래 반듯하게 세우며 반짝이는 것들을 수선합니다.","type":2,"want":"낡은 온실을 누구나 구경하고 싶은 반짝이는 곳으로 만들고 싶어요.","flaw":"완벽하지 않다고 느끼면 시작한 것을 감추거나 혼자 다시 해요.","gift":"빛이 들어오는 각도와 작은 조각들의 연결을 잘 찾아요.","relationship":{"with":5,"text":"포테의 점 세 개를 별자리라고 불러요. 포테와 함께 있으면 반듯하지 않은 모양도 다르게 보여요."},"family":"과일"},
    {"id":"dudu","kind":"tomato","species":"토마토","name":"토마","en":"TOMA","tagline":"작은 목소리도, 들려줄게.","personality":"물소리와 친구의 기분을 잘 알아채는 관찰자. 자기 부탁은 목 안에서 맴돌아요.","signature":"낮고 넓은 산호빛 몸, 다섯 잎 별 꼭지 모자, 작은 오목 입","color":"#f46b50","lightColor":"#ffede5","story":"별 모양 꼭지에 맺힌 이슬을 빛씨앗이 톡 건드려 깨어났어요. 조용히 귀 기울이면 땅 아래 흐르는 물소리도 들을 수 있습니다.","type":3,"want":"마른 수로를 되살리고, 자기 발견을 친구들에게 직접 들려주고 싶어요.","flaw":"다른 친구를 방해할까 봐 필요한 부탁도 망설여요.","gift":"작은 물소리와 친구의 표정 변화를 가장 먼저 알아채요.","relationship":{"with":4,"text":"나나가 농담 뒤에 숨긴 마음을 들어 줘요. 나나도 토마가 말을 꺼낼 때까지 조용히 기다려 줍니다."},"family":"채소"},
    {"id":"lulu","kind":"banana","species":"바나나","name":"나나","en":"NANA","tagline":"웃어도 좋고, 쉬어도 좋아!","personality":"구부러진 몸으로 엉뚱한 포즈를 만드는 분위기 메이커. 조용한 순간에는 혼자 남을까 걱정해요.","signature":"포동한 초승달 바나나 몸, 작은 갈색 꼭지, 접힌 노란 껍질 망토","color":"#edc83f","lightColor":"#fff8d5","story":"길쭉한 바나나에 빛씨앗이 내려앉자 반달처럼 몸을 구부려 인사했어요. 접힌 껍질 망토에 친구를 위한 작은 리본을 넣어 둡니다.","type":4,"want":"모두가 머무르고 싶은 축제를 열고, 내일도 함께 만나고 싶어요.","flaw":"계속 웃겨야 친구들이 좋아할 거라 생각해 무서운 마음도 농담으로 감춰요.","gift":"리본으로 서로의 위치를 알려 주고, 뜻밖의 몸짓으로 굳은 분위기를 풀어요.","relationship":{"with":3,"text":"토마와 있으면 웃기지 않아도 편안해요. 토마가 먼저 부탁할 때는 농담을 멈추고 끝까지 들어요."},"family":"과일"},
    {"id":"pio","kind":"potato","species":"감자","name":"포테","en":"POTE","tagline":"천천히 가도, 꼭 닿을 거야.","personality":"손으로 바닥을 짚어 길을 기억하는 든든한 친구. 자기 보폭이 친구들을 늦출까 봐 걱정해요.","signature":"비대칭 콩 모양 감자 몸, 작은 점 세 개, 낮은 새싹, 따뜻한 모래빛","color":"#cca476","lightColor":"#fbf0dd","story":"깊은 흙 속에 오래 머문 빛씨앗에서 깨어났어요. 햇살을 늦게 만난 대신, 보이지 않는 뿌리와 돌길을 손끝으로 기억합니다.","type":5,"want":"기억해 둔 길을 따라 친구들을 무사히 집으로 안내하고 싶어요.","flaw":"자기 걸음이 느리다는 이유로 짐이 된다고 생각해 쉬자는 말도 참아요.","gift":"땅의 작은 울림으로 숨은 길을 찾고, 울퉁불퉁한 돌의 쓰임을 알아봐요.","relationship":{"with":2,"text":"루비가 자기 점을 별자리라고 불러 준 날을 기억해요. 루비가 지치면 말없이 기댈 자리를 내어 줘요."},"family":"채소"}
  ];
  const names=characters.map(c=>c.name),colors=characters.map(c=>c.color);
  // These are identity rules, shared by the game, character pages and future
  // animation production. Motion is applied to inner groups, never tile poses.
  const sensory=Object.freeze([
    {type:0,motif:'잎빛',motion:'감싸듯 한 번 크게 숨쉬기',sound:'포근한 나무 울림',shape:'leaf',beat:'후우 · 포옹'},
    {type:1,motif:'씨앗빛',motion:'살짝 웅크린 뒤 잎이 늦게 통통',sound:'짧은 우드블록 두 박',shape:'seed',beat:'톡 · 토독'},
    {type:2,motif:'하트빛',motion:'조심스레 기울고 꼭지가 뒤따라오기',sound:'맑은 유리 차임',shape:'heart',beat:'팅 · 반짝'},
    {type:3,motif:'별이슬빛',motion:'작게 끄덕인 뒤 별 꼭지가 퍼지기',sound:'둥근 물방울 음',shape:'star',beat:'또롱 · 톡'},
    {type:4,motif:'반달빛',motion:'반달 몸의 좌우 리듬과 망토의 늦은 흔들림',sound:'가벼운 마림바 엇박',shape:'crescent',beat:'따라 · 랑'},
    {type:5,motif:'몽글빛',motion:'넓게 눌렸다 천천히 돌아오는 무게감',sound:'낮고 따뜻한 펠트 톤',shape:'bubble',beat:'퐁 · 둥'}
  ].map(Object.freeze));
  const chapterBuds=Object.freeze(['새싹 봉오리','물방울 봉오리','유리빛 봉오리','리본 봉오리','등불 봉오리']);
  // The 100-unit viewBox and six type indices match the original board renderer.
  const palette = [
   ['f4ffd4','b8f879','75d657','3aa653','267744','deff87'],
   ['fff3be','ffd16e','ff9f31','ee701f','b94b1d','ffdc72'],
   ['ffe6ed','ff91a9','fb5172','de2956','a62b51','ffad9a'],
   ['ffe6ca','ffa974','ff754b','e64a2d','b3392b','ffc182'],
   ['fffbd5','ffef86','ffdc36','efb320','b6811f','fff58b'],
   ['fff1d2','ffd59f','e8b073','c68147','995736','ffd28a']
  ];
  const shapes = [
   'M24 29C27 18 40 13 50 18C61 13 73 18 77 27C87 28 92 40 89 49C96 61 88 78 77 81C72 91 58 92 50 90C37 93 25 89 21 82C10 76 5 62 11 50C8 39 14 31 24 29Z',
   'M18 47C17 31 31 24 49 24C69 23 84 31 82 48C81 64 67 83 57 90C53 93 47 94 42 89C31 80 18 62 18 47Z',
   'M50 31C43 30 40 23 27 26C13 29 6 46 12 65C17 82 28 95 43 90Q50 88 57 90C72 95 84 82 89 64C95 45 88 29 74 25C63 22 57 31 50 31Z',
   'M50 32C36 28 18 34 12 46C2 60 9 78 23 85C31 89 40 90 50 89C62 91 74 89 82 83C94 75 97 58 88 46C81 34 65 29 50 32Z',
   'M51 19C71 15 90 34 89 55C89 79 69 94 46 92C27 91 13 78 11 67C10 62 15 60 20 64Q35 73 45 60C33 48 30 24 51 19Z',
   'M15 46C14 34 24 27 35 27C43 18 57 20 65 26C77 25 88 37 86 47C93 62 84 82 71 85C66 92 53 93 45 90C34 93 23 86 21 80C9 74 7 56 15 46Z'
  ];
  const kinds=['cabbage','carrot','apple','tomato','banana','potato'];
  let serial=0;
  const clean=id=>String(id||`produce-${++serial}`).replace(/[^a-zA-Z0-9_-]/g,'-');
  function sprite(type,idPrefix,mood='idle'){
   const t=Math.min(5,Math.max(0,Math.floor(Number(type)||0)));
   const c=palette[t],s=shapes[t],p=clean(idPrefix);
   if(!['idle','happy','wink','sleep','excited'].includes(mood))mood='idle';
   const url=k=>'url(#'+p+'-'+k+')';
   const dot=(x,y,a,b,f,o=1,d=0)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+f+'" opacity="'+o+'"'+(d?' transform="rotate('+d+' '+x+' '+y+')"':'')+'/>';
   const path=(d,f,a='')=>'<path d="'+d+'" fill="'+f+'" '+a+'/>';
   const stroke=(d,f,w,o=1)=>path(d,'none','stroke="'+f+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+w+'" opacity="'+o+'"');
   const grad=(k,x,y,r,steps)=>'<radialGradient id="'+p+'-'+k+'" cx="'+x+'%" cy="'+y+'%" r="'+r+'%">'+steps.map(([off,hex,o=1])=>'<stop offset="'+off+'" stop-color="#'+hex+'" stop-opacity="'+o+'"/>').join('')+'</radialGradient>';
   const inClip=parts=>'<g clip-path="'+url('cut')+'">'+parts+'</g>';
   const defs='<defs>'+
   grad('body',31,19,85,[[0,c[0]],[.235,c[1]],[.53,c[2]],[.825,c[3]],[1,c[4]]])+
   grad('bottom',46,99,57,[[0,c[5],.34],[.29,c[5],.12],[.69,c[5],0]])+
   grad('velvet',47,33,67,[[0,c[0],.12],[.51,c[0],.015],[.75,c[4],.035],[1,c[4],.31]])+
   grad('mitt',46,16,91,[[0,c[1]],[.46,c[2]],[.9,c[3]],[1,c[4]]])+
   grad('shoe',42,8,94,[[0,c[2]],[.57,c[3]],[1,c[4]]])+
   grad('light',38,23,60,[[0,'fffee8',.84],[.43,c[0],.35],[.8,c[0],0],[1,c[5],.05]])+
   grad('shadow',50,50,50,[[0,'574466',.38],[.48,'63567a',.21],[1,'796491',0]])+
   grad('leaf',31,16,88,[[0,'f1ffbf'],[.29,'bcf16c'],[.67,'70cc4f'],[1,'329554']])+
   grad('fern',26,18,90,[[0,'bff78a'],[.32,'80dc5c'],[.7,'45ae4d'],[1,'227547']])+
   grad('cream',t===4?36:43,28,75,[[0,'fffde0'],[.43,t===4?'fff5a2':'eaffb1'],[.8,t===4?'ffe469':'c1ed81'],[1,t===4?'ffa932':'8cce5b']])+
   grad('eye',35,24,82,[[0,'6a4050'],[.73,'3f2938'],[1,'523141']])+
   grad('cheek',50,50,50,[[0,t===2||t===3?'ffd1a3':'ff8792',.92],[.6,t===2||t===3?'ffb69e':'ff8792',.64],[1,'ff8990',0]])+
   grad('glint',40,28,75,[[0,'fffefa',.88],[.54,'fffde8',.58],[1,'fffde9',.1]])+
   '<clipPath id="'+p+'-cut">'+path(s,'white')+'</clipPath></defs>';
   const lime=url('leaf'),green=url('fern'),sun='#f2ffbf',ink='#532f40';
   const crown=[
   '',
   dot(36,21,7.6,15.3,green,1,-44)+dot(63,21,7.5,15.7,green,1,42)+dot(49,18,8,14.5,lime,1,-3)+stroke('M33 15Q38 20 41 26M49 11L49 22M60 23L67 15',sun,1.8,.75),
   stroke('M48 34Q45 21 52 14','#905139',6.4)+stroke('M47 22Q47 17 51 15','#edbe76',2.2,.9)+path('M51 24C55 15 62 7 78 12C74 23 65 29 51 24Z',lime)+stroke('M55 24Q60 20 70 16','#4ca554',1.65,.7),
   '',
   stroke('M54 24L50 14L54 13','#a86b2d',7.4)+stroke('M49 15L52 20','#f7cb72',2.2),
   stroke('M51 27L51 19','#41844c',4)+path('M50 22Q53 8 70 11Q66 26 50 22Z',lime)+path('M50 22Q35 25 32 13Q44 11 50 22Z',green)+stroke('M53 21L62 15M39 17L45 20',sun,1.5,.78)][t];
   const body=path(s,'#'+c[4],'transform="translate(0 2.12)" opacity=".9"')+
   path(s,url('body'),'stroke="#'+c[4]+'" stroke-width=".98" stroke-opacity=".74"')+path(s,url('bottom'))+
   inClip(path(s,'none','transform="translate(0 -2.2)" stroke="#fff5cb" stroke-opacity=".13" stroke-width="3"'));
   const feetSpec=[[34,66,88.6,7.7],[39,61,87.6,7.9],[34,66,88.8,8],[34,66,88.2,8.2],[37,66,87.6,7.8],[35,65,88.4,8.1]][t];
   const feet='<g class="produce-feet">'+[-1,1].map((side,i)=>{
     const x=feetSpec[i],y=feetSpec[2],rx=feetSpec[3];
     return dot(x,y+.95,rx,5.72,'#'+c[4],.88,side*8)+dot(x,y,rx,5.72,url('shoe'),1,side*8);
   }).join('')+'</g>';
   // The small paws hug the lower contour. Broad shading keeps them clear of the blush.
   const handSpec=[[23,77,73.5,5.7,7.3],[29.7,70.3,68.5,5.25,7.1],[19.5,80.5,70.6,5.5,7.35],[17.4,82.6,72.1,5.85,7.1],[42,79.6,68.3,5.4,6.6],[20,80,70.8,5.7,7.2]][t];
   const hands='<g class="produce-hands">'+[-1,1].map((side,i)=>{
     const x=handSpec[i],y=handSpec[2],rx=handSpec[3],ry=handSpec[4];
     const hand='M-5.9 -1.3C-7.6 -9.6 -1.4 -9.3 3 -5C6.2 -2.2 7.9 3.3 5.4 5.7C1.9 9.1 -4.6 5.8 -5.9 -1.3Z';
     return '<g transform="translate('+x+' '+y+') scale('+(-side*rx/5.65)+' '+ry/7+')">'+
       path(hand,'#'+c[4],'opacity=".32" transform="translate(0 1.5)"')+
       path(hand,url('mitt'),'opacity=".92"')+'</g>';
   }).join('')+'</g>';
   const detail=[
   '<g class="produce-leaf-folds">'+
   path('M17 43Q17 29 31 29Q37 18 50 25Q65 16 73 32Q87 38 82 54L67 74L36 79L18 60Z',green)+
   path('M22 46C23 34 36 28 47 33C58 23 76 32 78 46Q85 75 51 85C29 83 16 62 22 46Z',url('cream'))+
   path('M13 39C23 41 26 49 29 60Q33 78 56 85C30 93 5 72 13 39Z',green)+
   path('M86 40C94 72 75 94 36 88Q65 82 71 59Q76 43 86 40Z',lime)+
   stroke('M16 47Q22 70 41 80M83 49Q78 69 61 80','#d8ffa3',2.4,.63)+
   stroke('M23 64L23 58M73 69L78 66M33 28Q38 24 42 26M57 25Q61 24 65 27',sun,1.6,.64)+'</g>',
   '<g class="produce-carrot-grooves">'+stroke('M22 45L30 45M67 39L76 38M34 72L39 73M61 79L65 77','#bf5e24',2.45,.58)+stroke('M23 47L28 47M68 41L75 40M35 74L39 75','#ffdb84',1.45,.64)+'</g>',
   '<g class="produce-apple-skin">'+stroke('M42 29Q50 35 59 29','#cb2c53',2.5,.51)+stroke('M44 33Q50 36 57 32','#ffbca7',1.5,.59)+'</g>',
   '<g class="produce-tomato-sepal"><g class="produce-tomato-crown">'+
   path('M48 32C43 27 33 24 29 26C30 31 35 33 42 35Q31 36 28 43Q39 45 47 38Q46 46 52 49Q58 45 55 38Q66 44 74 40Q70 34 59 34Q67 29 67 24Q58 24 53 31L49 27Z','#b33522','opacity=".37" transform="translate(0 1)"')+
   path('M47 30C41 23 32 22 28 25Q30 31 41 33Q29 34 27 41Q37 44 46 37C46 41 48 46 52 46Q57 45 55 36Q67 42 75 38Q72 32 59 32Q69 27 68 22Q58 21 53 29Q54 21 48 20Q44 21 47 30Z',green)+
   path('M30 25Q41 23 49 31Q57 23 67 22Q59 32 51 34Q37 33 30 25Z',lime)+
   stroke('M33 39Q40 35 49 34L52 42M55 34L68 37M50 32L49 24',sun,1.65,.71)+'</g></g>',
   '<g class="produce-banana-peel">'+path('M41 35C43 17 69 16 78 44C81 60 73 72 52 73Q55 62 46 53Q39 44 41 35Z',url('cream'))+'<g class="produce-peel-tips">'+path('M16 66Q40 77 58 59Q71 70 84 61Q70 92 38 85Q24 81 16 66Z',url('body'))+stroke('M22 70Q39 76 58 60Q68 67 79 64','#fff6a5',2.6,.85)+stroke('M59 60Q52 72 43 76','#e39b2d',1.6,.6)+'</g></g>',
   '<g class="produce-potato-marks">'+dot(30,41,2.3,1.65,'#b7784a',.63,-24)+dot(36,36,1.6,1.32,'#ac6935',.54)+dot(76,44,2.6,1.75,'#ac6935',.56,23)+stroke('M29 43L31 43M75 46L77 47','#ffe4ad',1.35,.8)+'</g>'][t];
   // A single broad reflection follows the upper curve, with a soft lift on the opposite edge.
   const specs=[[50,55,12.5],[50,53,12.8],[50,55.5,13.6],[50,59,14.3],[59,46.8,11.6],[50,55,12.6]];
   const [cx,cy,gap]=specs[t],glints=[
   'M24 34C26 28 31 25 35 26C37 28 31 30 29 35C26 39 22 38 24 34Z',
   'M26 37C27 31 39 27 45 30C48 33 38 34 33 38C29 42 24 42 26 37Z',
   'M21 40C23 32 33 28 39 31C42 34 32 35 28 42C24 47 19 45 21 40Z',
   'M17 49C18 43 26 38 33 39C36 41 27 44 24 50C21 55 15 54 17 49Z',
   'M44 31C46 25 52 22 57 24C60 26 53 27 50 33C47 37 41 36 44 31Z',
   'M29 33C34 26 44 24 49 27Q51 30 41 31Q36 31 33 34Q26 37 29 33Z'];
   const leafLights=[
   stroke('M25 55Q21 45 17 45M73 57Q78 46 83 46M28 70L34 73M72 70L65 75','#e4ffae',1.9,.74),
   stroke('M29 15Q31 11 36 15M45 10Q49 4 52 10M63 14Q68 10 70 14',sun,1.9,.85),
   stroke('M59 17Q64 13 71 14',sun,1.75,.83),
   stroke('M31 26Q35 24 40 27M58 27Q62 23 65 24','#deff9b',1.8,.85),
   stroke('M50 13L54 13','#ffdf9f',2.05,.89),
   stroke('M37 15L41 16M56 16Q60 12 66 13','#e8ffb5',1.65,.87)][t];
   const lower=['M42 85Q50 88 57 85','M55 83L60 79','M73 78Q69 83 61 84','M76 80Q72 83 62 84','M70 78Q64 82 57 84','M74 78Q69 82 63 83'];
   const softness=path(s,url('velvet'))+inClip(path(s,'none','stroke="'+url('light')+'" stroke-width="3.1"'));
   const gloss='<g class="produce-gloss">'+leafLights+path(glints[t],url('glint'))+stroke(lower[t],'#'+c[5],2.1,.42)+'</g>';
   const eye=(x,side)=>{
    const sleepy=mood==='sleep',closed=sleepy||mood==='happy'||(mood==='wink'&&side==='right');
    const part=closed?stroke('M'+(x-4)+' '+(cy+1)+'q4 '+(sleepy?5:-7)+' 8 0',ink,3):dot(x,cy,t===3?3.45:3.75,t===5?4.2:4.8,url('eye'))+dot(x-1.12,cy-1.58,1.18,1.33,'#fffefa',.97);
    return '<g class="lumi-eye eye eye-'+side+'">'+part+'</g>'};
   const mouths=['M44.5 61Q46.5 66.4 50 62.9Q53.5 66.4 55.5 61','M45 58C46 64 54 64 55 58','M44.5 61Q49.6 68.8 55.5 60.2','M46 65Q50 71.6 54 65','M54.5 52Q59 59 63.5 52','M45 61Q50 66.7 55 61'];
   const mouth=mood==='happy'||mood==='excited'?path('M'+(cx-5)+' '+(cy+5)+'q5 -1 10 0c0 10 -10 10 -10 0Z',ink)+dot(cx,cy+10.3,3,1.55,'#ff8c8e'):mood==='sleep'?dot(cx,cy+7,1.75,2,ink):stroke(mouths[t],ink,t===0?2.26:2.55);
   const cheeks=[-1,1].map(sign=>dot(cx+sign*(gap+(t===4?2.25:5.35)),cy+6,t===4?4.5:7.5,4.45,url('cheek'),.94)).join('');
   const face='<g class="lumi-face produce-face">'+cheeks+'<g class="lumi-eyes">'+eye(cx-gap,'left')+eye(cx+gap,'right')+'</g>'+mouth+'</g>';
   return '<svg xmlns="http://www.w3.org/2000/svg" class="spirit-svg lumi-character produce-character plush-character toy-character produce-'+kinds[t]+' spirit-'+t+' mood-'+mood+'" data-material="satin" width="100%" height="100%" viewBox="0 0 100 100" fill="none" aria-hidden="true" focusable="false">'+defs+'<g class="produce-ground-shadow">'+dot(50,94,36,5.8,url('shadow'))+'</g><g class="produce-body">'+feet+'<g class="produce-crown">'+crown+'</g>'+body+detail+softness+gloss+hands+face+'</g></svg>';
  }
  function special(kind,idPrefix) {
    const p=clean(idPrefix);
    const defs=`<defs><linearGradient id="${p}-ribbon" x1="0" y1="0" x2=".45" y2="1"><stop stop-color="#fff9c9"/><stop offset=".25" stop-color="#ffe36b"/><stop offset=".6" stop-color="#ffbd2e"/><stop offset="1" stop-color="#cb7810"/></linearGradient><linearGradient id="${p}-water" x1="0" y1="0" x2=".45" y2="1"><stop stop-color="#e0ffff"/><stop offset=".25" stop-color="#80f1ff"/><stop offset=".6" stop-color="#29c1ec"/><stop offset="1" stop-color="#14769e"/></linearGradient><linearGradient id="${p}-purple" x1="0" y1="0" x2=".45" y2="1"><stop stop-color="#fbe6ff"/><stop offset=".25" stop-color="#dba1ff"/><stop offset=".6" stop-color="#ab5ee1"/><stop offset="1" stop-color="#6d329b"/></linearGradient><linearGradient id="${p}-rainbow" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff73b1"/><stop offset=".22" stop-color="#ffd43f"/><stop offset=".46" stop-color="#3fd79b"/><stop offset=".71" stop-color="#47bbf5"/><stop offset="1" stop-color="#aa63eb"/></linearGradient><radialGradient id="${p}-aura"><stop offset=".5" stop-color="#fff8df" stop-opacity="0"/><stop offset=".81" stop-color="#ffedbd" stop-opacity=".05"/><stop offset=".9" stop-color="#fff4bd" stop-opacity=".55"/><stop offset="1" stop-color="#fff8df" stop-opacity="0"/></radialGradient></defs>`;
    let a='';
    // Keep the eyes and facial silhouette open. Strong edge symbols encode
    // direction at 45–60px without relying on a tiny decorative stripe.
    if(kind==='row'||kind==='col') {
      const col=kind==='col',ink=col?'#156483':'#995812',fill=col?'water':'ribbon';
      const arrows=col?'M38 18L50 5L62 18L55 18V27H45V18Z M38 82L50 95L62 82L55 82V73H45V82Z':'M20 36L6 50L20 64V56H30V44H20Z M80 36L94 50L80 64V56H70V44H80Z';
      const rails=col?'M12 31V68 M88 31V68':'M31 14H69 M31 86H69';
      a=`<rect x="6" y="8" width="88" height="88" rx="21" stroke="${ink}" stroke-width="5" opacity=".9"/><rect class="special-edge" x="6" y="6" width="88" height="88" rx="21" stroke="#fffdf0" stroke-width="6"/><rect x="6" y="6" width="88" height="88" rx="21" stroke="url(#${p}-${fill})" stroke-width="3.6"/><path d="M7 31V27C7 15 15 7 27 7H48" stroke="#fff" stroke-opacity=".85" stroke-width="1.6" stroke-linecap="round"/><path class="special-rails" d="${rails}" stroke="${ink}" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/><path d="${arrows}" fill="${ink}" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round" transform="translate(0 2)"/><path class="special-arrows" d="${arrows}" fill="url(#${p}-${fill})" stroke="#fffdf0" stroke-width="2.8" stroke-linejoin="round"/><path d="${arrows}" fill="none" stroke="${ink}" stroke-opacity=".55" stroke-width=".8" stroke-linejoin="round"/>`;
    }
    else if(kind==='bomb')a=`<circle cx="50" cy="50" r="47" fill="url(#${p}-aura)"/><circle cx="50" cy="52.5" r="42" stroke="#6b338b" stroke-width="7"/><circle class="special-wave outer-wave" cx="50" cy="50" r="42" stroke="#fffdf9" stroke-width="7"/><circle cx="50" cy="50" r="42" stroke="url(#${p}-purple)" stroke-width="4.4"/><path d="M12 35A42 42 0 0 1 44 8" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle class="special-wave inner-wave" cx="50" cy="50" r="35" stroke="#c782e7" stroke-width="2.5" stroke-dasharray="7 5" stroke-linecap="round"/><g class="special-badge"><circle cx="79" cy="23" r="12" fill="#6b338b"/><circle cx="79" cy="21" r="12" fill="url(#${p}-purple)" stroke="#fffdf7" stroke-width="2"/><path d="M71 16Q74 11 80 11" stroke="#fff" stroke-opacity=".85" stroke-width="1.5" stroke-linecap="round"/><path d="M79 12L81.6 18L88 21L81.6 24L79 30L76.4 24L70 21L76.4 18Z" fill="#fff7cf"/><circle cx="79" cy="21" r="2.8" fill="#ffc53d"/></g>`;
    else if(kind==='rainbow')a=`<circle cx="50" cy="50" r="48" fill="url(#${p}-aura)"/><circle cx="50" cy="52.5" r="42" stroke="#564181" stroke-width="8"/><circle cx="50" cy="50" r="42" stroke="#fffdf9" stroke-width="8"/><circle class="special-spectrum" cx="50" cy="50" r="42" stroke="url(#${p}-rainbow)" stroke-width="5.8"/><path d="M12 34A42 42 0 0 1 45 8" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="50" cy="50" r="35.5" stroke="#fffdf1" stroke-opacity=".9" stroke-width="1.3"/><g class="special-orbit"><circle cx="50" cy="9.5" r="4" fill="#9b680f"/><circle cx="50" cy="8" r="4" fill="#ffdf65" stroke="#fff" stroke-width="1.5"/><circle cx="14" cy="72.5" r="4" fill="#20745d"/><circle cx="14" cy="71" r="4" fill="#53e5ab" stroke="#fff" stroke-width="1.5"/><circle cx="86" cy="72.5" r="4" fill="#673e97"/><circle cx="86" cy="71" r="4" fill="#be8af5" stroke="#fff" stroke-width="1.5"/></g><path d="M80 12L83.7 19.5L92 23L83.7 26.5L80 34L76.3 26.5L68 23L76.3 19.5Z" fill="#a66a1e" stroke="#a66a1e" stroke-width="1.5" transform="translate(0 2)"/><path d="M80 12L83.7 19.5L92 23L83.7 26.5L80 34L76.3 26.5L68 23L76.3 19.5Z" fill="#fff2a5" stroke="#c78b29" stroke-width="1.5"/><path d="M79 18V28M74 23H85" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>`;
    return `<svg class="special-svg special-${kind}" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 100 100" fill="none" aria-hidden="true" focusable="false">${defs}${a}</svg>`;
  }

  function bud(chapter=1,idPrefix) {
    const id=Math.max(1,Math.min(5,Math.floor(Number(chapter)||1))),p=clean(idPrefix);
    const palettes=[['#d9f4aa','#68aa69','#ebfacf'],['#c2f3ec','#56a6ad','#ebffff'],['#e8d6fa','#ad8ac1','#fff1ff'],['#ffe3a3','#d3a456','#fff8da'],['#ffe6a0','#d89b47','#fff9d5']];
    const [light,dark,edge]=palettes[id-1];
    const shapes=[
      '<path d="M12 21C4 18 4 8 8 4C14 5 17 13 12 21Z"/><path d="M12 20C11 10 16 5 21 5C24 12 19 19 12 20Z"/>',
      '<path d="M12 2C10 7 4 11 4 16A8 8 0 0 0 20 16C20 11 14 7 12 2Z"/><path d="M7 16Q8 12 11 10" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>',
      '<path d="M12 2L21 9L18 20L12 23L6 20L3 9Z"/><path d="M3 9H21M12 2L8 9L12 23L16 9Z" fill="none" stroke="#fff4ff" stroke-width="1"/>',
      '<path d="M12 12C10 4 2 2 2 9C2 16 9 15 12 12ZM12 12C14 4 22 2 22 9C22 16 15 15 12 12ZM10 13L6 23L11 21L13 15M14 13L18 23L13 21L11 15"/><circle cx="12" cy="12" r="3" fill="#fff4c3"/>',
      '<path d="M6 6H18L21 17L17 22H7L3 17Z"/><path d="M8 6V3H16V6M8 22H16" fill="none" stroke="#bd8644" stroke-width="2" stroke-linecap="round"/><path d="M12 9L13.4 13L17 15L13.4 17L12 21L10.6 17L7 15L10.6 13Z" fill="#fff9d6"/>'
    ];
    return `<svg class="bud-emblem-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 26" fill="none" aria-hidden="true"><defs><linearGradient id="${p}-bud" x2="1" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs><g fill="url(#${p}-bud)" stroke="${edge}" stroke-width="1" stroke-linejoin="round">${shapes[id-1]}</g></svg>`;
  }

  // One SVG may be used in a restoration card, a story scene, or the quiet
  // background vignette. Story completion restores the functioning place;
  // optional projects add its earned decorative upgrades.
  function landmark(chapter=1,restoredCount=0,idPrefix,states,storyComplete=false) {
    const id=Math.max(1,Math.min(5,Math.floor(Number(chapter)||1))),p=clean(idPrefix);
    const count=Math.max(0,Math.min(3,Math.floor(Number(restoredCount)||0)));
    const done=Array.isArray(states)?[0,1,2].map(i=>states[i]===true):[count>=1,count>=2,count>=3];
    const color=['#75ad6d','#73b7bf','#b09acb','#d9b171','#e0b356'][id-1];
    // Narrative restoration is earned by clearing the chapter. The optional
    // project seals only decorate that functioning place; they cannot keep a
    // solved bridge, flowing waterway, greenhouse or ribbon route ghosted.
    const storyBuilt=storyComplete===true;
    const body=(completed,narrativeObject=true)=>completed||(storyBuilt&&narrativeObject)?'1':'.23';
    const defs=`<defs><linearGradient id="${p}-land" x2="0" y2="1"><stop stop-color="#eef7cd"/><stop offset="1" stop-color="#b5d28d"/></linearGradient><linearGradient id="${p}-water" x2=".8" y2="1"><stop stop-color="#d7fcf5"/><stop offset="1" stop-color="#78bac5"/></linearGradient><linearGradient id="${p}-glass" x2="1" y2="1"><stop stop-color="#faf3ff"/><stop offset=".5" stop-color="#e1daee"/><stop offset="1" stop-color="#b8d5e2"/></linearGradient><linearGradient id="${p}-wood" x2="1" y2="1"><stop stop-color="#f8e6bc"/><stop offset="1" stop-color="#c79c64"/></linearGradient><radialGradient id="${p}-glow"><stop stop-color="#fff8b9" stop-opacity=".9"/><stop offset=".5" stop-color="#ffe9a2" stop-opacity=".35"/><stop offset="1" stop-color="#ffe9a2" stop-opacity="0"/></radialGradient><radialGradient id="${p}-leaf"><stop stop-color="#e5f7b4"/><stop offset="1" stop-color="#7caf6a"/></radialGradient></defs>`;
    const base=`<ellipse cx="140" cy="150" rx="119" ry="12" fill="#6e9167" opacity=".1"/><path d="M20 132C20 111 71 102 139 101C205 101 260 115 260 133V140C258 155 207 163 140 161C71 162 22 154 20 140Z" fill="#94b57d"/><ellipse cx="140" cy="132" rx="120" ry="28" fill="url(#${p}-land)"/><path d="M35 134Q140 163 245 134" stroke="#f5fbd4" stroke-width="2" opacity=".6"/>`;
    const speck=done[2]?`<g fill="#fff7cb"><path d="M47 63L50 70L57 73L50 76L47 83L44 76L37 73L44 70Z"/><path d="M233 49L235 54L240 56L235 58L233 63L231 58L226 56L231 54Z"/></g>`:'';
    // Local flourishes keep every optional 0→3 upgrade visible even after
    // the story has restored all three base objects. These are additions,
    // not brightness gates on a place already repaired in the ending.
    const anchors=[[[66,146],[82,80],[194,106]],[[73,128],[181,75],[113,82]],[[63,143],[219,85],[139,64]],[[55,137],[87,84],[151,78]],[[52,141],[139,150],[139,56]]];
    let embellishments='';
    if(id<=5) {
      const [flowers,seal,lights]=anchors[id-1];
      if(done[0])embellishments+=`<g class="landmark-upgrade landmark-upgrade-1" transform="translate(${flowers[0]} ${flowers[1]})"><path d="M-13 2Q-12-9-8-7M7 3Q9-7 14-6" fill="none" stroke="#7da776" stroke-width="1.8" stroke-linecap="round"/><g fill="#f0c0bc" stroke="#fff0d7" stroke-width=".8"><circle cx="-12" cy="-6" r="4.2"/><circle cx="12" cy="-5" r="4.2"/></g><g fill="#fff2b9"><circle cx="-12" cy="-6" r="1.7"/><circle cx="12" cy="-5" r="1.7"/></g><path d="M-8 3Q0-6 7 3Q0 10-8 3Z" fill="#bedc9b" stroke="#eaf5c0" stroke-width=".8"/></g>`;
      if(done[1])embellishments+=`<g class="landmark-upgrade landmark-upgrade-2" transform="translate(${seal[0]} ${seal[1]})"><path d="M0-10V-3" stroke="#cfb67c" stroke-width="1.4"/><circle r="6" fill="#f7d787" stroke="#fff4cd" stroke-width="1.5"/><path d="M-1 3C-6 1-5-5-2-5C2-3 3 1-1 3ZM0 3C-1-2 4-5 6-2C7 2 3 4 0 3Z" fill="#8eb67b" stroke="#e7f2bd" stroke-width=".55"/></g>`;
      if(done[2]&&id<5)embellishments+=`<g class="landmark-upgrade landmark-upgrade-3" transform="translate(${lights[0]} ${lights[1]})"><ellipse cy="6" rx="29" ry="19" fill="url(#${p}-glow)" opacity=".45"/><path d="M-23-4Q0 9 23-4" fill="none" stroke="#e6c77f" stroke-width="1.2"/><g fill="#fff1b3" stroke="#e5bf6c" stroke-width=".9"><circle cx="-19" cy="-1" r="2.6"/><circle cx="-10" cy="2" r="2.6"/><circle cy="3" r="2.6"/><circle cx="10" cy="2" r="2.6"/><circle cx="19" cy="-1" r="2.6"/></g></g>`;
    }
    let content='';
    if(id===1)content=`<path d="M60 143Q118 119 210 130" stroke="#dfd5a7" stroke-width="15" stroke-linecap="round"/><g class="landmark-project" data-project="1" opacity="${body(done[0])}" fill="url(#${p}-leaf)" stroke="#eff7ce" stroke-width="1.6"><path d="M49 144C48 134 64 128 75 134C78 144 62 151 49 144Z"/><path d="M80 131C80 121 94 116 106 122C108 132 93 140 80 131Z"/><path d="M111 124C110 114 126 110 138 117C139 127 124 132 111 124Z"/></g><g class="landmark-project" data-project="2" opacity="${body(done[1])}"><path d="M57 120L61 77M107 119L104 76" stroke="#ad8c5e" stroke-width="5" stroke-linecap="round"/><path d="M42 80C49 43 100 38 122 75C98 92 64 94 42 80Z" fill="url(#${p}-leaf)" stroke="#e6f4b7" stroke-width="2"/><path d="M46 79Q82 60 117 76M82 52L82 88" stroke="#d7eda9" stroke-width="2"/><path d="M54 115H110" stroke="#bba773" stroke-width="7" stroke-linecap="round"/></g><g class="landmark-project" data-project="3" opacity="${body(done[2])}"><path d="M155 144Q190 121 234 138" stroke="#a6d3c2" stroke-width="12" stroke-linecap="round"/><path d="M151 132Q191 98 235 128" stroke="#c7a574" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M151 116Q191 83 235 112" stroke="#f0d5a1" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M153 133V114M170 121V103M191 115V96M215 120V100M233 129V112" stroke="#d3b27d" stroke-width="4" stroke-linecap="round"/><path d="M166 125L171 130M187 119L191 124M208 123L211 128" stroke="#f8e8bc" stroke-width="2" stroke-linecap="round"/></g>`;
    if(id===2)content=`<path d="M40 141Q103 111 149 133T243 128" stroke="#bbbf92" stroke-width="21" stroke-linecap="round"/><g class="landmark-project" data-project="1" opacity="${body(done[0])}"><ellipse cx="74" cy="125" rx="33" ry="15" fill="#c2c5a5" stroke="#eeedc8" stroke-width="3"/><ellipse cx="74" cy="122" rx="25" ry="10" fill="url(#${p}-water)"/><path d="M60 113Q73 96 83 111M70 109Q73 89 76 108" stroke="#b7e9df" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M56 124Q73 132 91 123" stroke="#e9fff5" stroke-width="1.8" fill="none"/></g><g class="landmark-project" data-project="2" opacity="${body(done[1])}"><path d="M138 126V81L184 65L218 82V127Z" fill="url(#${p}-wood)" stroke="#fff0c9" stroke-width="2"/><path d="M131 82L181 56L224 78L215 86L183 72L141 91Z" fill="#82b59a" stroke="#c2ddab" stroke-width="2"/><path d="M160 112V91H181V112" fill="#8caeb0" stroke="#fbebc4" stroke-width="3"/><circle cx="209" cy="111" r="26" fill="#c3a577" stroke="#f4e5b7" stroke-width="4"/><circle cx="209" cy="111" r="17" fill="#a0c7b3" stroke="#c9ab75" stroke-width="3"/><g stroke="#f2da9f" stroke-width="4" stroke-linecap="round"><path d="M209 85V137M183 111H235M191 93L227 129M191 129L227 93"/></g><circle cx="209" cy="111" r="6" fill="#e1bc7e" stroke="#fff0c2" stroke-width="2"/></g><g class="landmark-project" data-project="3" opacity="${body(done[2])}"><path d="M100 121V80M126 121V80" stroke="#b79d6d" stroke-width="4" stroke-linecap="round"/><path d="M95 82Q113 67 132 82" stroke="#91b398" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M113 80V88" stroke="#bfad7e" stroke-width="2"/><path d="M107 88Q113 82 119 88L121 102H105Z" fill="#f3d895" stroke="#fff1c3" stroke-width="1.3"/><circle cx="113" cy="103" r="2" fill="#bc9254"/><path d="M40 146Q103 124 146 143T243 139" stroke="url(#${p}-water)" stroke-width="12" stroke-linecap="round"/><path d="M48 144L67 140M132 139L145 144M187 151L215 145" stroke="#eafffa" stroke-width="2" stroke-linecap="round"/><path d="M226 115Q239 126 243 133" fill="none" stroke="#b9eee3" stroke-width="5" stroke-linecap="round"/></g>`;
    if(id===3)content=`<g class="landmark-project" data-project="3" opacity="${body(done[2])}"><path d="M79 128V67L139 35L203 67V128Z" fill="url(#${p}-glass)" stroke="#f6e7d4" stroke-width="5" stroke-linejoin="round"/><path d="M79 67H202M109 52V129M170 51V129M79 96H202M139 35V128" stroke="#f6eddf" stroke-width="4"/><path d="M118 131V104Q140 86 160 104V131" fill="#9fb8b0" stroke="#f4e9d4" stroke-width="4"/><path d="M90 77L99 69M181 88L193 76M115 82L128 70" stroke="#fff" stroke-opacity=".65" stroke-width="2" stroke-linecap="round"/><circle cx="139" cy="81" r="27" fill="url(#${p}-glow)"/><path d="M133 71H146L149 86L145 91H133L129 86Z" fill="#ffe3a3" stroke="#fcf4d0" stroke-width="1.5"/></g><g class="landmark-project" data-project="1" opacity="${body(done[0])}"><path d="M40 141V97Q64 68 88 97V141Z" fill="url(#${p}-glass)" stroke="#e7c8ac" stroke-width="4"/><path d="M42 104L64 89L86 106L62 119ZM42 106L62 119L43 138ZM62 119L86 106V139Z" fill="#e7d0ed" stroke="#fff2e6" stroke-width="1.6"/><path d="M42 104L64 89V119M62 119L62 140" stroke="#fff7df" stroke-width="2"/><path d="M48 100L56 94M68 124L77 116" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></g><g class="landmark-project" data-project="2" opacity="${body(done[1])}"><path d="M219 144V83" stroke="#b5aa7b" stroke-width="4" stroke-linecap="round"/><g fill="#d5c1e8" stroke="#faf3ff" stroke-width="1.7"><path d="M219 85C203 88 195 75 202 64C213 67 219 75 219 85ZM219 85C216 69 229 61 240 68C237 79 229 85 219 85ZM219 85C235 82 243 95 236 106C225 103 219 95 219 85ZM219 85C222 101 209 109 198 102C201 91 209 85 219 85Z"/></g><circle cx="219" cy="85" r="5" fill="#ffe7ac" stroke="#fff8d8" stroke-width="1.5"/></g>`;
    if(id===4)content=`<path d="M52 143Q141 109 229 137" stroke="#e7d6a2" stroke-width="17" stroke-linecap="round"/><g class="landmark-project" data-project="1" opacity="${body(done[0])}"><path d="M55 137V104M227 132V98" stroke="#bca075" stroke-width="5" stroke-linecap="round"/><path d="M42 105L69 103L64 116L44 116Z" fill="#c8dc9b" stroke="#eef5c5" stroke-width="2"/><path d="M214 99L242 97L237 110L215 110Z" fill="#ebcf93" stroke="#fff0c2" stroke-width="2"/></g><g class="landmark-project" data-project="2" opacity="${body(done[1])}"><path d="M59 125V77L88 61L115 77V125Z" fill="url(#${p}-wood)" stroke="#fff0c5" stroke-width="2"/><path d="M48 81L87 50L125 77L114 83L87 64L58 88Z" fill="#9dc594" stroke="#dcedb0" stroke-width="2"/><path d="M78 125V104Q87 94 96 104V125" fill="#a4b9a0" stroke="#fff0d0" stroke-width="3"/><path d="M87 52L99 38L110 44L98 49" fill="#f0d18d" stroke="#fff0c1" stroke-width="1.2"/><path d="M67 87H78V97H67M96 87H107V97H96" fill="#e4f0d0" stroke="#c2a77b" stroke-width="1.4"/></g><g class="landmark-project" data-project="3" opacity="${body(done[2])}"><path d="M137 124V62M137 87L113 69M137 96L165 76" stroke="#b6a06c" stroke-width="9" stroke-linecap="round"/><path d="M88 69C75 38 101 25 118 33C129 13 161 19 166 33C198 28 208 52 191 69C195 93 164 101 149 89C129 106 94 94 95 81Z" fill="url(#${p}-leaf)" stroke="#e6eec1" stroke-width="2"/><path d="M51 147Q142 122 233 144" stroke="#f2d095" stroke-width="3" fill="none"/><path d="M58 145L61 156L70 142" fill="#82c89c"/><path d="M86 139L90 152L100 136" fill="#efa46e"/><path d="M114 134L119 149L128 132" fill="#e58b9f"/><path d="M145 133L150 148L159 134" fill="#ec997b"/><path d="M176 136L180 151L190 139" fill="#eed27c"/><path d="M208 142L213 156L223 146" fill="#d7bb90"/><path d="M103 68Q145 87 182 62" fill="none" stroke="#f6d68e" stroke-width="2"/><g stroke="#fff1cf" stroke-width="1.3"><path d="M109 70L108 90L117 85L120 72" fill="#8ec99e"/><path d="M127 76L130 99L138 92L139 77" fill="#eda076"/><path d="M149 76L152 97L160 90L161 73" fill="#e999a8"/><path d="M173 67L178 86L185 79L183 62" fill="#efcd76"/></g></g>`;
    if(id===5)content=`<path d="M69 145Q130 127 206 145" stroke="#ead5a3" stroke-width="18" stroke-linecap="round"/><g class="landmark-project" data-project="1" opacity="${body(done[0])}"><path d="M42 141V96Q74 66 104 96V141M178 141V96Q208 66 239 96V141" fill="none" stroke="#c2a377" stroke-width="6" stroke-linecap="round"/><path d="M41 97Q74 72 106 97M176 97Q209 72 240 97" fill="none" stroke="#f4d88e" stroke-width="7"/><path d="M47 93L50 106L60 87M70 83L76 99L84 84M92 89L98 105L103 96M182 93L187 105L195 87M204 83L211 99L219 84M227 89L233 105L238 96" fill="#e6ad92" stroke="#fff0ce" stroke-width="1"/></g><g class="landmark-project" data-project="2" opacity="${body(done[1])}"><ellipse cx="139" cy="146" rx="72" ry="13" fill="#f4e5b8" stroke="#fff4d7" stroke-width="2"/><path d="M82 147H198M102 140L107 153M127 135L129 157M152 135L152 157M176 139L174 154" stroke="#d9c699" stroke-width="1.5"/><path d="M70 141V119M88 136V116M69 128L89 124" stroke="#ba986d" stroke-width="4" stroke-linecap="round"/><path d="M193 137V115M211 142V119M193 123L211 127" stroke="#ba986d" stroke-width="4" stroke-linecap="round"/></g><g><ellipse cx="139" cy="143" rx="31" ry="11" fill="#bcb491" stroke="#ecdfb9" stroke-width="2"/><path d="M117 141L122 65H157L163 141Z" fill="url(#${p}-wood)" stroke="#fff2ce" stroke-width="2"/><path d="M122 89H157M120 113H159" stroke="#caad76" stroke-width="4"/><path d="M132 142V122A8 8 0 0 1 148 122V142" fill="#92b0a1" stroke="#f8e9c3" stroke-width="3"/></g><g class="landmark-lighthouse-light" opacity="${storyComplete===true?1:.22}"><circle cx="139" cy="55" r="49" fill="url(#${p}-glow)"/><g fill="#f5d476" stroke="#fff1c0" stroke-width="1.5">${Array.from({length:8},(_,i)=>`<ellipse cx="139" cy="32" rx="9" ry="17" transform="rotate(${i*45} 139 56)"/>`).join('')}</g><circle cx="139" cy="56" r="20" fill="#e5bb61" stroke="#fff1bc" stroke-width="3"/><circle cx="139" cy="56" r="14" fill="#ffedb4"/><path d="M139 42L142 51L151 56L142 60L139 70L136 60L127 56L136 51Z" fill="#fffdf0"/></g><g class="landmark-project landmark-garden" data-project="3" opacity="${body(done[2],false)}" stroke="#f6f1c7" stroke-width="1.1"><path d="M58 140Q45 132 49 119Q65 118 65 131Q74 118 85 125Q81 140 67 141Z" fill="url(#${p}-leaf)"/><path d="M215 140Q202 132 206 119Q222 118 222 131Q231 118 242 125Q238 140 224 141Z" fill="url(#${p}-leaf)"/><g fill="#f2b4b3"><circle cx="61" cy="124" r="7"/><circle cx="222" cy="125" r="7"/></g><g fill="#f5d77a"><circle cx="80" cy="138" r="7"/><circle cx="205" cy="139" r="7"/></g><g fill="#fff3bd"><circle cx="61" cy="124" r="3"/><circle cx="222" cy="125" r="3"/><circle cx="80" cy="138" r="3"/><circle cx="205" cy="139" r="3"/></g></g>`;
    return `<svg class="world-landmark world-landmark-${id}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180" fill="none" aria-hidden="true" focusable="false" data-restored="${count}" data-story-complete="${storyComplete===true}">${defs}<ellipse cx="140" cy="90" rx="116" ry="76" fill="${color}" opacity=".055"/>${base}${content}${embellishments}${speck}</svg>`;
  }

  // A crate's produce silhouette, burst emblem and layer count describe its
  // rule without adding controls. The same artwork is used in both boards.
  // Color-coded obstacles have their own fill, shadow and rim colors.
  const crateShades = [
    ["#bef77b","#35a34b","#175f39"],
    ["#ffd26d","#e96812","#a83c0f"],
    ["#ff8c9c","#d4214b","#891d3d"],
    ["#ffb072","#e44328","#a12b20"],
    ["#fff18b","#e9b319","#a56c13"],
    ["#f8d49e","#bc7b3b","#7c4b2b"]
  ];
  const crateColor=crate=>Number.isInteger(crate?.color)&&crate.color>=0&&crate.color<characters.length?crate.color:null;
  const crateCharge=value=>Number.isInteger(value?.charge)?Math.max(0,Math.min(1,value.charge)):null;
  const crateContents=value=>value?.contents==='row'||value?.contents==='frost'?value.contents:'';
  function crateName(value={}) {
    const type=crateColor(value),charge=crateCharge(value),contents=crateContents(value);
    const name=charge!==null?'충전 상자':contents==='row'?'가로 특수 상자':contents==='frost'?'서리 상자':value.release==='burst'?'연쇄 상자':'고정 상자';
    return (type===null?'':characters[type].species+' ')+name;
  }
  function crateDescription(value={}) {
    const type=crateColor(value),charge=crateCharge(value),contents=crateContents(value);
    if(charge!==null){
      const hit=type===null?'옆 매치·특수 직격·망치':characters[type].species+' 옆 매치·특수 직격·망치';
      return crateName(value)+' '+charge+'/2, 교환 불가. '+hit+'로 두 번 연속으로 맞히세요. 한 수에 한 번만 충전돼요. 다른 곳을 터뜨린 수에는 충전이 풀려요.';
    }
    const rule=type===null?'옆에서 매치하거나 특수 블록·망치로 제거':characters[type].species+'를 옆에서 매치하거나 특수 블록으로 직접 맞추거나 망치로 제거';
    const outcome=contents==='row'?', 모두 부수면 같은 칸에 가로 특수 블록이 나와요':contents==='frost'?', 모두 부수면 같은 칸에 서리 1겹이 남아요. 서리도 제거해야 해요':value.release==='burst'?', 모두 부수면 주변 3×3칸에 연쇄 폭발':'';
    return crateName(value)+' '+Math.max(1,Math.min(3,Number(value.hp)||1))+'겹, 교환 불가, '+rule+outcome;
  }
  function crate(value={},idPrefix) {
    const type=crateColor(value),burst=value.release==='burst',charge=crateCharge(value),contents=crateContents(value),p=clean(idPrefix);
    const ink=type===null?(charge!==null?'#426b9c':'#8a663d'):colors[type];
    const shades=type===null?(charge!==null?(charge?['#e1f7ff','#87c9f5','#3c7bb9','#264e79']:['#f3f8ff','#c0d7ef','#7b9fc5','#3c5d80']):['#ffe5a7','#e9ac59','#bc7130','#764420']):[characters[type].lightColor,...crateShades[type]];
    const material=`<defs><linearGradient id="${p}-crate-front" x1="0" y1="0" x2=".38" y2="1"><stop stop-color="${shades[0]}"/><stop offset=".3" stop-color="${shades[1]}"/><stop offset=".72" stop-color="${shades[1]}"/><stop offset="1" stop-color="${shades[2]}"/></linearGradient></defs>`;
    const produce=type===null?'':sprite(type,p+'-produce','idle').replace('width="100%" height="100%"','x="10" y="8" width="28" height="28"');
    let badge=burst?'<g class="crate-burst-mark"><path d="m9 1 2.4 3.5 4.2-.3-.3 4.2L19 11l-3.7 2.3.3 4.2-4.2-.3L9 21l-2.4-3.8-4.2.3.3-4.2L-1 11l3.7-2.6-.3-4.2 4.2.3Z" transform="translate(3 1) scale(.72)" fill="#8553a5" stroke="#fff7e3" stroke-width="1.9" stroke-linejoin="round"/><path d="m9.5 4.4-3.2 5.2h3l-1.1 4.5 4.6-6.4H9.7l1.1-3.3Z" fill="#fff0a7"/></g>':'';
    if(charge!==null){
      const position=type===null?'translate(12 11)':'translate(1 1) scale(.62)';
      badge='<g class="crate-charge-mark" transform="'+position+'"><circle cx="12" cy="12" r="11" fill="'+(charge?'#315f98':'#eef4ff')+'" stroke="#426b9c" stroke-width="1.8"/><path d="m13 3-7 10h5l-1 8 8-12h-5l1-6Z" fill="'+(charge?'#ffe483':'#426b9c')+'" stroke="'+(charge?'#fff5cf':'#426b9c')+'" stroke-width=".6" stroke-linejoin="round"/></g>';
    }else if(contents){
      const position=type===null?'translate(12 10)':'translate(1 1) scale(.64)',frost=contents==='frost';
      const shape=frost?'<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9 5l3 3 3-3M9 19l3-3 3 3" fill="none" stroke="#387caa" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>':'<path d="M3 12h18M7 8l-4 4 4 4m10-8 4 4-4 4M8 5h8M8 19h8" fill="none" stroke="#9c6414" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>';
      badge='<g class="crate-contents-mark" data-contents="'+contents+'" transform="'+position+'"><circle cx="12" cy="12" r="11" fill="'+(frost?'#e2f5ff':'#fff1bf')+'" stroke="'+(frost?'#6eacd0':'#be8c2e')+'" stroke-width="1.6"/>'+shape+'</g>';
    }
    return '<svg class="competition-crate-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false" data-color="'+(type===null?'':type)+'" data-release="'+(burst?'burst':'')+'" data-charge="'+(charge===null?'':charge)+'" data-contents="'+contents+'">'+material+'<ellipse cx="24" cy="46" rx="19" ry="1.5" fill="#173e3d" opacity=".32"/><rect x="4" y="7" width="40" height="38" rx="8" fill="'+shades[3]+'" stroke="'+shades[3]+'" stroke-width="2"/><rect x="4" y="3" width="40" height="38" rx="8" fill="url(#'+p+'-crate-front)" stroke="'+shades[3]+'" stroke-width="1.4"/><path d="M6 16h36M6 30h36M13 38 36 7" stroke="'+shades[3]+'" stroke-opacity="'+(type===null&&charge===null&&!contents?'.72':'.28')+'" stroke-width="3.1" stroke-linecap="round"/><path d="M7 18h33M7 32h33M15 38 38 8" stroke="'+shades[0]+'" stroke-opacity=".6" stroke-width="1.1" stroke-linecap="round"/><path d="M7 13V12C7 7 10 6 15 6H31" stroke="#fff9df" stroke-width="2.5" stroke-linecap="round"/><path d="M8 21v10" stroke="#fff9df" stroke-opacity=".68" stroke-width="1.5" stroke-linecap="round"/><path d="M10 38h28" stroke="'+shades[2]+'" stroke-width="1.4" stroke-linecap="round"/>'+(type===null?'':'<circle cx="24" cy="23.2" r="14" fill="'+shades[3]+'" opacity=".35"/><circle cx="24" cy="22" r="14" fill="#fffdf3" stroke="'+ink+'" stroke-width="1.1" class="crate-produce-disc"/>')+produce+badge+'</svg>';
  }

  const api={characters,names,colors,sensory,chapterBuds,sprite,special,bud,landmark,crate,crateName,crateDescription};root.LumiArt=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
