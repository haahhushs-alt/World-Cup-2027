(()=>{
const WC=window.WC=window.WC||{},root=document.querySelector('#menu');
const colors=['#efe8c9','#c7472e','#287b69','#4b598d'],trim=['#24654d','#ffffd5','#ffdba1','#ead7a6'];
const names=['Silva Costa Rios Duarte Leal Mora Vidal Reyes Cruz Soler Paz','Adler Brandt Keller Meyer Stahl Falk Lenz Winter Wolf Bauer Klein','宁川 陈澈 林朔 陆远 沈宁 江涛 李昂 周航 高野 许锋 罗森','Faye Diallo Sarr Koné Traoré Diop Sow Cissé Touré Mané Camara'];
const teams=['海湾竞技','赤岩联队','青岚城','星港竞技'].map((name,i)=>({name,abbr:['HBR','RCK','QIN','STR'][i],color:colors[i],secondary:trim[i],players:names[i].split(' ')}));
const benches=[['Miro','Torres','Vela','Nuno','Santi','Lima','Pardo'],['Kraft','Graf','Lutz','Ernst','Roth','Haas','Maas'],['程朗','吴越','徐川','叶青','郑源','温辰','崔骁'],['Bâ','Sy','Kanté','Fofana','Ndao','Kouamé','Cissé Jr']];
let subPlayer=0,subSlot=0;let home=0,away=1,difficulty=1,tactic='balanced',page='home',roster=0,selected=0,paused=false;
const nav=[['home','比赛日'],['setup','赛前设置'],['roster','球员卡'],['settings','设置']];
const positions=['GK','RB','CB','CB','LB','DM','CM','CM','RW','ST','LW'],numbers=[1,2,4,5,3,6,8,10,7,9,11];
const btn=(cmd,label,cl='wc-mainbtn')=>'<button class="'+cl+'" data-do="'+cmd+'">'+label+'</button>';
const title=(k,h)=>'<div class="wc-heading"><div><span class="wc-kicker">'+k+'</span><h1>'+h+'</h1></div></div>';
const card=i=>'<button class="wc-playercard" data-do="card'+i+'" style="--teamTint:'+colors[roster]+'"><img src="'+WC.cardArt.url(roster,i)+'" alt="" style="width:100%;height:100%;object-fit:cover"><div class="wc-cardno">'+numbers[i]+'<small>'+positions[i]+'</small></div><div class="wc-cardcopy"><b>'+teams[roster].players[i]+'</b><span>'+teams[roster].abbr+' / 2027</span></div></button>';
function setupClub(team,side){return '<div class="wc-club" style="--teamTint:'+team.color+'40"><b class="wc-versus">'+team.abbr+'</b><div><small>'+side+'</small><strong>'+team.name+'</strong></div>'+btn(side==='主队'?'homeNext':'awayNext','换队','wc-step')+'</div>';}
function options(items,value,prefix){return '<div class="wc-options">'+items.map(([v,n])=>btn(prefix+v,n,'wc-option '+(v===value?'on':''))).join('')+'</div>';}
function open(p='home'){page=p;paused=false;root.hidden=false;root.className='';let body='';
if(p==='home')body='<div class="wc-home"><section class="wc-hero"><div class="wc-hero-copy"><div class="wc-eyebrow">MATCHDAY / 2027</div><h1><span>WORLD</span><span>CUP <em>2027</em></span></h1><div class="wc-hero-fixture">'+teams[home].name+' <i>VS</i> '+teams[away].name+'</div><div class="wc-actions">'+btn('match','开始比赛　↗')+btn('setup','赛前设置','wc-ghost')+'</div></div></section><div class="wc-tiles">'+['penalty','freekick'].map((m,i)=>'<button data-do="'+m+'" class="wc-tile '+(i?'free':'')+'"><div class="wc-tile-text"><span class="wc-kicker">'+(i?'FREE KICK':'PENALTY SPOT')+'</span><h2>'+(i?'任意球训练':'点球训练')+'</h2></div><svg aria-hidden="true" class="wc-tile-art" viewBox="0 0 200 120" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M18 120L58 30H157L190 120M58 30V9H157V30M65 27V12H151V27M51 47H163M39 76H175"/><path stroke-dasharray="4 4" d="'+(i?'M31 113Q127 47 111 21':'M101 102L141 16')+'"/><circle cx="'+(i?31:101)+'" cy="'+(i?113:102)+'" r="5" fill="currentColor"/></svg><b class="wc-tile-arrow">↗</b></button>').join('')+'</div><div class="wc-foot">WORLD CUP 2027 <span>11 对 11 · 离线比赛</span></div></div>';
if(p==='setup')body=title('FIXTURE','赛前设置')+'<div class="wc-duel">'+setupClub(teams[home],'主队')+'<b class="wc-versus">VS</b>'+setupClub(teams[away],'客队')+'</div><div class="wc-configs"><div class="wc-config"><h3>电脑难度</h3>'+options(['简单','标准','困难','大师'].map((n,i)=>[i,n]),difficulty,'diff')+'</div><div class="wc-config"><h3>开场战术</h3>'+options([['defend','防守'],['balanced','平衡'],['attack','进攻']],tactic,'style')+'</div></div>'+btn('match','进入球场　↗');
if(p==='roster')body=title('SQUAD / XI','首发阵容')+btn('rosterNext',teams[roster].name+'　›','wc-soft')+'<div class="wc-gallery">'+teams[roster].players.map((_,i)=>card(i)).join('')+'</div>';
if(p==='detail')body=title('PLAYER DOSSIER','球员档案')+'<div class="wc-carddetail">'+card(selected)+'<div><p>'+teams[roster].name+' · '+positions[selected]+'</p><h1>'+teams[roster].players[selected]+'</h1>'+btn('importArt','更换卡面')+'　'+btn('roster','返回阵容','wc-soft')+'</div></div>';
if(p==='settings')body=title('CONTROLS','操作设置')+'<div class="wc-settingrow"><div><b>手柄键位</b><small>进攻、防守及摇杆灵敏度</small></div>'+btn('bindings','自定义键位')+'</div><div class="wc-settingrow"><div><b>触屏手势</b><small>轻点执行基础动作，在按钮上滑动切换脚法。</small></div></div><div class="wc-description">射门　↑ 挑射　↓ 弧线球　← 假射　→ 暴力射门<br>传球　↑ 高传　↓ 传后跑位　← 大力射门　→ 半高球<br>直塞　↑ 高球直塞　← 大力直塞<br>花式　↑ 踩单车　↓ 回拉　← → 变向<br>防守　按住跟防封堵路线，按住协防呼叫队友，朝目标滑动切换键定向切人。<br>定位球　主罚视角下用摇杆选择落点，按住射门蓄力，松开出脚。</div>';
if(p==='settings')body+='<div class="wc-audio-settings"><h2>声音</h2>'+Object.entries({master:'总音量',crowd:'观众与助威',effects:'比赛音效',music:'菜单音乐'}).map(([k,n])=>'<label><span>'+n+'</span><input aria-label="'+n+'" type="range" min="0" max="1" step=".01" data-volume="'+k+'" value="'+WC.sound.settings[k]+'"><output>'+Math.round(WC.sound.settings[k]*100)+'%</output></label>').join('')+'</div>';
root.innerHTML='<div class="wc-frame"><header class="wc-top"><div class="wc-wordmark"><img src="art/appicon.jpg" width="36" style="border-radius:8px"><div>WORLD CUP<small>2027 EDITION</small></div></div><nav class="wc-topnav">'+nav.map(([a,n])=>btn(a,n,'wc-navbtn '+(p===a?'current':''))).join('')+'</nav><span class="wc-sys"><i class="wc-dot"></i>离线</span></header><section class="wc-body '+(p==='home'?'':'wc-page')+'">'+body+'</section></div>';}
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
    (end?'FULL TIME':half?'HALF TIME':'MATCHDAY')+'</div><h1>'+title+'</h1>'+score+
    '<div class="wc-actions">'+actions+'</div></section></div>';
}
window.addEventListener('wc-art-ready',()=>{if(page==='roster'||page==='detail')open(page);});
root.oninput=e=>{const k=e.target.dataset.volume;if(k){WC.sound.setVolume(k,e.target.value);e.target.nextElementSibling.textContent=Math.round(Number(e.target.value)*100)+'%';}};
root.onclick=async e=>{const k=e.target.closest('[data-do]')?.dataset.do;if(!k)return;
if(['match','penalty','freekick'].includes(k))WC.start({mode:k,difficulty,tactic,homeTeam:teams[home],awayTeam:teams[away],bench:[benches[home],benches[away]],homeNames:teams[home].players,awayNames:teams[away].players});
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
