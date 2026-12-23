'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const GP=require('../public/engine');

test('five vehicle choices retain the old records and default to the F1 car',()=>{
  assert.deepEqual(GP.garage.map(entry=>entry.name),['F1 car','MotoGP bike','Hyundai Creta','Toyota Fortuner','Mahindra Thar']);
  assert.equal(new GP.Race().o.vehicle,0);
  assert.equal(new GP.Race({bike:true}).o.vehicle,1);
  assert.equal(new GP.Race({vehicle:4,bike:true}).o.bike,false);
  assert.equal(new GP.Race({vehicle:42}).o.vehicle,0);
  assert.equal(new Set(GP.garage.map((_,vehicle)=>GP.brakingPlan(GP.tracks[0],{vehicle}))).size,5);
});
for(const vehicle of [2,3,4]){
  const model=GP.garage[vehicle];
  test(model.name+' has its own gears, drivetrain and brake priority',()=>{
    const r=new GP.Race({vehicle,opponents:1});
    r.count=0;
    for(const car of [r.spec,r.rivalSpec]){
      assert.equal(car.id,vehicle);assert.equal(car.formula,false);assert.equal(car.bike,false);
      assert.equal(car.split,model.split);assert.equal(car.wheelbase,model.wheelbase);
    }
    assert.equal(GP.gear(-1,r.o),'R');assert.equal(GP.gear(0,r.o),'N');
    assert.equal(GP.gear(75,r.o),model.gears);assert(GP.rpm(75,r.o)<=model.redline);
    const run=boost=>{
      const trial=new GP.Race({vehicle,track:1},'trial');trial.count=0;
      for(let i=0;i<500;i++)trial.step(1/120,{gas:1,boost});
      const v=trial.player.v;
      assert(v>8);assert.equal(trial.player.energy,undefined);
      for(let i=0;i<400;i++)trial.step(1/120,{brake:1,brakeOnly:true,digitalBrake:true,gas:1,boost});
      assert.equal(trial.player.v,0);
      return [v,trial.player.s];
    };
    assert.deepEqual(run(false),run(true));
  });
  test(model.name+' transfers speed in a rear impact without passing through the other SUV',()=>{
    const r=new GP.Race({vehicle,opponents:1}),b=r.bots[0];
    r.count=0;
    Object.assign(b,{s:model.length+.15,prevS:model.length+.15,x:0,prevX:0,v:12});
    r.player.v=48;
    r.step(1/120,{gas:1});
    assert(b.s-r.player.s>=model.length-.01);
    assert(r.player.v<48 && b.v>12 && r.hitCount>0);
  });
  test(model.name+' separates side impacts across its full width',()=>{
    const r=new GP.Race({vehicle,opponents:1}),b=r.bots[0];
    Object.assign(b,{s:0,prevS:0,x:model.width-.05,prevX:model.width+.04,lateralSpeed:-6});
    r.resolveContacts();
    assert(b.x-r.player.x>=model.width-.001);
    assert(r.hitCount>0);
  });
  test(model.name+' resolves a deep initial overlap along a separating axis',()=>{
    const r=new GP.Race({vehicle,opponents:1}),b=r.bots[0];
    Object.assign(b,{s:2,x:0});
    r.resolveContacts();
    const dx=Math.abs(b.x-r.player.x),ds=Math.abs(b.s-r.player.s);
    assert(Number.isFinite(dx+ds));
    assert(dx>=model.width-.001 || ds>=model.length-.001);
  });
  test(model.name+' finishes clean assisted races with six opponents on all six circuits',()=>{
    for(const track of GP.tracks){
      const r=new GP.Race({track:track.id,vehicle,laps:1,opponents:6,steering:2,braking:2});
      for(let i=0;!r.finished&&i<48000;i++)r.step(1/120,{gas:1});
      assert(r.finished&&r.best&&r.best.valid,track.name);
      assert.equal(r.best.sectors.length,3);
      assert(r.field.every(a=>Number.isFinite(a.s+a.x+a.v)&&a.energy===undefined));
    }
  });
}
