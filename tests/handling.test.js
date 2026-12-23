const test = require('node:test');
const assert = require('node:assert/strict');
const GP = require('../public/engine');

const dt = 1 / 120;
function straight(bike, options = {}, grade = 0, speed = 200) {
  const r = new GP.Race({bike, opponents:0, brakeFeel:0, braking:false, steering:false, abs:true, tc:true, ...options}, 'trial');
  r.count = 0;
  r.track = {...r.track, sample:() => ({curve:0, grade, dx:1, dz:0})};
  r.player.v = speed / 3.6;
  return r;
}
function run(r, input, ticks = 60) {
  for (let i=0; i<ticks; i++) r.step(dt, input);
  return r;
}

for (const bike of [false, true]) {
  const kind = bike ? 'Bike' : 'Car';

  test(kind + ' keeps drag and engine resistance under gentle and heavy braking', () => {
    const speeds = [0, .05, .4, 1].map(brake=>run(straight(bike), {brake}).player.v);
    assert.ok(speeds[0] < 200/3.6);
    assert.ok(speeds.every((v,i)=>i===0 || v < speeds[i-1]), speeds.join(', '));
    const low = run(straight(bike, {wing:0}), {brake:.12});
    const high = run(straight(bike, {wing:10}), {brake:.12});
    assert.ok(high.player.v < low.player.v);
    const up = run(straight(bike, {}, .05), {brake:.12});
    const down = run(straight(bike, {}, -.05), {brake:.12});
    assert.ok(up.player.v < down.player.v);
  });

  test(kind + ' stops from 200 km/h, holds and waits for a new press to reverse', () => {
    const r = straight(bike);
    const start = r.player.s;
    run(r, {brake:1}, 960);
    assert.equal(r.player.v, 0);
    const distance = r.player.s - start;
    const bounds = bike ? [95,145] : [93,103];
    assert.ok(distance>bounds[0] && distance<bounds[1], distance+' m');
    run(r, {}, 12);
    run(r, {brake:1}, 24);
    assert.equal(r.player.v, 0);
    run(r, {brake:1}, 48);
    assert.ok(r.player.v < 0);
  });

  test(kind + ' loads the front axle and uses ABS to prevent lockup', () => {
    const assisted = run(straight(bike), {brake:1}, 120);
    const manual = run(straight(bike, {abs:false}), {brake:1}, 120);
    assert.ok(assisted.frontLoad > assisted.spec.front);
    assert.ok(assisted.absActive);
    assert.equal(assisted.lockup, 0);
    assert.ok(manual.lockup > 0);
    assert.ok(manual.player.v > assisted.player.v);
    run(assisted, {}, 48);
    assert.equal(assisted.pressure, 0);
    assert.ok(!assisted.absActive);
  });

  test(kind + ' slides almost straight on locked tyres without opposite steering', () => {
    for (const direction of [-1, 1]) {
      const r = straight(bike, {abs:false}, 0, 100);
      run(r, {steer:direction*.8, brake:1}, 120);
      assert.ok(r.lockup > .9);
      assert.ok(r.yaw * direction >= 0 && Math.abs(r.player.x) < .1);
    }
  });

  test(kind + ' gives braking priority over throttle and clears forces on recovery', () => {
    const r = run(straight(bike), {gas:1}, 36);
    const before = r.player.v;
    run(r, {gas:1, brake:1, steer:.6}, 36);
    assert.ok(r.player.v < before && r.throttle < .01 && r.pressure > .95);
    r.recover();
    for (const field of ['pressure','yawRate','sideVelocity','wheelAngle','longG','latG','lockup']) {
      assert.equal(r[field], 0, field);
    }
    assert.equal(r.player.v, 0);
    assert.equal(r.holdAtStop, false);
  });

  test(kind + ' has reduced air drag in a slipstream while braking', () => {
    function follow(x) {
      const r = new GP.Race({bike, opponents:1, steering:false, braking:false}, 'gp');
      r.count = 0;
      r.player.v = 200/3.6;
      Object.assign(r.bots[0], {x, s:18, v:r.player.v});
      return run(r, {brake:.2}, 24);
    }
    const behind = follow(0), clear = follow(5);
    assert.ok(behind.draft && !clear.draft);
    assert.ok(behind.player.v > clear.player.v && behind.player.v < 200/3.6);
  });

  test(kind + ' shares available tyre grip between braking and steering', () => {
    const coast = run(straight(bike), {steer:.75});
    const hard = run(straight(bike), {steer:.75, brake:1});
    const direct = run(straight(bike), {brake:1});
    assert.ok(Math.abs(hard.latG) < Math.abs(coast.latG));
    assert.ok(Math.abs(hard.yaw) < .32, 'Excess rotation during turn-in');
    assert.ok(hard.player.v > direct.player.v);
    assert.ok(hard.player.v < coast.player.v);
  });

  test(kind + ' steers symmetrically, limits high speed lock and returns to centre', () => {
    const right = run(straight(bike, {}, 0, 100), {steer:.7}, 30);
    const left = run(straight(bike, {}, 0, 100), {steer:-.7}, 30);
    const fast = run(straight(bike, {}, 0, 250), {steer:.7}, 30);
    assert.ok(right.wheelAngle > fast.wheelAngle);
    assert.ok(right.player.x > 0 && Math.abs(right.player.x + left.player.x)<1e-6);
    run(right, {}, 120);
    assert.ok(Math.abs(right.wheelAngle)<.001);
    const stopped = run(straight(bike, {}, 0, 0), {steer:1}, 120);
    assert.equal(stopped.player.x, 0);
    assert.equal(stopped.yaw, 0);
  });
}

test('Each circuit has separate car and bike corner speeds', () => {
  for (const track of GP.tracks) {
    const car = new GP.Race({track:track.id,bike:false},'trial');
    const bike = new GP.Race({track:track.id,bike:true},'trial');
    assert.ok(car.plan.length === car.track.N && bike.plan.length === car.track.N);
    for (const plan of [car.plan,bike.plan]) assert.ok(plan.every(v=>Number.isFinite(v) && v>0));
    assert.ok(Math.min(...car.plan)>Math.min(...bike.plan),track.id);
  }
});
