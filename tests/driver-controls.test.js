'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const GP=require('../public/engine');
function flat(speed=200,opts={}){
 const r=new GP.Race({...opts},'trial');r.count=0;r.player.v=speed/3.6;
 const sample=()=>({curve:0,grade:0});r.track={...r.track,sample,at:sample};r.plan=new Float32Array(r.track.N).fill(100);return r;
}
function run(r,seconds,keys){for(let i=0;i<Math.round(seconds*120);i++)r.step(1/120,keys);return r}


for(const bike of [false,true]){
  test((bike?'Bike':'Car')+' responds to a short press and changes direction quickly',()=>{
    for(const speed of [70,200,300]){
      const r=run(flat(speed,{bike}),.05,{steer:1});
      assert(r.steer>(bike?.54:.68));
      if(speed===200)assert(r.yaw>(bike?.002:.005));
      run(r,.15,{steer:1});
      const released=run(flat(speed,{bike}),.2,{steer:1});
      run(released,.067,{});
      for(let i=0;i<30;i++){
        assert(Math.abs(released.steer)<.1,'unexpected steering after release at '+speed+' km/h');
        run(released,1/120,{});
      }
      run(r,.033,{steer:-1});assert(r.steer<0);
      run(r,.05,{steer:-1});assert(r.yawRate<0);
    }
  });
}

test('grip assist does not steer toward the centre or brake on a bend',()=>{
  const r=new GP.Race({track:1},'trial');
  assert.equal(r.o.steering,1);assert.equal(r.o.braking,0);
  let i=0;while(i<r.track.N&&Math.abs(r.track.at(i).curve)<.01)i++;
  assert(i<r.track.N);
  r.count=0;r.player.s=i*r.track.step;r.player.x=2.3;r.player.v=54;
  run(r,.05,{gas:1});
  assert.equal(r.steer,0);assert.equal(r.pressure,0);assert.equal(r.autoBrake,false);
});
test('short key press turns in, unwinds and allows prompt countersteering',()=>{
  const r=run(flat(),.125,{steer:1});
  assert(r.steer>.78&&r.yaw>.02);
  run(r,.4,{});
  assert(Math.abs(r.wheelAngle)<.001&&r.yaw>.02);
  const flip=run(flat(),.125,{steer:1});
  run(flip,.1,{steer:-1});assert(flip.steer<-.5);
});
test('key and stick response sliders act independently',()=>{
  const key=(sensitivity,stick)=>run(flat(200,{sensitivity,stick}),.125,{steer:1}).steer;
  const pad=(sensitivity,stick)=>run(flat(200,{sensitivity,stick}),.125,{steer:.5,analogSteer:true}).steer;
  assert(key(0,5)<key(10,5));assert.equal(key(5,0),key(5,10));
  assert(pad(5,0)<pad(5,10));assert.equal(pad(0,5),pad(10,5));
});
test('200 km/h to rest on level asphalt, with independent bike and car braking limits',()=>{
  function stop(bike,brakeFeel){
    const r=flat(200,{bike,brakeFeel});
    run(r,6,{brake:1,digitalBrake:true});assert.equal(r.player.v,0);
    return r.player.s;
  }
  const quick=stop(false,1),progressive=stop(false,0),bike=stop(true,1);
  assert(quick>58&&quick<66);assert(progressive>93&&progressive<103);
  assert(bike>110&&bike<stop(true,0));
});
test('brake easing reserves grip only during a turn with digital brakes',()=>{
  const drive=(brakeEase,steer=1,digitalBrake=true)=>run(flat(200,{brakeEase}),.52,{brake:1,digitalBrake,steer});
  const off=drive(0),normal=drive(1),strong=drive(2);
  assert(!off.trailBrake&&normal.trailBrake&&strong.trailBrake);
  assert(off.pressure>normal.pressure&&normal.pressure>strong.pressure);
  assert(off.player.x<normal.player.x&&normal.player.x<strong.player.x);
  assert.equal(drive(0,0).player.v,drive(2,0).player.v);
  assert.equal(drive(0,1,false).player.v,drive(2,1,false).player.v);
});
test('optional Monza braking levels start in order and Off never takes over',()=>{
  const first=[0,1,2,3].map(braking=>{
    const r=new GP.Race({track:1,steering:2,braking},'trial');r.count=0;
    for(let i=0;i<9*120;i++){
      r.step(1/120,{gas:1});if(r.autoBrake)return r.player.s;
    }
    return null;
  });
  assert.equal(first[0],null);
  assert(first[3]>0&&first[3]<first[2]&&first[2]<first[1]);
});
