'use strict';
const $=id=>document.getElementById(id);
const {Race,tracks,teams,clock,gear,rpm,clamp}=GP;
let o={...GP.defaults},records={},storageOK=true;
try{
  const saved=JSON.parse(localStorage.getItem('rgp.options.v1'))||{};
  // The old on/off steering switch followed a path. Keep other preferences,
  // leaving path following opt-in for this release.
  if(typeof saved.steering==='boolean')saved.steering=saved.steering?1:0;
  if(typeof saved.braking==='boolean')saved.braking=0;
  o=GP.vehicleOptions({...o,...saved});
  records=JSON.parse(localStorage.getItem('rgp.records.v1'))||{};
}catch{storageOK=false}
function save(laps=false){
  try{
    localStorage.setItem('rgp.options.v1',JSON.stringify(o));
    if(laps)localStorage.setItem('rgp.records.v1',JSON.stringify(records));
  }catch{storageOK=false}
}
let page='home',mode='gp',race,keys={},prev=performance.now(),driver=1,first,playhead=0,backTo='home',acc=0;
// Keyboard and touch edges can both arrive between two rendered frames.
// Keep their order until the corresponding 120 Hz physics step.
const heldDirections=new Map(),directionEvents=[];
let activeDirection=0;
function resetControls(){
  keys={};heldDirections.clear();directionEvents.length=0;activeDirection=0;
}
function control(k,down,e){
  const dir=k==='d'||k==='arrowright'?1:k==='a'||k==='arrowleft'?-1:0;
  if(!dir){keys[k]=down;return}
  const source=e.pointerId==null?k:'touch'+e.pointerId;
  if(down)heldDirections.set(source,dir);
  else if(!heldDirections.delete(source))return;
  // The last direction pressed wins until released, even if A and D overlap.
  const value=Array.from(heldDirections.values()).at(-1)||0;
  const now=performance.now();
  const time=e.timeStamp>=0&&e.timeStamp<=now?e.timeStamp:now;
  directionEvents.push({time,value});
}
function steeringAt(time){
  let tap=0;
  while(directionEvents.length&&directionEvents[0].time<=time){
    activeDirection=directionEvents.shift().value;
    if(activeDirection)tap=activeDirection;
  }
  // A tap shorter than one physics tick is still worth a single tick.
  return activeDirection||tap;
}
const current=()=>GP.vehicleId(o);
const formula=()=>current()===0;
const recordKey=(i=o.track)=>current()+'-'+i;
const best=(i=o.track)=>records[recordKey(i)]?.[0];
const vehicle=()=>GP.garage[current()].name;
const difficulties=['Easy','Normal','Hard','Pro'];
const modes={gp:'Grand Prix',trial:'Time trial',duel:'Local multiplayer'};
const logo='<div class="brand"><i class="mark"></i>RACING GP</div>';
const button=(act,name,style='')=>`<button data-act="${act}" class="${style}">${name}</button>`;
const arrow='<span aria-hidden="true">↗</span>';
const option=(k,label,values)=>`<label class="choice">${label}<select data-key="${k}">${values.map((v,i)=>`<option value="${i}" ${Number(o[k])===i?'selected':''}>${v}</option>`).join('')}</select></label>`;
const toggle=(k,label)=>`<label class="choice">${label}<input data-key="${k}" type="checkbox" ${o[k]?'checked':''}></label>`;
const slider=(k,label)=>`<label class="choice">${label}<input type="range" min="0" max="10" data-key="${k}" value="${o[k]}"><output>${o[k]}</output></label>`;
const head=(title,back='home')=>`<div class="bar">${logo}${button(back,'← Back')}</div><h2>${title}</h2>`;
const vehicles=()=>option('vehicle','Vehicle',GP.garage.map(v=>v.name));
const teamChoice=()=>option('team','Team',teams.map(a=>a[0]+' '+a[1]));
const circuitChoice=()=>option('track','Circuit',tracks.map(a=>a.id===0?'Buddh':a.id===2?'Montréal':a.name));
function mapArt(t){
  let {minX,minZ,dx,dz}=View.bounds(t),d=t.points.filter((_,i)=>!(i%3)).map(q=>Math.round(q.x)+','+Math.round(q.z)).join(' ');
  let start=t.at(0),w=Math.max(dx,dz)/55;
  return `<svg aria-label="Circuit layout" role="img" viewBox="${minX-4*w} ${minZ-4*w} ${dx+8*w} ${dz+8*w}">
    <polygon points="${d}" fill="none" stroke="#f4f6f4" stroke-width="${w}" stroke-linejoin="round"/>
    <circle cx="${start.x}" cy="${start.z}" r="${1.6*w}" fill="#ff4921" stroke="#121524" stroke-width="${w*.5}"/></svg>`;
}
function venue(t){
  return `<div class="card track"><div><small class="tag">${t.place}</small><h3>${t.name}</h3></div>${mapArt(t)}
    <div class="metric"><div><small>Distance</small><b>${(t.length/1000).toFixed(3)} km</b></div><div><small>Turns</small><b>${t.turns}</b></div><div><small>Best lap</small><b>${clock(best()?.time)}</b></div></div>
    <p>${t.tip}</p></div>`;
}
function show(next){
  page=next;resetControls();acc=0;const home=page==='home',racing=['race','replay'].includes(page);
  $('hud').hidden=!racing;$('scene').hidden=racing||page==='pause'||page==='result';
  $('pause').hidden=page==='replay';$('replay').hidden=page!=='replay';
  $('touch').hidden=page==='replay';
  let menu=$('menu'),t=tracks[o.track],html='';
  const suv=GP.suv(o);
  menu.className=home?'':'sub';
  if(home)html=`<header>${logo}<div class="micro"><i class="dot"></i>Driver controls &nbsp; / &nbsp; 06</div><a class="feedback" href="https://github.com/mishragandharb-source/Racing-GP/discussions" target="_blank" rel="noopener noreferrer" aria-label="Give feedback on GitHub Discussions (opens in a new tab)">Feedback ${arrow}</a></header>
    ${vehicleArt(o).replace('teamArt','hero')}
    <section class="home">
    <h1>Racing<br> <span>GP</span></h1>
    <nav>${button('gp','Grand Prix '+arrow,'hot wide row')}${button('trial','Time trial')}${button('duel','Multiplayer')}
    ${button('vehicle','<small>Vehicle</small><strong>'+vehicle()+'</strong><span aria-hidden="true">&#8644;</span>','wide row vehiclePick')}${button('team','Team')}${button('tune',o.bike?'Bike setup':'Car setup')}
    ${button('boards','Leaderboards')}${button('settings','Settings')}</nav>
    <div class="soon">Story &nbsp; / &nbsp; Career <small>Coming soon</small></div></section>
    ${button('gp','<div><small>Selected circuit &nbsp; / &nbsp; '+(t.length/1000).toFixed(3)+' km</small><strong>'+t.name+'</strong></div>'+mapArt(t),'venue')}
    <footer><span><kbd>Enter</kbd> Grand Prix &nbsp; <kbd>Esc</kbd> Back</span><span>${storageOK?'06 circuits &nbsp; / &nbsp; 05 vehicles':'Storage unavailable · Session only'}</span></footer>`;
  if(page==='event'){
    html=head(modes[mode])+`<div class="split">${venue(t)}<div class="card">${circuitChoice()}${vehicles()}${teamChoice()}
      ${mode==='gp'?option('laps','Race length',Array.from({length:11},(_,i)=>i+' lap'+(i!==1?'s':''))).replace('<option value="0" >0 laps</option>','')+
        option('opponents','Opponents',Array.from({length:16},(_,i)=>i))+option('difficulty','Difficulty',difficulties):
        '<p style="margin:14px 0">'+(mode==='trial'?'One timed lap. Restart with T for a rolling start. Clean laps set local records.':'Two drivers, one device. Take turns on the same circuit. The fastest clean lap wins.')+'</p>'}
      ${toggle('ghost','Best-lap ghost'+(best()?'':' · No time yet'))}
      <div class="pair" style="margin-top:14px">${button('settings','Assists')}${button('tune',o.bike?'Bike setup':'Car setup')}</div>
      <p class="boostHint">${o.steering===2?'Auto-steering on':'Steer with A / D'} &nbsp; &middot; &nbsp; ${o.braking?'Brake assist on':'Brake with Space or S'}${formula()?' &nbsp; &middot; &nbsp; Shift to boost':''}</p>
      ${button('start',(mode==='duel'?'Start driver 1':'Start event')+' '+arrow,'hot start row')}</div></div>`;
  }
  if(page==='team'||page==='vehicle'){
    html=head('Garage',backTo)+`<div class="split"><div class="card track garage">
      <div class="row"><small class="tag">${suv?'SUV':o.bike?'MotoGP':'Formula'} &nbsp; / &nbsp; 0${current()+1} of 05</small><small>${teams[o.team].slice(0,2).join(' ')}</small></div>
      ${vehicleArt(o)}
      <div class="row"><button class="switch" data-act="prevVehicle" aria-label="Previous vehicle">&#8592;</button>
      <h3 aria-live="polite">${vehicle()}</h3><button class="switch" data-act="nextVehicle" aria-label="Next vehicle">&#8594;</button></div></div>
    <div class="card">${vehicles()}${teamChoice()}<label class="choice">Custom paint <input type="color" data-key="paint" value="${o.paint||teams[o.team][2]}"></label>
    <p style="margin:14px 0">${suv?suv.description:o.bike?'Lean into turns and brake earlier. Bikes have less cornering grip and a higher top speed.':'Hold Shift to boost on straights. Lifting and braking recharge the battery. Following closely reduces cornering grip.'}</p>
    ${suv?'<div class="vehicleInfo"><b>'+suv.drive+'</b><span>'+(suv.wheelbase*1000).toFixed(0)+' mm wheelbase</span></div>':''}
    ${button('paintReset','Team colours')}${button(backTo,'Done','hot start')}</div></div>`;
  }
  if(page==='settings')html=head('Settings',backTo)+`<div class="split controls"><div class="card"><small class="tag">Handling</small>
    ${option('steering','Steering',['Manual','Grip assist','Follow line'])}
    <p class="controlHelp">${['You steer without slide correction.','You choose the line. Grip assist helps catch slides.','The game steers for you. Use Balanced braking for extra help.'][o.steering]}</p>
    ${slider('sensitivity','Key response')}${slider('stick','Stick response')}
    <p class="controlHelp">Raise Key response for quicker turns with A / D or the arrow keys. Try 7 to start.</p>
    ${option('brakeFeel','Brake response',['Progressive','Quick'])}
    ${option('braking','Automatic braking',['Off','Late','Balanced','Early'])}
    ${option('brakeEase','Brake easing',['Off','Normal','Strong'])}
    <p class="controlHelp">Easing reduces keyboard or touch brake pressure as you turn. Analogue triggers stay manual.</p>
    ${toggle('abs','ABS')}${toggle('tc','Traction control')}
    <div class="pair">${button('driverReset','Reset handling','start')}${button(backTo,'Done','start hot')}</div></div>
    <div class="card"><small class="tag">Display and sound</small>
    ${toggle('line','Racing line')}${toggle('map','Mini-map')}${toggle('sound','Engine sound')}${option('camera','Camera',['Chase','High','Onboard'])}${option('quality','Graphics',['Auto','High','Performance'])}
    <details><summary>Keyboard controls</summary>
    ${[['W / ↑','Throttle'],['Space','Brake only · Overrides throttle'],['S / ↓','Brake · Reverse'],['A D / ← →','Steer'],...(formula()?[['Shift','Hold for ERS boost']]:[]),['R','Recover · Invalidates lap'],['T','Restart timed lap'],['C / Q','Camera · Hold to look back'],['L / N / B','Line · Map · Hold big map'],['M / Esc','Sound · Pause']].map(([k,v])=>'<div class="choice"><kbd>'+k+'</kbd>'+v+'</div>').join('')}
    </details></div></div>`;
  if(page==='tune')html=head(o.bike?'Bike setup':'Car setup',backTo)+`<div class="center card">
    ${suv?'<small class="tag">'+vehicle()+'</small><h3>'+suv.drive+'</h3><p>'+suv.description+'</p>':slider('wing',o.bike?'Aero grip':'Wing angle')+'<p>Higher settings trade straight-line speed for cornering grip.</p>'}
    ${slider('brakes','Brake pressure')}<p>Higher pressure can lock the tyres with ABS off. Ease off the brake as you turn to free up grip.</p>
    ${!formula()?'':option('drive','Drivetrain',['AWD · Grip','RWD · Speed'])}
    <div class="pair">${button('resetTune','Reset','start')}${button(backTo,'Done','start hot')}</div></div>`;
  if(page==='boards')html=head('Leaderboards')+`<div class="split">${venue(t)}<div class="card">${circuitChoice()}${vehicles()}
    <div class="choice"><small>Local · Clean laps</small><small>Lap time</small></div>
    ${records[recordKey()]?.map((l,i)=>'<div class="choice">'+(i+1)+' &nbsp; '+l.name+'<b>'+clock(l.time)+'</b></div>').join('')||'<p style="margin:20px 0">Complete a clean lap here to set the first local time.</p>'}
    ${button('trial','Time trial '+arrow,'hot start row')}</div></div>`;
  if(page==='pause')html=`<div class="center card"><small class="tag">${race.track.name}</small><h2>Paused</h2><div class="rendererInfo">${View.renderer} &nbsp; / &nbsp; ${View.resolution} &nbsp; / &nbsp; ${recentFPS?recentFPS+' FPS':'Measuring FPS'}</div><div class="stack">
    ${button('race','Resume','hot')}${mode==='trial'?button('rolling','Restart lap · Rolling start'):''}${button('restart','Restart session')}${button('settings','Settings')}${button('home','Main menu')}</div></div>`;
  if(page==='result'){
    let lap=race.laps.at(-1),title=mode==='gp'?'P'+race.pos+' / '+(race.bots.length+1):mode==='trial'?'Time trial':'Driver '+driver;
    let verdict=mode==='duel'&&driver===2?(!first.valid&&!lap.valid?'No clean laps':!lap.valid?'Driver 1 wins':!first.valid?'Driver 2 wins':first.time===lap.time?'Draw':first.time<lap.time?'Driver 1 wins':'Driver 2 wins'):'';
    html=`<div class="center card"><small class="tag">${t.name} &nbsp; / &nbsp; ${vehicle()}</small><h2>${verdict||title}</h2>
    ${verdict?'<p>Driver 1 &nbsp; '+(first.valid?clock(first.time):'Invalid')+'</p>':''}
    ${race.laps.map((l,i)=>'<div class="choice">'+(verdict?'Driver 2':'Lap '+(i+1))+'<b>'+clock(l.time)+(l.valid?'':' · Invalid')+'</b></div>').join('')}
    <div class="metric">${lap.sectors.map((s,i)=>'<div><small>S'+(i+1)+'</small><b>'+s.toFixed(3)+'</b></div>').join('')}</div>
    <div class="stack">${mode==='duel'&&driver===1?button('next','Pass to driver 2 →','hot'):button('start','Race again','hot')}
    ${button('replay','Watch last lap')}${button('event','Event settings')}${button('home','Main menu')}</div></div>`;
  }
  menu.innerHTML=html;menu.scrollTop=0;
  if(!racing)audio(0);
}
function launch(rolling=false){
  fastSamples=recentFPS=sampleTime=sampleFrames=0;delay=16;frames=slowFrames=reportedHits=0;hudTime=-100;View.setQuality(o.quality===2?.68:1);
  race=new Race(o,mode,best());
  $('boost').hidden=!formula();
  if(rolling){race.count=0;race.player.v=GP.suv(o)?race.spec.pace*.72:50}
  View.prepare(race);show('race');initSound();prev=performance.now();
}
function finish(){
  const id=recordKey();
  for(const lap of race.laps.filter(l=>l.valid)){
    const list=records[id]??=[];
    list.push({...lap,name:mode==='duel'?'Driver '+driver:teams[o.team][0]});
    list.sort((a,b)=>a.time-b.time);list.length=Math.min(list.length,5);
    list.slice(1).forEach(l=>delete l.trace);
  }
  save(true);show('result');
}
function act(a){
  if(a==='gp'||a==='trial'||a==='duel'){mode=a;show('event');return}
  if(['settings','team','vehicle','tune'].includes(a))backTo=page;
  if(a==='start'){driver=1;first=null;launch();return}
  if(a==='next'){first=race.laps[0];driver=2;launch();return}
  if(a==='restart'||a==='rolling'){launch(a==='rolling');return}
  if(a==='prevVehicle'||a==='nextVehicle'){
    o.vehicle=GP.mod(current()+(a==='nextVehicle'?1:-1),GP.garage.length);
    o.bike=o.vehicle===1;save();show(page);
    $('menu').querySelector('[data-act="'+a+'"]')?.focus({preventScroll:true});
    return;
  }
  if(a==='driverReset'){
    for(const k of ['steering','braking','brakeFeel','brakeEase','sensitivity','stick','abs','tc'])o[k]=GP.defaults[k];
    save();show('settings');return;
  }
  if(a==='resetTune'){Object.assign(o,GP.suv(o)?{brakes:5}:{wing:5,brakes:5,drive:1});save();show('tune');return}
  if(a==='paintReset'){o.paint='';save();show(page);return}
  if(a==='race'){race.setAssists(o);View.setQuality(o.quality===2?.68:1);initSound();prev=performance.now()}
  if(a==='replay')playhead=0;
  show(a);
}
document.addEventListener('click',e=>{let b=e.target.closest('[data-act]');if(b)act(b.dataset.act)});
document.addEventListener('input',e=>{if(e.target.type==='range')e.target.nextElementSibling.value=e.target.value});
document.addEventListener('change',e=>{
  let k=e.target.dataset.key;
  if(!k)return;
  o[k]=e.target.type==='checkbox'?e.target.checked:k==='paint'?e.target.value:k==='bike'?!!Number(e.target.value):Number(e.target.value);
  if(k==='bike')o.vehicle=Number(o.bike);
  if(k==='vehicle'){o.vehicle=GP.vehicleId(o);o.bike=o.vehicle===1}
  if(k==='team')o.paint='';
  save();let y=$('menu').scrollTop;show(page);$('menu').scrollTop=y;
  $('menu').querySelector('[data-key="'+k+'"]')?.focus({preventScroll:true});
});
function pause(){if(page==='race')show('pause')}
addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function keyName(e){
  return e.code==='Space'||e.key===' '||e.key==='Spacebar'?'space':e.key.toLowerCase();
}
addEventListener('keydown',e=>{
  const k=keyName(e);
  if(page==='race')e.preventDefault();
  if(e.repeat)return;
  if(k==='escape'){
    e.preventDefault();
    if(page==='race')pause();
    else if(page==='pause')act('race');
    else if(page==='replay')show('result');
    else if(['team','vehicle','settings','tune'].includes(page))show(backTo);
    else show('home');
    return;
  }
  if(page!=='race'){
    if((page==='vehicle'||page==='team')&&(k==='arrowleft'||k==='arrowright')&&!e.target.closest('input,select')){
      e.preventDefault();act(k==='arrowleft'?'prevVehicle':'nextVehicle');return;
    }
    if(k==='enter'&&!e.target.closest('input,select,button,a')){
      e.preventDefault();
      if(page==='home')act('gp');
      else if(page==='pause')act('race');
      else if(page==='event')act('start');
      else if(page==='replay')show('result');
    }
    return;
  }
  control(k,true,e);
  if(k==='r'&&!race.count)race.recover();
  if(k==='t'){
    if(mode==='trial')launch(true);else race.say('Lap restart is available in time trial');
  }
  if(k==='c'||k==='m'||k==='l'||k==='n'){
    if(k==='c')o.camera=(o.camera+1)%3;
    else {let option={m:'sound',l:'line',n:'map'}[k];o[option]=!o[option]}
    Object.assign(race.o,o);save();
    if(k==='m'){initSound();race.say('Sound '+(o.sound?'on':'off'))}
  }
});
addEventListener('keyup',e=>control(keyName(e),false,e));
for(const b of document.querySelectorAll('#touch button')){
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);control(b.dataset.key,true,e)};
  b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>control(b.dataset.key,false,e);
}
let sound,gain,osc;
function initSound(){
  if(!o.sound||!window.AudioContext)return;
  if(!sound){
    sound=new AudioContext();gain=sound.createGain();osc=sound.createOscillator();
    gain.gain.value=0;osc.type='sawtooth';
    const filter=sound.createBiquadFilter();filter.frequency.value=610;
    osc.connect(filter).connect(gain).connect(sound.destination);osc.start();
  }
  if(sound.state==='suspended')sound.resume().catch(()=>{});
}
function audio(revs){
  if(!sound)return;
  gain.gain.setTargetAtTime(o.sound && revs ? .035 : 0,sound.currentTime,.025);
  osc.frequency.setTargetAtTime(revs/(o.bike?34:52)||65,sound.currentTime,.04);
}
let reportedHits=0;
function impactSound(strength){
  if(!sound||!o.sound)return;
  const src=sound.createBufferSource(),env=sound.createGain(),tone=sound.createBiquadFilter();
  const buffer=sound.createBuffer(1,Math.round(sound.sampleRate*.22),sound.sampleRate);
  const a=buffer.getChannelData(0);
  for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.exp(-5*i/a.length);
  src.buffer=buffer;tone.frequency.value=420+strength*1060;
  env.gain.value=.18+.16*strength;
  src.connect(tone).connect(env).connect(sound.destination);src.start();
}
let hudTime=-100,delay=16,slowFrames=0,frames=0;
let recentFPS=0,sampleTime=0,sampleFrames=0,fastSamples=0;
function trackFrame(dt){
  if(dt<=0||dt>1)return;
  sampleTime+=dt;sampleFrames++;
  if(sampleTime>=.75){
    recentFPS=Math.round(sampleFrames/sampleTime);
    sampleTime=sampleFrames=0;
  }
}
const hudCache={};
function hud(id,html){
  if(hudCache[id]!==html){$(id).innerHTML=html;hudCache[id]=html}
}
function render(r,replay=false){
  const p=r.player,rev=rpm(p.v,o),lap=r.elapsed;
  const shown=replay?r:r.display(acc*120);
  View.draw(shown,keys.q);
  if(o.map||keys.b)View.map(r.track,shown,keys.b);
  if(!replay&&r.hitCount!==reportedHits){
    reportedHits=r.hitCount;
    impactSound(r.contact);
  }
  if(prev-hudTime<40&&!r.finished)return;
  hudTime=prev;
  const position=replay?'REPLAY':mode==='gp'?'P'+r.pos+' <em>/ '+(r.bots.length+1)+'</em>':mode==='duel'?'DRIVER '+driver:'TIME TRIAL';
  let energy='';
  if(formula()&&!replay){
    const pct=Math.round(100*p.energy/GP.capacity);
    const flow=p.boosting?'boost':p.recharge>1000?'regen':p.deployment>1000?'deploy':'idle';
    const label=flow==='idle'?(pct<8?'LOW':'ERS'):flow.toUpperCase();
    const aero=p.straight>.65?'STRAIGHT':'CORNER';
    energy='<div class="hybrid '+flow+'"><span>'+label+'<b>'+pct+'%</b></span>'+
      '<i><i style="width:'+pct+'%"></i></i><span>'+aero+'<b>'+(p.wake>.08?(Math.abs(r.latG)>.7?'WAKE':'TOW'):'')+'</b></span></div>';
  }
  hud('rank','<strong>'+position+'</strong><small>LAP '+r.lap+' / '+r.total+'</small>'+energy);
  hud('timing','<small>BEST '+clock(r.best?.time)+'</small><b>'+clock(lap)+'</b><div>'+
    [0,1,2].map(i=>'<span class="'+(r.sectors[i]?'complete':'')+'">S'+(i+1)+' '+(r.sectors[i]?.toFixed(2)||'')+'</span>').join('')+'</div>');
  const currentGear=gear(p.v,o),redline=GP.suv(o)?.redline||15300;
  $('speed').hidden=o.camera===2&&!keys.q;
  hud('speed','<b>'+currentGear+'</b><strong>'+Math.round(Math.abs(p.v)*3.6)+'</strong> <small>km/h</small><div><i style="width:'+Math.round(rev*100/redline)+'%"></i></div><small>'+rev+' RPM</small>');
  hud('lights',r.count?[0,1,2,3,4].map(i=>'<span class="'+(3.6-r.count>=i*.58?'on':'')+'"></span>').join(''):'');
  $('notice').textContent=replay?'Lap replay':r.count?'Hold W or ↑ to launch':r.time<1?'GO!':r.contact>.08?'Contact':r.time<r.until?r.message:!r.valid?'Invalid lap':keys.space&&p.v===0?'Release Space to accelerate':r.holdAtStop&&p.v===0?'Release and hold S or Down again to reverse':r.lockup>.34?'Wheel lock':r.autoBrake?(r.traffic?'Traffic ahead':'Brake assist'):r.trailBrake?'Brake easing':r.absActive?'ABS':r.draft?(formula()&&Math.abs(r.latG)>.7?'Dirty air':'Slipstream'):'';
  audio(replay?0:rev);
}
function frame(now){
  const actual=Math.max(0,(now-prev)/1000);let dt=Math.min(.1,actual);prev=now;
  if(page==='race'){
    if(dt>0){
      trackFrame(actual);
      delay+=.064*(dt*1000-delay);
      if(++frames%120===0&&o.quality===0){
        // Drop resolution promptly when overloaded. Require a sustained
        // recovery before rebuilding buffers at a higher resolution.
        if(delay>23){slowFrames=Math.min(2,slowFrames+1);fastSamples=0}
        else if(delay<17.3&&slowFrames>0){
          if(++fastSamples>=4){slowFrames--;fastSamples=0}
        }else fastSamples=0;
        View.setQuality([1,.83,.68][slowFrames]);
      }
    }
    let pad=navigator.getGamepads?.()?.[0],axis=pad?.axes[0]||0;
    const analog=Math.sign(axis)*Math.max(0,(Math.abs(axis)-.09)/.91);
    // Space is brake-only. Keep the held keys intact so W works again on release.
    const brakeOnly=!!keys.space;
    const digitalBrake=brakeOnly||!!(keys.s||keys.arrowdown);
    const throttle=keys.w||keys.arrowup?1:pad?.buttons[7]?.value||0;
    const input={gas:brakeOnly?0:throttle,
      boost:!brakeOnly&&(!!keys.shift||!!pad?.buttons[5]?.pressed),
      brakeOnly,digitalBrake,brake:digitalBrake?1:pad?.buttons[6]?.value||0,
      analogSteer:false,steer:0};
    acc+=dt;
    const tick=1/120;
    while(acc>=tick){
      acc-=tick;
      const digital=steeringAt(acc<tick?now:now-acc*1000);
      input.analogSteer=!digital&&analog!==0;
      input.steer=digital||analog;
      race.step(tick,input);
    }
    render(race);
    if(race.finished)finish();
  }else if(page==='replay'){
    playhead+=dt;
    const l=race.laps.at(-1),point=GP.pose(l.trace,playhead);
    if(!point)show('result');
    else render({...race,player:{...race.player,s:point[1],x:point[2],v:point[3]},bots:[],elapsed:playhead,
      o:{...o,ghost:false},yaw:point[5]||0,lean:point[4]||0,pitch:0,steer:0,brake:false,autoBrake:false,sectors:l.sectors.filter((_,i)=>l.sectors.slice(0,i+1).reduce((a,b)=>a+b,0)<=playhead)},true);
  }
  requestAnimationFrame(frame);
}
show('home');requestAnimationFrame(frame);

