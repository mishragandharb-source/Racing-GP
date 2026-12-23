'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const GP=require('../public/engine');
const dt=1/120;
function road(v=250,opt={},count=0){
  const r=new GP.Race({steering:false,braking:false,opponents:count,...opt},count?'gp':'trial');
  r.count=0;
  const straight=()=>({curve:0,grade:0});
  r.track={...r.track,sample:straight,at:straight};
  r.plan=new Float32Array(r.track.N).fill(100);
  r.rivalPlan=r.plan;
  r.player.v=v/3.6;
  return r;
}
function step(r,n,command){
  for(let i=0;i<n;i++)r.step(dt,command);
  return r.player;
}

// Compare speed intervals on a level road. The reference simulations include
// real corners and driver inputs, so this is a tolerance check, not telemetry.
for (const [name,v0,v1,distance,time,peak] of [
  ['Montreal T13',306,147,114,1.93,3.7],['Spa T1',285,86,145,3.32,3.6]
]) test(name+' braking reference on a flat straight',()=>{
  const r=road(v0,{brakeFeel:0}); // The progressive package retains the 04 reference calibration.
  let decel=0;
  while(r.player.v>v1/3.6&&r.time<6){
    r.step(dt,{brake:1});
    decel=Math.max(decel,-r.longG);
  }
  assert.ok(Math.abs(r.player.s/distance-1)<.08);
  assert.ok(Math.abs(r.time/time-1)<.16);
  assert.ok(Math.abs(decel/peak-1)<.16);
});

test('The tow fades when pulling out and reduces cornering load in traffic',()=>{
  function chase(d,x,steer=0){
    const r=road(250,{},1);
    Object.assign(r.bots[0],{s:d,x,v:r.player.v});
    step(r,36,{steer});
    return r;
  }
  const close=chase(15,0),far=chase(54,0),clear=chase(15,5);
  assert.ok(close.player.v>far.player.v&&far.player.v>clear.player.v);
  assert.ok(close.player.loadFactor<far.player.loadFactor&&far.player.loadFactor<clear.player.loadFactor);
  assert.ok(Math.abs(chase(15,0,.88).latG)<Math.abs(chase(15,5,.88).latG));
  close.bots[0].x=6;
  step(close,48,{});
  assert.ok(close.player.wake<.02);
});

test('Straight mode opens progressively and closes on braking or turn-in',()=>{
  for(const input of [{brake:1},{gas:1,steer:.6}]){
    const r=road();
    const first=step(r,10,{gas:1}).straight;
    const p=step(r,80,{gas:1});
    assert.ok(first>0&&first<.6&&p.straight>.96);
    assert.ok(p.dragFactor<.7&&p.loadFactor<.6);
    step(r,24,input);
    assert.ok(p.straight<.02&&p.loadFactor>.97);
  }
});

test('Electric boost trades stored energy for speed and has no effect at zero charge',()=>{
  const a=road(285),b=road(285);
  const normal=step(a,210,{gas:1}),attack=step(b,210,{gas:1,boost:true});
  assert.ok(attack.v>normal.v+.3&&attack.energy<normal.energy&&attack.boosting);
  const depleted=road(285);
  depleted.player.energy=0;
  depleted.throttle=1; // start at full throttle to exclude lift-off regen during pedal ramp
  const flat=step(depleted,210,{gas:1,boost:true});
  assert.ok(flat.v<normal.v&&!flat.boosting&&flat.energy===0);
  const left=attack.energy;
  b.recover();
  assert.equal(attack.energy,left);
});

test('Regen is bounded by available energy and does not add brake force',()=>{
  const empty=road(),full=road();
  empty.player.energy=0;full.player.energy=GP.capacity;
  step(empty,90,{brake:1});step(full,90,{brake:1});
  assert.ok(empty.player.energy>0&&empty.player.energy<=350000*.75);
  assert.equal(full.player.energy,GP.capacity);
  assert.equal(empty.player.v,full.player.v);
  const coast=road(),start=coast.player.energy;
  step(coast,90,{});
  assert.ok(coast.player.energy>start);
  const parked=road(0),charge=parked.player.energy;
  step(parked,180,{gas:1,brake:1,boost:true});
  assert.equal(parked.player.energy,charge);
});

test('Locking the tyres compromises initial grip after releasing the brakes',()=>{
  const r=road(200,{abs:false});
  step(r,75,{brake:1});
  assert.ok(r.player.wheelSlip>.85);
  step(r,18,{});
  assert.ok(r.player.wheelSlip>.3);
  step(r,120,{});
  assert.ok(r.player.wheelSlip<.02);
});

test('Braking assist notices a slower car, without slowing an open lane',()=>{
  function follow(x){
    const r=road(180,{braking:true},1);
    Object.assign(r.bots[0],{x,s:18,v:32});
    step(r,12,{gas:1});
    return r;
  }
  assert.ok(follow(0).traffic&&!follow(5).traffic);
  assert.ok(follow(0).player.v<follow(5).player.v);
});

test('Motorcycles do not receive electric boost or car aero',()=>{
  const a=road(220,{bike:true}),b=road(220,{bike:true});
  const normal=step(a,240,{gas:1}),boost=step(b,240,{gas:1,boost:true});
  assert.equal(normal.v,boost.v);
  assert.equal(boost.energy,undefined);
});
