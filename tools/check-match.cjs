const assert = require('node:assert/strict');
global.window = global;
require('../game/sim.js');
const still = {x:0,z:0,sprint:false};

function drill(distance, action, frameRate = 60) {
  const sim = new WC.Sim({random:()=>.5});
  sim.phase = 'live';
  sim.restart = null;
  for (const player of sim.players) player.active = [8,9].includes(player.id);
  const passer = sim.players[9], receiver = sim.players[8];
  sim.put(passer,-22,-5);
  sim.put(receiver,-22+distance,-5);
  sim.takeBall(passer);
  sim.action(action,.65,{x:1,z:0});
  for (let i = 0; i < 3*frameRate && sim.ball.owner === null; i++) {
    sim.update(1/frameRate,{x:0,z:1,sprint:false});
  }
  assert.equal(sim.ball.owner,receiver.id,action+' '+distance+'m @ '+frameRate+'Hz');
  return sim;
}
for (const fps of [30,60,120]) {
  for (const distance of [8,24,36]) {
    for (const type of ['pass','halfPass','highPass','oneTwo','through','powerThrough','loftThrough']) {
      drill(distance,type,fps);
    }
  }
}
const normal = drill(24,'pass'), split = drill(24,'through');
assert.ok(split.selected.x > normal.selected.x+3,'through balls should run into space');

// A queued shot must keep the intended corner even if the next stick sample changes.
const sim = drill(8,'pass');
const attacker = sim.selected;
sim.kickData = {target:attacker.id,team:0};
sim.ball.owner = null;
sim.action('shoot',.9,{x:1,z:-.85});
sim.input = {x:1,z:.8};
sim.takeBall(attacker,true);
assert.equal(sim.kickData.kind,'shoot');
assert.ok((sim.ball.z+sim.ball.vz/sim.ball.vx*(53.5-sim.ball.x))<0);
assert.equal(sim.queuedKick,null);

const spot = new WC.Sim({mode:'penalty',random:()=>.99});
spot.action('power',1,{x:1,z:.72});
const events = [];
for(let i=0;i<1200;i++){
  spot.update(1/60,still);
  events.push(...spot.drainEvents());
  if(spot.phase==='restart')break;
}
assert.equal(spot.practice.goals,1);
assert.equal(spot.phase,'restart');
assert.equal(events.filter(e=>e.type==='net').length,1);

// A defender between the passer and receiver must still be able to intercept.
const block = new WC.Sim({random:()=>.5});
for(const p of block.players)p.active=[8,9,14].includes(p.id);
block.phase='live';block.restart=null;
block.put(block.players[9],-22,0);block.put(block.players[8],0,0);block.put(block.players[14],-11,0);
block.takeBall(block.players[9]);block.action('pass',.65,{x:1,z:0});
for(let i=0;i<120 && block.ball.owner===null;i++)block.update(1/60,still);
assert.equal(block.ball.owner,14);
console.log('63 pass scenarios, one-touch aim, interception and penalty replay cycle passed.');

// Manual directional selection should survive the next defensive planning tick.
const defence = new WC.Sim({random:()=>.5});
defence.phase='live';
defence.restart=null;
defence.takeBall(defence.players[20]);
defence.chooseControl(defence.players[5]);
defence.put(defence.selected,-16,0);
defence.put(defence.players[7],-16,6);
defence.put(defence.players[20],-14,5);
assert.ok(defence.action('directionalSwitch',0,{x:0,z:1}));
assert.equal(defence.controlled,7);
defence.update(1/60,{...still,jockey:true,press:true});
assert.equal(defence.controlled,7);
assert.ok(defence.selected.jockey);
assert.ok(defence.helper && defence.helper.id!==7);
defence.update(1/60,still);
assert.equal(defence.helper,null);
assert.equal(defence.selected.jockey,false);

// The same screen-relative corner must be reachable after the half-time change of ends.
for(const half of [1,2]){
  const sim=new WC.Sim({random:()=>.5});
  sim.half=half;
  sim.setRestart('penalty',0,0,0);
  const d=sim.attackDir();
  const aim={x:.3*d,z:.82*d};
  assert.equal(sim.action('pass'),false);
  assert.ok(sim.setPiece);
  sim.action('shoot',.75,aim);
  assert.ok(sim.ball.vz*d>0);
  assert.ok(sim.ball.vx*d>0);
  assert.ok(sim.placement(aim).y>1.18);
}

function keeperDrill(pace,offset,kind){
  const sim=new WC.Sim({random:()=>.02});
  sim.phase='live';
  sim.restart=null;
  const keeper=sim.players[11];
  sim.put(keeper,51.4,0);
  Object.assign(sim.ball,{x:50.6,y:.8,z:offset,vx:pace,vy:0,vz:0});
  sim.lastTouch=9;
  sim.kickData={shot:kind==='shoot',threat:true,team:0,kicker:9,age:.45,kind};
  sim.freeBall(.01);
  return sim;
}
const caught=keeperDrill(22,0,'shoot');
assert.equal(caught.ball.owner,11);
assert.equal(caught.stats.saves[1],1);
const parried=keeperDrill(38,.21,'shoot');
assert.equal(parried.ball.owner,null);
assert.ok(parried.ball.vx<0);
assert.equal(parried.lastTouch,11);
assert.equal(parried.stats.saves[1],1);
const swept=keeperDrill(18,0,'through');
assert.equal(swept.ball.owner,11);
assert.equal(swept.stats.saves[1],0);
console.log('Defensive selection, containment, second defender, shot direction, catch and rebound passed.');

// The keeper narrows the angle and can claim an exposed touch instead of
// letting an attacker run the ball through the goalmouth.
const breakaway=new WC.Sim({random:()=>.5});
breakaway.phase='live';breakaway.restart=null;
const gk=breakaway.players[11],striker=breakaway.players[9];
breakaway.put(striker,42,6);breakaway.takeBall(striker);
breakaway.put(gk,51.2,0);
for(let i=0;i<75;i++)breakaway.keepGoal(gk,1/60);
assert.ok(gk.z>0 && gk.z<1.6);
breakaway.put(striker,49,1);breakaway.takeBall(striker);
breakaway.put(gk,breakaway.ball.x+.6,breakaway.ball.z);
breakaway.keepGoal(gk,1/60);
assert.equal(breakaway.ball.owner,gk.id);
assert.equal(gk.anim,'catch');
assert.equal(breakaway.stats.saves[1],0);
console.log('Keeper angle and breakaway collection passed.');
