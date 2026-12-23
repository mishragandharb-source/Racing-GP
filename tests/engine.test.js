const test=require('node:test'),assert=require('node:assert/strict'),G=require('../public/engine.js');
const tick=(r,input={gas:1},seconds=1)=>{for(let i=0;i<seconds*120&&!r.finished;i++)r.step(1/120,input)};
test('Buddh is the default of six circuits',()=>{
  assert.equal(new G.Race().track.name,'Buddh International Circuit');
  assert.equal(G.tracks.length,6);
});
for(const t of G.tracks){
  test(t.name+' has a continuous circuit without intersections',()=>{
    const orient=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
    for(let i=0;i<t.N;i++){
      const a=t.at(i),b=t.at(i+1);
      assert(Math.hypot(a.x-b.x,a.z-b.z)<3.1);
      for(let j=i+2;j<t.N;j++){
        const c=t.at(j),d=t.at(j+1);
        if(orient(a,b,c)*orient(a,b,d)<0&&orient(c,d,a)*orient(c,d,b)<0)
          assert.fail('Intersection '+[i,j]);
      }
    }
  });
  test(t.name+' completes a GP, including timing and ghost data',()=>{
    const r=new G.Race({track:t.id,laps:2,steering:2,braking:2});
    tick(r,{gas:1},420);
    assert(r.finished);assert.equal(r.laps.length,2);assert(r.best);
    for(const lap of r.laps){
      assert.equal(lap.sectors.length,3);
      assert(Math.abs(lap.sectors.reduce((a,b)=>a+b)-lap.time)<.001);
      assert(G.pose(lap.trace,lap.time/2)[1]>0);
    }
  });
}
test('start, throttle, reverse, recovery, invalid lap and time trial',()=>{
  let r=new G.Race({steering:2,braking:2},'trial');
  tick(r,{gas:1},3);assert.equal(r.player.s,0);assert.equal(r.bots.length,0);
  tick(r,{brake:1},2);assert(r.player.v<0);
  tick(r,{gas:1},4);assert(r.player.v>0);
  r.recover();assert.equal(r.player.v,0);assert(!r.valid);
  tick(r,{gas:1},190);assert(r.finished);assert(!r.best);
});
test('manual steering and track limits',()=>{
  let r=new G.Race({steering:false,braking:false},'trial');
  tick(r,{gas:1},7);tick(r,{gas:1,steer:1},2);assert(!r.valid);assert(r.player.x>0);
});


for(const t of G.tracks){
  test(t.name+' bike, two laps with a full grid',()=>{
    const r=new G.Race({track:t.id,laps:2,opponents:15,bike:true,steering:2,braking:2});
    tick(r,{gas:1},420);
    assert(r.finished);assert.equal(r.laps.length,2);assert(r.best);
    assert(r.pos>0&&r.pos<=16);assert.equal(r.bots.length,15);
    assert(t.points.reduce((a,b)=>a+b.curve,0)>0);
  });
}
test('vehicle behaviour, wing adjustment, difficulty and timing rollover',()=>{
  const speed=o=>{let r=new G.Race(o,'trial');tick(r,{gas:1},8);return r.player.v};
  assert(speed({bike:true})<speed({bike:false}));
  // At launch extra downforce helps rear-drive traction. Compare the drag
  // penalty on a flying straight, independent of the start phase.
  function flying(wing){
    const r=new G.Race({wing,braking:false,steering:false},'trial');
    r.count=0;r.player.v=235/3.6;
    r.track={...r.track,sample:()=>({curve:0,grade:0}),at:()=>({curve:0,grade:0})};
    tick(r,{gas:1},3);
    return r.player.v;
  }
  assert(flying(10)<flying(0));
  const rival=difficulty=>{let r=new G.Race({difficulty});tick(r,{},10);return r.bots[0].s};
  assert(rival(3)>rival(0));
  assert.equal(G.clock(59.99999),'1:00.000');
});
