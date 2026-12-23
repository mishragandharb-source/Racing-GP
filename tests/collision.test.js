'use strict';
const {Race,gapTo}=require('../public/engine.js');
const assert=require('node:assert/strict'),test=require('node:test');
const dt=1/120;
function setup(bike=false,opponents=1){
  const r=new Race({bike,opponents,laps:3});
  r.count=0;
  return r;
}
function separated(r){
  for(let i=0;i<r.field.length;i++)for(const b of r.field.slice(i+1)){
    const a=r.field[i];
    const longitudinal=Math.abs(gapTo(a,b,r.track.length))-(a.halfS+b.halfS);
    const across=Math.abs(b.x-a.x)-(a.halfX+b.halfX);
    assert(Math.max(longitudinal,across)>-.002,'vehicles still intersect');
  }
}
for(const bike of [false,true]){
  const kind=bike?'Bike':'Car';
  test(kind+' rear impact transfers momentum without swapping positions',()=>{
    const r=setup(bike),a=r.player,b=r.bots[0];
    Object.assign(a,{s:10,v:69});Object.assign(b,{s:bike?12.3:15,x:0,v:25});
    r.step(dt,{gas:1});separated(r);
    assert(b.s>a.s&&b.v>a.v&&b.v>40&&a.v<55);
    assert(Math.abs(b.x)<.05&&Math.abs(a.v+b.v-94)<.5);
    assert.equal(r.hitCount,1);
    for(let i=0;i<25;i++){r.step(dt,{gas:1});separated(r)}
    assert.equal(r.hitCount,1);
  });
  test(kind+' side contact moves both racers apart without a teleport',()=>{
    const r=setup(bike),a=r.player,b=r.bots[0];
    Object.assign(a,{s:15,v:30,push:5});Object.assign(b,{s:15,x:bike?1:2.11,v:30});
    const old=b.x;
    r.step(dt,{gas:1});separated(r);
    assert(b.push>2&&a.push<2&&Math.abs(b.x-old)<.05);
  });
  test(kind+' contact across lap seam and impact from behind',()=>{
    const r=setup(bike),a=r.player,b=r.bots[0];
    Object.assign(a,{s:1,v:6});Object.assign(b,{s:r.track.length-(bike?1.25:4),x:0,v:66});
    r.step(dt);separated(r);assert(a.v>b.v&&r.hitCount===1);
  });
}
test('four-car pack remains separated under prolonged throttle',()=>{
  let r=setup(false,3);
  r.field.forEach((v,i)=>Object.assign(v,{s:i*4.86,x:0,v:i?9:65}));
  for(let i=0;i<400;i++){r.step(dt,{gas:1});separated(r)}
});
test('clear overtake and non-contact ghost have no effect on speed',()=>{
  let r=setup();r.best={trace:[[0,0,0,0],[10,100,0,10]]};
  Object.assign(r.bots[0],{s:1,x:4,v:10});r.player.v=60;
  for(let i=0;i<30;i++)r.step(dt,{gas:1});
  assert(r.player.s>r.bots[0].s&&r.hitCount===0);
});

test('inside lane contact respects the shorter arc through a hairpin',()=>{
  const r=setup(),t=r.track;
  const bend=t.points.reduce((a,b)=>Math.abs(a.curve)>Math.abs(b.curve)?a:b);
  const s=t.points.indexOf(bend)*t.step,x=5*Math.sign(bend.curve);
  r.field.forEach((a,i)=>Object.assign(a,{s:s+(i-.5)*5,prevS:s+(i-.5)*5,x,prevX:x,v:i?14:32}));
  r.resolveContacts();
  const [a,b]=r.field.map(v=>{
    const q=t.sample(v.s);
    return [q.x-q.dz*v.x,q.z+q.dx*v.x];
  });
  assert(Math.hypot(a[0]-b[0],a[1]-b[1])>4.7);
  assert.equal(r.hitCount,1);
});
test('fractional render frames preserve physics and recovery coordinates',()=>{
  const r=setup(),p=r.player;
  p.v=48;r.step(dt,{gas:1});
  const end=p.s,mid=r.display(.5);
  assert.equal(mid.player.s,end*.5);
  assert.equal(mid.bots[0].s,(r.bots[0].s+r.bots[0].prevS)*.5);
  assert.equal(r.display(.75).player.s,.75*end);
  assert.equal(p.s,end);
  r.recover();assert.equal(r.display(.15).player.s,p.s);
});
