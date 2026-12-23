'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const test=require('node:test'),assert=require('node:assert/strict');
const GP=require('../public/engine.js');
const ctx=vm.createContext({GP,document:{createElement:()=>({getContext:()=>({})})}});
for(const file of ['scenery','vehicles','renderer']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../public',file+'.js'),'utf8'),ctx);
}
const {Vehicles,CircuitGL}=vm.runInContext('({Vehicles,CircuitGL})',ctx);
test('all track and fence spans contain complete, finite triangles',()=>{
  for(const t of GP.tracks){
    const {vertices,spans,fences}=CircuitGL.mesh(t);
    assert(vertices.every(Number.isFinite));
    // A vertical row of spectators should never be stretched along a sloping stand.
    let rows=0;
    for(let k=0;k<vertices.length;k+=60){
      if(vertices[k+9]!==11)continue;
      assert.equal(vertices[k],vertices[k+50]);assert.equal(vertices[k+2],vertices[k+52]);
      const height=vertices[k+1]-vertices[k+51];assert(height>1&&height<1.5);
      rows++;
    }
    assert(rows>0);
    assert.equal(spans[0],0);assert.equal(spans.at(-1),fences[0]);
    assert.equal(fences.at(-1)*10,vertices.length);
    for(const starts of [spans,fences]){
      assert.equal(starts.length,Math.ceil(t.N/32)+1);
      for(let i=1;i<starts.length;i++){
        assert(starts[i]>starts[i-1]);assert.equal(starts[i]%3,0);
      }
    }
  }
});
test('both vehicle classes supply detailed and lightweight geometry with unit normals',()=>{
  for(const bike of [true,false]){
    const low=Vehicles.mesh(bike,false),high=Vehicles.mesh(bike,true);
    assert(high.length>low.length);
    for(const model of [low,high]){
      assert(model.every(Number.isFinite));assert.equal(model.length%30,0);
      for(let i=0;i<model.length;i+=10)assert(Math.abs(Math.hypot(model[i+3],model[i+4],model[i+5])-1)<.001);
    }
  }
});

test('elevation and grade are continuous at the start line on every circuit',()=>{
  for(const t of GP.tracks){
    const a=t.sample(t.length-.001),b=t.sample(.001);
    assert(Math.abs(a.y-b.y)<.0006&&Math.abs(a.grade-b.grade)<.001);
    for(const p of t.points)assert(Number.isFinite(p.y)&&Math.abs(p.grade)<.18);
    const heights=t.points.map(p=>p.y);
    assert(Math.max(...heights)>Math.min(...heights)+1);
  }
});
test('elevated road geometry matches the surface sampled by vehicles',()=>{
  const track=GP.tracks[5],{spans,vertices}=CircuitGL.mesh(track);
  for(let j=0;j<spans.length-1;j++){
    const a=track.sample(32*j*track.step);
    const idx=spans[j]*10;
    assert(Math.abs(vertices[idx+1]-a.y)<.001);
    assert(Math.abs(vertices[idx+11]-a.y)<.001);
    assert(Math.abs((vertices[idx]+vertices[idx+10])/2-a.x)<.001);
  }
});
test('tyres carry rotation tags and both vehicle meshes reach the road',()=>{
  for(const bike of [false,true])for(const large of [false,true]){
    const model=Vehicles.mesh(bike,large);
    let bottom=1,rear=false,front=false;
    for(let i=0;i<model.length;i+=10)if(model[i+9]===18){
      bottom=Math.min(bottom,model[i+1]);
      if(model[i+2]>0)front=true;else rear=true;
    }
    assert(rear&&front);
    assert(Math.abs(bottom)<.0001);
  }
});

test('all three road vehicles have unique bodies and road contact at both detail levels',()=>{
  const sizes=new Set();
  for(const type of [2,3,4])for(const large of [true,false]){
    const model=Vehicles.mesh(type,large),car=GP.garage[type];
    assert(model.every(Number.isFinite));assert.equal(model.length%30,0);sizes.add(model.length);
    const wheels=new Set();let low=Infinity,roof=0;
    for(let i=0;i<model.length;i+=10){
      const [x,y,z,nx,ny,nz]=model.subarray(i,i+6);
      assert(Math.abs(Math.hypot(nx,ny,nz)-1)<.001);
      if(model[i+9]===18){
        wheels.add(Math.sign(x)+','+Math.sign(z));
        low=Math.min(low,y);
      }
      roof=Math.max(roof,y);
    }
    assert.equal(wheels.size,4);assert(Math.abs(low)<.001);assert(Math.abs(roof-car.height)<.15);
  }
  assert.equal(sizes.size,6);
});
