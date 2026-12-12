// A reproducible stress test. The scripted side always chases the ball and
// sprints straight at goal, so scores do not predict human match results.
const assert = require('node:assert/strict');
global.window = global;
require('../game/sim.js');

for (let difficulty = 0; difficulty < 4; difficulty++) {
  let seed = 19768;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const s = new WC.Sim({random, difficulty});
  const counts = {};
  for (let i = 0; i < 85000 && s.phase !== 'fulltime'; i++) {
    if (s.phase === 'halftime') s.action('skip');
    if (s.restart?.team === 0) s.action(s.setPiece ? 'shoot' : 'pass', .84, {x:s.attackDir(), z:.68});
    const p = s.selected, b = s.ball, own = b.owner === p.id;
    const x = own ? s.attackDir(0)*54 : b.x, z = own ? 0 : b.z;
    const d = Math.hypot(x-p.x,z-p.z) || 1;
    if (own && p.x*s.attackDir(0) > 30 && i%20 === 0) s.action('shoot');
    if (!own && i%47 === 0) s.action('tackle');
    if (own && i%115 === 0) s.action('through');
    s.update(1/60, {x:(x-p.x)/d,z:(z-p.z)/d,sprint:true,press:i%700<110,jockey:!own&&i%500<32});
    for (const e of s.drainEvents()) counts[e.type] = (counts[e.type] || 0) + 1;
    assert.ok(Number.isFinite(b.x+b.y+b.z));
  }
  assert.equal(s.phase, 'fulltime');
  assert.equal(counts.half, 1);
  assert.equal(counts.end, 1);
  assert.equal(s.goals.length, s.score[0]+s.score[1]);
  assert.equal(counts.goal || 0, s.goals.length);
  for (let t=0;t<2;t++) assert.ok(s.stats.completed[t] <= s.stats.passes[t]);
  console.log('Level',difficulty+1,'score',s.score,'shots',s.stats.shots,'saves',s.stats.saves,'seconds',Math.round(s.elapsed));
}
