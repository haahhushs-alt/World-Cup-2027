const {chromium}=require('playwright'), assert=require('node:assert/strict'), path=require('node:path');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
try{
const p=await b.newPage({viewport:{width:1194,height:834},hasTouch:true});const errs=[],remote=[];
p.on('pageerror',e=>{errs.push(e.message);console.log(e.message)});p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin==='http://127.0.0.1:3187')return route.fulfill({path:path.join(process.env.GAME||path.join(__dirname,'../game'),u.pathname.slice(1)||'index.html')});remote.push(u.origin);return route.abort();});
await p.addInitScript(()=>{let f;window.requestAnimationFrame=fn=>f=fn;let now=0;Object.defineProperty(performance,'now',{value:()=>now});window.step=(dt=.083)=>{now+=dt*1000;f(now)};});
await p.context().setOffline(true);await p.goto('http://127.0.0.1:3187');
const click=async k=>p.locator('[data-do='+k+']').evaluate(el=>el.click());
await click('settings');
await click('sizexl');
const box=await p.locator('.wc-demo .wc-act-shoot').boundingBox();
const cx=box.x+box.width/2,cy=box.y+box.height/2;
await p.mouse.move(cx,cy);await p.mouse.down();await p.mouse.move(cx,cy-54);await p.mouse.up();
assert.equal(await p.locator('.wc-demo output').textContent(),'↑  挑射');
await p.reload();
assert.equal(await p.evaluate(()=>WC.touchSize),'xl');
await p.evaluate(()=>{WC.Menu.hide();const c=WC.controls,s=c.sim=new WC.Sim();s.phase='live';s.restart=null;s.takeBall(s.players[9]);c.show(true);c.update(s);WC.matchUI.show(true);});
for(const [width,height] of [[1194,834],[1366,1024],[1024,768],[834,596]]){
 await p.setViewportSize({width,height});
 for(const size of ['regular','large','xl']){
 const result=await p.evaluate(size=>{
  WC.setTouchSize(size);const c=WC.controls;
  c.root.dataset.owned='false';c.root.dataset.defending='false';
  const rect=el=>el.getBoundingClientRect();
  const buttons=[...c.root.querySelectorAll('.wc-act')],radar=rect(WC.matchUI.map);
  for(const el of buttons){
    const r=rect(el),x=r.x+r.width/2,y=r.y+r.height/2;
    if(r.width<44||r.left<radar.right||r.bottom>innerHeight||r.right>innerWidth)throw Error('bounds '+el.dataset.touch);
    if(!el.contains(document.elementFromPoint(x,y)))throw Error('hit target');
    for(const other of buttons){
      if(other===el)continue;
      const t=rect(other);
      if(Math.hypot(t.x+t.width/2-x,t.y+t.height/2-y)<(t.width+r.width)/2+3)throw Error('overlap');
    }
  }
  return buttons.map(b=>Math.round(rect(b).width));
 },size);console.log(width,size,result);
 }
}
assert.deepEqual(errs,[]);assert.deepEqual(remote,[]);console.log('Gesture demo, persisted scale, 12 layouts passed');
}finally{await b.close()}})();
