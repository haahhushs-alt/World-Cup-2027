(()=>{
const WC=window.WC=window.WC||{},root=document.querySelector('#menu');
const colors=['#efe8c9','#c7472e','#287b69','#4b598d'],trim=['#24654d','#ffffd5','#ffdba1','#ead7a6'];
const names=['Silva Costa Rios Duarte Leal Mora Vidal Reyes Cruz Soler Paz','Adler Brandt Keller Meyer Stahl Falk Lenz Winter Wolf Bauer Klein','宁川 陈澈 林朔 陆远 沈宁 江涛 李昂 周航 高野 许锋 罗森','Faye Diallo Sarr Koné Traoré Diop Sow Cissé Touré Mané Camara'];
const teams=['海湾竞技','赤岩联队','青岚城','星港竞技'].map((name,i)=>({name,abbr:['HBR','RCK','QIN','STR'][i],color:colors[i],secondary:trim[i],players:names[i].split(' ')}));
const benches=[['Miro','Torres','Vela','Nuno','Santi','Lima','Pardo'],['Kraft','Graf','Lutz','Ernst','Roth','Haas','Maas'],['程朗','吴越','徐川','叶青','郑源','温辰','崔骁'],['Bâ','Sy','Kanté','Fofana','Ndao','Kouamé','Cissé Jr']];
let closeViewer=null;
let subPlayer=0,subSlot=0;let home=0,away=1,difficulty=1,tactic='balanced',page='home',roster=0,selected=0,paused=false;
const nav=[['home','比赛日'],['setup','赛前设置'],['roster','球员卡'],['settings','设置']];
const positions=['GK','RB','CB','CB','LB','DM','CM','CM','RW','ST','LW'],numbers=[1,2,4,5,3,6,8,10,7,9,11];
const btn=(cmd,label,cl='wc-mainbtn')=>'<button class="'+cl+'" data-do="'+cmd+'">'+label+'</button>';
const title=(k,h)=>'<div class="wc-heading"><div><span class="wc-kicker">'+k+'</span><h1>'+h+'</h1></div></div>';
const card=i=>'<button class="wc-playercard" data-do="card'+i+'" style="--teamTint:'+colors[roster]+'"><img src="'+WC.cardArt.url(roster,i)+'" alt="" style="width:100%;height:100%;object-fit:cover"><div class="wc-cardno">'+numbers[i]+'<small>'+positions[i]+'</small></div><div class="wc-cardcopy"><b>'+teams[roster].players[i]+'</b><span>'+teams[roster].abbr+' / 2027</span></div></button>';
function crest(team){
  const symbol=[
    'M9 21Q15 13 21 18T33 17M10 28Q15 21 21 25T32 24M13 33Q17 29 21 32T29 31',
    'M8 29L18 13 22 19 25 15 34 29H29L25 23 20 31 17 25 14 29Z',
    'M9 27L15 15 22 25 29 12 33 18 22 34Z',
    'M21 10L24 19 33 19 26 25 29 34 21 28 13 34 16 25 9 19 18 19Z'
  ][teams.indexOf(team)];
  return '<svg class="wc-crest" aria-hidden="true" viewBox="0 0 42 48"><path d="M21 2L39 7V23Q38 37 21 46Q4 37 3 23V7Z" fill="'+team.color+'" stroke="'+team.secondary+'" stroke-width="2.8"/><path d="'+symbol+'" stroke="'+team.secondary+'" fill="'+(team===teams[0]?'none':team.secondary)+'" stroke-width="'+(team===teams[0]?3:1)+'"/></svg>';
}
function sizePicker(){
  return '<div class="wc-size-row"><strong>触控按键大小</strong>'+options([['regular','标准'],['large','大'],['xl','特大']],WC.touchSize,'size')+'</div>';
}
function drill(free){
  const arc=free?'M45 134C238 65 60 35 140 18':'M87 134L146 18';
  const net='<path d="M55 42V9H159V42" stroke-width="3"/><path opacity=".45" d="M56 16H158M56 24H158M56 32H158'+Array.from({length:12},(_,i)=>'M'+(63+i*8)+' 10v32').join('')+'"/>';
  const wall=free?'<path stroke-width="10" stroke-linecap="round" d="M73 78l4-21M90 78l2-21M107 78V57" stroke="#a4e8fa"/>':'';
  return '<button data-do="'+(free?'freekick':'penalty')+'" class="wc-tile '+(free?'free':'')+'"><div class="wc-tile-text"><span class="wc-kicker">'+(free?'FREE KICK':'PENALTY SPOT')+'</span><h2>'+(free?'任意球训练':'点球训练')+'</h2></div>'+
    '<svg class="wc-tile-art" viewBox="0 0 220 152" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">'+
    '<path opacity=".48" d="M-5 148L33 42H181L225 148M-5 42H225M11 104H207M81 104Q107 126 133 104M50 42L43 64H173L166 42"/>'+net+wall+
    '<path d="'+arc+'" stroke="currentColor" opacity=".22" stroke-width="7"/><path d="'+arc+'" stroke="'+(free?'#6dfdd9':'#135180')+'" stroke-dasharray="6 5" stroke-width="3"/>'+
    '<circle cx="'+(free?140:146)+'" cy="18" r="8" stroke-width="2.5" stroke="'+(free?'#6dfdd9':'#135180')+'"/>'+
    '<circle cx="'+(free?45:87)+'" cy="133" r="8" fill="white" stroke="#112a4b" stroke-width="3"/></svg><b class="wc-tile-arrow">↗</b></button>';
}
function homePage(){
  return '<div class="wc-home"><section class="wc-hero"><div class="wc-hero-copy"><div class="wc-eyebrow">MATCHDAY　 /　 11 V 11</div>'+
    '<h1><span>WORLD</span><span>CUP <em>2027</em></span></h1>'+
    '<div class="wc-hero-fixture">'+crest(teams[home])+teams[home].name+' <i>VS</i> '+crest(teams[away])+teams[away].name+'</div>'+
    '<div class="wc-actions">'+btn('match','<span class="wc-play"></span>开始比赛')+btn('setup','赛前设置','wc-ghost')+'</div></div></section>'+
    '<div class="wc-tiles">'+drill(false)+drill(true)+'</div><div class="wc-foot">WORLD CUP 2027<span>'+['简单','标准','困难','大师'][difficulty]+'难度　 /　 '+({balanced:'平衡',attack:'进攻',defend:'防守'})[tactic]+'　 /　 约 15 分钟</span></div></div>';
}
function setupClub(team,side){return '<div class="wc-club" style="--teamTint:'+team.color+'40">'+crest(team)+'<div><small>'+side+'</small><strong>'+team.name+'</strong></div>'+btn(side==='主队'?'homeNext':'awayNext','换队','wc-step')+'</div>';}
function options(items,value,prefix){return '<div class="wc-options">'+items.map(([v,n])=>btn(prefix+v,n,'wc-option '+(v===value?'on':''))).join('')+'</div>';}
function open(p='home'){closeViewer?.();closeViewer=null;page=p;paused=false;root.hidden=false;root.className='';let body='';
if(p==='home')body=homePage();
if(p==='setup')body=title('FIXTURE','赛前设置')+'<div class="wc-duel">'+setupClub(teams[home],'主队')+'<b class="wc-versus">VS</b>'+setupClub(teams[away],'客队')+'</div><div class="wc-configs"><div class="wc-config"><h3>电脑难度</h3>'+options(['简单','标准','困难','大师'].map((n,i)=>[i,n]),difficulty,'diff')+'</div><div class="wc-config"><h3>开场战术</h3>'+options([['defend','防守'],['balanced','平衡'],['attack','进攻']],tactic,'style')+'</div></div>'+btn('match','进入球场　↗');
if(p==='roster')body=title('SQUAD / XI','首发阵容')+btn('rosterNext',teams[roster].name+'　›','wc-soft')+'<div class="wc-gallery">'+teams[roster].players.map((_,i)=>card(i)).join('')+'</div>';
if(p==='detail'){
  const club=teams[roster];
  body='<div class="wc-dossier"><div class="wc-bio"><div class="wc-kicker">PLAYER　 /　 '+positions[selected]+'</div>'+
    '<h1>'+club.players[selected]+'</h1><div class="wc-clubline">'+crest(club)+club.name+'　·　'+numbers[selected]+' 号</div>'+
    card(selected).replace('<button','<div').replace('</button>','</div>')+
    '<div class="wc-actions">'+btn('importArt','更换卡面','wc-soft')+btn('roster','返回阵容')+'</div></div>'+
    '<section class="wc-model" data-zoom="false"><span>左右滑动旋转</span><canvas aria-label="球员三维模型"></canvas>'+
    '<div class="wc-turn"><button data-view="left" aria-label="向左旋转">↶</button><button data-view="zoom">近景</button><button data-view="right" aria-label="向右旋转">↷</button></div></section></div>';
}
if(p==='settings'){
  const audio='<div class="wc-audio-settings"><h2>声音</h2>'+Object.entries({master:'总音量',crowd:'观众与助威',effects:'比赛音效',music:'菜单音乐'}).map(([k,n])=>'<label><span>'+n+'</span><input aria-label="'+n+'" type="range" min="0" max="1" step=".01" data-volume="'+k+'" value="'+WC.sound.settings[k]+'"><output>'+Math.round(WC.sound.settings[k]*100)+'%</output></label>').join('')+'</div>';
  body=title('CONTROLS','操作设置')+
    '<div class="wc-preferences"><div>'+sizePicker()+
    '<div class="wc-demo"><div class="wc-demo-title"><span>试按或滑动</span><output aria-live="polite">选择一个动作</output></div><div class="wc-action-set"></div></div>'+
    '<div class="wc-settingrow"><div><b>手柄键位</b><small>进攻、防守及摇杆灵敏度</small></div>'+btn('bindings','自定义键位')+'</div></div>'+
    '<div><h2>触屏手势</h2><div class="wc-guide">'+
    [['射门','↑ 挑射','↓ 弧线球','← 假射','→ 暴力射门'],['传球','↑ 高传','↓ 传后跑位','← 大力射门','→ 半高球'],
     ['直塞','↑ 高球直塞','← 大力直塞'],['花式','↑ 踩单车','↓ 回拉','← → 变向']].map(([name,...ways])=>
       '<div><b>'+name+'</b><div>'+ways.map(w=>'<span>'+w+'</span>').join('')+'</div></div>').join('')+
    '</div><p class="wc-description">防守时按住跟防或协防，滑动切换键指定球员。<br>定位球用摇杆选落点，按住射门蓄力，松开出脚。</p>'+audio+'</div></div>';
}
root.innerHTML='<div class="wc-frame"><header class="wc-top"><div class="wc-wordmark"><img src="art/appicon.jpg" width="36" style="border-radius:8px"><div>WORLD CUP<small>2027 EDITION</small></div></div><nav class="wc-topnav">'+nav.map(([a,n])=>btn(a,n,'wc-navbtn '+(p===a?'current':''))).join('')+'</nav><span class="wc-sys"><i class="wc-dot"></i>离线</span></header><section class="wc-body '+(p==='home'?'':'wc-page')+'">'+body+'</section></div>';
if(p==='detail'){
  const club=teams[roster],keeper=selected===0,team=roster===away?1:0;
  closeViewer=WC.showPlayer(root.querySelector('.wc-model'),{name:club.players[selected],number:numbers[selected],team,keeper,
    kitColor:keeper?(team?'#6bbade':'#f3b247'):club.color,trimColor:club.secondary});
}
if(p==='settings')WC.installDemo(root.querySelector('.wc-demo'));
}
function matchReport(sim){
  const {stats,possession}=sim,total=possession[0]+possession[1];
  const share=total?Math.round(100*possession[0]/total):50;
  const accuracy=stats.passes.map((count,i)=>count?Math.round(100*stats.completed[i]/count):0);
  const rows=[
    ['控球率',[share,100-share],'%'],['射门',stats.shots],['扑救',stats.saves],
    ['传球',stats.passes],['传球成功率',accuracy,'%'],['抢断成功',stats.tackles],
    ['角球',stats.corners],['越位',stats.offsides],['犯规',stats.fouls],
  ];
  const goals=sim.goals.map(({minute,name,team,own})=>
    '<span class="wc-goal-event '+(team?'away':'home')+'">'+minute+'′ '+name+(own?'（乌龙）':'')+'</span>').join('');
  const details=rows.map(([label,[left,right],unit=''])=>{
    const scale=Math.max(1,left,right);
    return '<div class="wc-stat"><b>'+left+unit+'</b><i style="--value:'+100*left/scale+'%"></i><span>'+label+
      '</span><i style="--value:'+100*right/scale+'%"></i><b>'+right+unit+'</b></div>';
  }).join('');
  return (goals?'<div class="wc-goals">'+goals+'</div>':'')+'<div class="wc-stat-list">'+details+'</div>';
}
function modal(p,sim){
  paused=true;page=p;root.hidden=false;root.className='wc-overlay';
  const end=p==='end',half=p==='half',match=sim.mode==='match';
  const title=end?'终场比分':half?'中场休息':'比赛暂停';
  const score=match?'<div class="wc-score">'+teams[home].name+'<strong>'+sim.score.join(' : ')+'</strong>'+teams[away].name+'</div>'+matchReport(sim):
    '<div class="wc-score">'+(sim.mode==='penalty'?'点球':'任意球')+'训练<strong>'+sim.practice.goals+' / '+sim.practice.attempts+'</strong>进球 / 尝试</div>';
  const actions=(end?btn('match','再来一场'):btn('resume',half?'开始下半场':'继续比赛'))+
    (match&&!end?btn('subs','换人','wc-soft'):'')+(end?'':btn('audioSettings','声音','wc-soft')+btn('bindings','手柄键位','wc-soft'))+
    btn('leave','回主菜单','wc-soft');
  root.innerHTML='<div class="wc-screenveil"><section class="wc-modal wc-report"><div class="wc-kicker">'+
    (end?'FULL TIME':half?'HALF TIME':'MATCHDAY')+'</div><h1>'+title+'</h1>'+score+(p==='pause'?sizePicker():'')+
    '<div class="wc-actions">'+actions+'</div></section></div>';
}
window.addEventListener('wc-art-ready',()=>{if(page==='roster'||page==='detail')open(page);});
root.oninput=e=>{const k=e.target.dataset.volume;if(k){WC.sound.setVolume(k,e.target.value);e.target.nextElementSibling.textContent=Math.round(Number(e.target.value)*100)+'%';}};
root.onclick=async e=>{const k=e.target.closest('[data-do]')?.dataset.do;if(!k)return;
if(['match','penalty','freekick'].includes(k))WC.start({mode:k,difficulty,tactic,homeTeam:teams[home],awayTeam:teams[away],bench:[benches[home],benches[away]],homeNames:teams[home].players,awayNames:teams[away].players});
else if(k.startsWith('size')){
  WC.setTouchSize(k.slice(4));
  for(const el of root.querySelectorAll('.wc-size-row button')){
    const on=el.dataset.do==='size'+WC.touchSize;
    el.classList.toggle('on',on);el.setAttribute('aria-pressed',String(on));
  }
}
else if(k==='homeNext'){do home=(home+1)%4;while(home===away);open('setup');}else if(k==='awayNext'){do away=(away+1)%4;while(home===away);open('setup');}
else if(k.startsWith('diff')){difficulty=Number(k.slice(4));open('setup');}else if(k.startsWith('style')){tactic=k.slice(5);open('setup');}
else if(k==='rosterNext'){roster=(roster+1)%4;open('roster');}else if(k.startsWith('card')){selected=Number(k.slice(4));open('detail');}
else if(k==='subs'||k==='nextPlayer'||k==='nextSub'||k==='confirmSub'){
 const s=WC.sim;if(k==='nextPlayer')subPlayer=(subPlayer+1)%11;if(k==='nextSub')subSlot=(subSlot+1)%7;
 const ok=k==='confirmSub'&&s.requestSub(0,subPlayer,subSlot);
 root.innerHTML='<div class="wc-screenveil"><div class="wc-modal"><small class="wc-kicker">TEAM SHEET</small><h1>换人</h1><p>已换 '+s.subs[0]+' / 5 人</p>'+btn('nextPlayer','下场　'+s.players[subPlayer].name+'　›','wc-soft')+'　'+btn('nextSub','上场　'+s.bench[0][subSlot].name+'　›','wc-soft')+'<p class="wc-description">'+(k==='confirmSub'?(ok?'已安排换人':'该球员或换人名额不可用'):'活球期间安排的换人将在下一次死球时执行。')+'</p>'+btn('confirmSub','确认换人')+'　'+btn('pauseMenu','返回','wc-soft')+'</div></div>';
 }else if(k==='pauseMenu')modal(WC.sim.phase==='halftime'?'half':'pause',WC.sim);
 else if(k==='audioSettings'){
 root.innerHTML='<div class="wc-screenveil"><section class="wc-modal"><h1>声音</h1><div class="wc-audio-settings">'+Object.entries({master:'总音量',crowd:'观众与助威',effects:'比赛音效',music:'菜单音乐'}).map(([key,n])=>'<label><span>'+n+'</span><input aria-label="'+n+'" type="range" min="0" max="1" step=".01" data-volume="'+key+'" value="'+WC.sound.settings[key]+'"><output>'+Math.round(WC.sound.settings[key]*100)+'%</output></label>').join('')+'</div><div class="wc-actions">'+btn('pauseMenu','完成')+'</div></section></div>';
 }else if(k==='importArt'){try{if(await WC.cardArt.import(roster,selected))open('detail');}catch{alert('图片未能读取，请选择另一张图片。');}}
 else if(k==='bindings')WC.openBindings();else if(k==='resume')WC.resume();else if(k==='leave')WC.leave();else open(k);};
WC.Menu={open,hide(){root.hidden=true;},visible:()=>!root.hidden,showPause:s=>modal('pause',s),showHalf:s=>modal('half',s),showResult:s=>modal('end',s),back(){if(paused){if(page==='end')WC.leave();else WC.resume();}else open(page==='detail'?'roster':'home');}};open();
})();
