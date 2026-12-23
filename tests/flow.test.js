'use strict';
// Drive the real UI state machine without a browser or third-party dependencies.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const test=require('node:test'),assert=require('node:assert/strict');
const source=name=>fs.readFileSync(path.join(__dirname,'../public',name+'.js'),'utf8');
function harness(options={}){
  let event={},elements={},data=new Map([['rgp.options.v1',JSON.stringify(options)]]),now=0;
  const on=(key,fn)=>event[key]=fn;
  const context=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):(...args)=>{
    for(let arg of args)if(typeof arg==='number')assert(Number.isFinite(arg));
  }});
  const getElementById=id=>elements[id]??={getContext:()=>context,querySelector:()=>null};
  let frame;
  const box=vm.createContext({
    document:{createElement:()=>({getContext:()=>context}),getElementById,addEventListener:on,querySelector:()=>getElementById('world'),querySelectorAll:()=>[]},
    localStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},
    performance:{now:()=>now},navigator:{},window:{},innerWidth:1280,innerHeight:720,devicePixelRatio:1,
    addEventListener:on,requestAnimationFrame:fn=>frame=fn
  });
  const run=s=>vm.runInContext(s,box);
  for(let module of ['engine','art','vehicles','scenery','renderer','view','app'])run(source(module));
  const key=(key,code)=>event.keydown({key,code,preventDefault(){},target:{closest:()=>false}});
  const up=(key,code)=>event.keyup({key,code});
  const change=(key,value)=>event.change({target:{dataset:{key},type:'select-one',value}});
  return {run,key,up,change,els:elements,draw:(ms=50)=>frame(now+=ms),elapse:ms=>{now+=ms},data};
}
test('all five vehicles, all maps and camera modes render without nonfinite coordinates',()=>{
  let {run,els,change,draw}=harness();
  assert.match(els.menu.innerHTML,/Buddh/);
  assert(els.menu.innerHTML.includes('href="https://github.com/mishragandharb-source/Racing-GP/discussions" target="_blank" rel="noopener noreferrer"'));
  run("act('gp')");
  for(let id=0;id<5;id++)for(let track=0;track<6;track++){
    change('track',track);change('vehicle',id);
    run("act('start')");draw();
    assert.match(els.lights.innerHTML,/span/);
    for(let camera=0;camera<3;camera++){
      run('race.o.camera='+camera);
      for(let i=0;i<10;i++){
        run('race.player.s=race.track.length*'+i+'/10');draw();
      }
    }
    run("act('event')");
  }
});
test('GitHub Pages entry loads the same scripts and stylesheet as offline play',()=>{
  const page=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').replace(/\r\n/g,'\n');
  const entry=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8').replace(/\r\n/g,'\n');
  assert.equal(page,entry.replace('<head>','<head>\n<base href="./public/">'));
  for(const [,asset] of page.matchAll(/(?:src|href)="([^"]+\.(?:css|js))"/g)){
    const url=new URL(asset,new URL('./public/','https://mishragandharb-source.github.io/Racing-GP/'));
    assert.equal(url.pathname,'/Racing-GP/public/'+asset);
    assert(fs.existsSync(path.join(__dirname,'../public',asset)));
  }
});
test('pause, resume, trial restart, clean records, ghost, replay and local multiplayer',()=>{
  const {run,key,change,draw,data}=harness();
  const complete=()=>run('for(let i=0;i<30000&&!race.finished;i++)race.step(1/120,{gas:1});finish()');
  change('steering',2);change('braking',2);
  key('Enter');key('Enter');key('Escape');assert.equal(run('page'),'pause');
  key('Enter');assert.equal(run('page'),'race');
  run("act('home');act('trial');act('start')");key('t');assert.equal(run('race.player.v'),50);
  complete();assert.equal(run('page'),'result');assert(data.has('rgp.records.v1'));
  run("act('replay')");draw();key('Escape');assert.equal(run('page'),'result');
  run("act('start')");assert(run('race.best.trace.length')>20);
  run("act('home');act('duel')");change('bike',1);run("act('start')");assert.equal(run('race.best'),null);
  complete();run("act('next')");complete();assert.match(run("$('menu').innerHTML"),/Draw/);
  assert.deepEqual(Object.keys(JSON.parse(data.get('rgp.records.v1'))).sort(),['0-0','1-0']);
});



test('onboard instruments replace speed readout and pause reports measured frame rate',()=>{
  const {run,key,els,draw}=harness();
  run("act('gp'); act('start')");
  key('c');key('c');
  for(let i=0;i<20;i++)draw();
  assert.equal(els.speed.hidden,true);
  key('c');draw();
  assert.equal(els.speed.hidden,false);
  key('Escape');
  assert.match(els.menu.innerHTML,/Canvas 2D/);
  assert.match(els.menu.innerHTML,/1280 x 720/);
  assert.match(els.menu.innerHTML,/20 FPS/);
});

test('pause edits update the braking guide on resume without restarting',()=>{
  const {run,key,change,els,data}=harness();
  assert.match(els.menu.innerHTML,/Driver controls/);
  run("act('trial');act('start')");key('t');
  run('const originalPlan=race.plan, originalCar=race.player');
  key('Escape');run("act('settings')");
  assert.match(els.menu.innerHTML,/Grip assist/);assert.match(els.menu.innerHTML,/Brake easing/);
  change('brakeFeel',0);change('steering',2);change('braking',2);change('sensitivity',3);
  key('Escape');key('Escape');
  assert.equal(run('page'),'race');assert(run('race.plan!==originalPlan&&race.player===originalCar'));
  assert.equal(run('race.o.sensitivity'),3);assert.equal(run('race.o.braking'),2);
  key('Escape');run("act('settings');act('driverReset')");
  const saved=JSON.parse(data.get('rgp.options.v1'));
  assert.equal(saved.braking,0);assert.equal(saved.steering,1);assert.equal(saved.brakeFeel,1);
  key('Escape');key('Escape');assert(run('race.plan===originalPlan'));
});
test('S and D together show brake easing on the HUD',()=>{
  const {run,key,els,draw}=harness();
  run("act('trial');act('start');race.count=0;race.time=2;race.player.v=55");
  key('s');key('d');for(let i=0;i<5;i++)draw();
  assert(run('race.trailBrake'));assert.equal(els.notice.textContent,'Brake easing');
});
test('upgrading steering and braking preferences preserves other choices',()=>{
  const {run}=harness({steering:true,braking:true,track:4,team:3,abs:false});
  assert.equal(run('o.steering'),1);assert.equal(run('o.braking'),0);
  assert.equal(run('o.track'),4);assert.equal(run('o.team'),3);assert.equal(run('o.abs'),false);
});


test('last steering key wins through overlaps, release returns to the held direction',()=>{
  const {run,key,up,draw}=harness();
  run("act('trial');act('start')");key('t');
  key('d');draw();draw();assert(run('race.steer>.8'));
  key('ArrowLeft');draw();assert(run('race.steer<-.25'));
  up('ArrowLeft');draw();assert(run('race.steer>.25'));
  up('d');draw();draw();assert(run('Math.abs(race.steer)<.04'));
});
test('a tap between rendered frames reaches the same physics ticks at 20 and 40 FPS',()=>{
  function trial(split){
    const {run,key,up,draw,elapse}=harness({track:1});
    run("act('trial');act('start')");key('t');
    elapse(10);key('ArrowRight');
    if(split){draw(15);elapse(10)}else elapse(25);
    up('ArrowRight');draw(15);
    return run('race.yaw');
  }
  const slow=trial(false);
  assert(slow>0);assert(Math.abs(slow-trial(true))<1e-9);
});
test('a fast steering tap is registered once and pause clears pending input',()=>{
  const {run,key,up,draw,elapse}=harness({track:1});
  run("act('trial');act('start')");key('t');
  key('a');elapse(2);up('a');draw(8);
  assert(run('race.steer<0'));
  draw(100);assert(run('Math.abs(race.steer)<.05'));
  key('t');key('d');key('Escape');key('Escape');draw();
  assert.equal(run('race.steer'),0);
});

for(const bike of [false,true]){
  const vehicle=bike?'Bike':'Car';
  test(vehicle+' Space overrides W and boost in either order, then releases back to W',()=>{
    const {run,key,up,draw}=harness({bike,track:1});
    run("act('trial');act('start')");
    key('t');key('w');key('Shift');
    for(let i=0;i<6;i++)draw();
    const fast=run('race.player.v');
    key(' ','Space');draw();
    assert(run('race.player.v')<fast,'W + Space should slow the vehicle on the first frame');
    assert(run('race.brake && !race.player.boosting'));
    for(let i=0;i<5;i++)draw();
    assert(run('race.pressure>.98 && race.throttle<.001'));
    const slower=run('race.player.v');
    up(' ','Space');for(let i=0;i<8;i++)draw();
    assert(run('race.player.v')>slower,'holding W resumes acceleration after releasing Space');
    up('w');up('Shift');key('t');
    key(' ');draw();key('W');
    const speed=run('race.player.v');
    for(let i=0;i<6;i++)draw();
    assert(run('race.brake && race.player.v<'+speed));
    for(let i=0;i<100;i++)draw();
    assert.equal(run('race.player.v'),0);
    up('W');for(let i=0;i<13;i++)draw();
    assert.equal(run('race.player.v'),0,'Space alone holds the stop');
    up(' ');key('w');for(let i=0;i<6;i++)draw();
    assert(run('race.player.v>0'));
  });
  test(vehicle+' Space is brake only at rest and slows a reversing vehicle',()=>{
    const {run,key,up,draw}=harness({bike});
    run("act('trial');act('start');race.count=0");
    key(' ','Space');for(let i=0;i<15;i++)draw();
    assert.equal(run('race.player.v'),0);
    key('w');for(let i=0;i<5;i++)draw();
    assert.equal(run('race.player.v'),0);
    up('w');up(' ','Space');draw();
    key('s');for(let i=0;i<20;i++)draw();
    assert(run('race.player.v < -1'));
    key(' ','Space');for(let i=0;i<14;i++)draw();
    assert.equal(run('race.player.v'),0);
  });
}

test('select from the garage, event and leaderboard and preserve vehicle-specific ghosts',()=>{
  const {run,key,change,draw,data,els}=harness({bike:true});
  assert.equal(run('vehicle()'),'MotoGP bike');
  run("act('vehicle')");key('ArrowRight');
  assert.equal(run('vehicle()'),'Hyundai Creta');
  assert.match(els.menu.innerHTML,/Front-wheel drive/);
  run("act('nextVehicle')");assert.equal(run('vehicle()'),'Toyota Fortuner');
  run("act('nextVehicle')");assert.equal(run('vehicle()'),'Mahindra Thar');
  assert.equal(JSON.parse(data.get('rgp.options.v1')).vehicle,4);
  run("act('nextVehicle')");assert.equal(run('vehicle()'),'F1 car');
  run("act('prevVehicle')");assert.equal(run('vehicle()'),'Mahindra Thar');
  run("act('home');act('trial')");change('steering',2);change('braking',2);
  for(const id of [2,3,4]){
    change('vehicle',id);assert.doesNotMatch(els.menu.innerHTML,/Shift to boost/);
    run("act('tune')");assert.doesNotMatch(els.menu.innerHTML,/Wing angle|RWD/);
    run("act('event');act('start')");key('t');draw();
    assert(els.boost.hidden);assert.doesNotMatch(els.rank.innerHTML,/ERS|REGEN/);
    assert.equal(run('race.best'),null);
    run('for(let i=0;i<42000&&!race.finished;i++)race.step(1/120,{gas:1});finish()');
    run("act('replay')");draw();key('Escape');run("act('event');act('start')");
    assert(run('race.best.trace.length>10'));
    run("act('event')");
  }
  assert.deepEqual(Object.keys(JSON.parse(data.get('rgp.records.v1'))).sort(),['2-0','3-0','4-0']);
  run("act('home');act('boards')");change('vehicle',0);
  assert.match(els.menu.innerHTML,/Complete a clean lap/);
  change('vehicle',3);assert.doesNotMatch(els.menu.innerHTML,/Complete a clean lap/);
});
