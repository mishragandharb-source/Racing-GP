'use strict';
// Coordinates in plan view. Distances elsewhere are metres, speeds m/s and times seconds.
const GP = (() => {
  const clamp=(v,a,b)=>Math.max(a,Math.min(v,b)), mod=(v,n)=>(v%n+n)%n;
  const teams=[
    ['Vayu','Prime','#ff4327'], ['Nimbus','Racing','#17d8de'], ['Solar','Sport','#ffbb1b'],
    ['Orbit','Works','#9882ff'], ['Kite','Motor','#e9f1f5'], ['Jade','Racing','#16d698'],
    ['Vector','GP','#3783ff'], ['Blaze','Sport','#ff4e96']
  ];
  // Dimensions and power delivery are tuned for this game's circuits.
  // IDs 0 and 1 retain the original lap-record and ghost keys.
  const garage=[
    {name:'F1 car'}, {name:'MotoGP bike'},
    {name:'Hyundai Creta',badge:'CRETA',description:'Compact and quick to turn. Carry speed through the chicanes.',
      drive:'Front-wheel drive',length:4.33,width:1.8,height:1.64,wheelbase:2.61,axle:.805,radius:.338,tyre:.215,
      mass:1380,front:.6,cgHeight:.55,inertia:1.64,area:.84,power:115000,driveMax:5.65,split:1,
      muY:1.09,muX:1.12,brakeMu:1.03,brakeMax:13.6,frontSlip:.056,rearSlip:.036,redline:6500,gears:7,
      pace:53,roll:.014,engine:1.03,rollAngle:.042},
    {name:'Toyota Fortuner',badge:'FORTUNER',description:'A longer wheelbase and a heavier body. Brake a little earlier and use the torque on exit.',
      drive:'Rear-wheel drive',length:4.8,width:1.89,height:1.84,wheelbase:2.75,axle:.826,radius:.387,tyre:.265,
      mass:2170,front:.53,cgHeight:.68,inertia:2.08,area:1.09,power:153000,driveMax:5.15,split:0,
      muY:1.0,muX:1.04,brakeMu:.99,brakeMax:12.7,frontSlip:.06,rearSlip:.039,redline:4750,gears:6,
      pace:51,roll:.017,engine:1.27,rollAngle:.061},
    {name:'Mahindra Thar',badge:'THAR',description:'Short wheelbase, four-wheel drive and a tall stance. Use short steering inputs on fast bends.',
      drive:'Four-wheel drive',length:4.05,width:1.87,height:1.87,wheelbase:2.45,axle:.817,radius:.39,tyre:.27,
      mass:1840,front:.54,cgHeight:.71,inertia:1.59,area:1.42,power:108000,driveMax:5.38,split:.45,
      muY:.935,muX:1.03,brakeMu:.94,brakeMax:12.1,frontSlip:.062,rearSlip:.042,redline:5300,gears:6,
      pace:45,roll:.02,engine:1.36,rollAngle:.078}
  ];
  const vehicleId=o=>Number.isInteger(o.vehicle)&&garage[o.vehicle]?o.vehicle:(o.bike?1:0);
  const suv=o=>vehicleId(o)>=2?garage[vehicleId(o)]:null;
  function vehicleOptions(o){
    const vehicle=vehicleId(o);
    return {...o,vehicle,bike:vehicle===1};
  }
  const defaults={track:0,quality:0,bike:false,team:0,laps:2,opponents:6,difficulty:1,steering:1,braking:0,
    sensitivity:7,stick:5,brakeEase:1,brakeFeel:1,
    abs:true,tc:true,line:true,map:true,sound:true,ghost:true,camera:0,wing:5,brakes:5,drive:1,paint:''};
  const layouts=[
    ['Buddh International Circuit','Greater Noida, India',5125,16,'Brake early for Turn 3. Take a late apex for a fast exit onto the back straight.',
      [[200,163],[115,171],[72,175],[62,171],[60,156],[58,117],[50,102],[27,77],[13,60],[15,53],[24,50],[85,46],[340,30],[368,28],[377,33],[380,47],[394,142],[396,151],[404,158],[439,165],[450,173],[448,188],[439,195],[418,198],[390,197],[376,191],[362,186],[347,188],[332,194],[329,206],[333,217],[334,228],[325,239],[286,267],[262,278],[238,275],[218,261],[211,240],[216,220],[232,203],[260,196],[291,191],[309,182],[314,171],[318,159],[327,146],[325,131],[316,125],[292,124],[277,118],[262,101],[255,98],[245,104],[242,122],[253,139],[253,151],[247,157],[234,160]]],
    ['Monza','Monza, Italy',5793,11,'Brake hard before the opening chicane. Keep the exits clean for the long straights.',
      [[190,200],[108,199],[95,198],[90,194],[86,181],[78,178],[39,177],[17,173],[3,158],[-1,136],[4,109],[16,92],[80,55],[89,49],[90,38],[98,34],[135,18],[150,22],[158,35],[171,58],[170,71],[164,104],[167,116],[181,123],[254,145],[266,148],[280,143],[293,147],[307,163],[329,167],[458,165],[487,165],[496,171],[493,184],[475,196],[438,201],[356,202]]],
    ['Gilles Villeneuve','Montréal, Canada',4361,14,'Keep the car settled through the chicanes. The far hairpin leads into a long sprint.',
      [[58,137],[21,138],[10,145],[1,138],[2,121],[10,111],[41,100],[68,92],[77,83],[84,63],[93,58],[112,51],[122,42],[123,30],[131,23],[149,26],[189,34],[229,37],[265,37],[274,42],[278,54],[289,60],[332,66],[367,63],[397,58],[431,59],[468,65],[478,72],[477,81],[468,86],[430,84],[399,87],[302,105],[126,121],[106,135],[91,136]]],
    ['Silverstone','Silverstone, UK',5891,18,'Aim for a smooth arc through Copse. Ease off early for the fast changes of direction.',
      [[396,165],[433,193],[441,206],[437,220],[426,242],[427,260],[434,282],[428,293],[420,293],[399,273],[385,270],[376,276],[373,291],[365,295],[351,291],[324,264],[291,239],[167,169],[149,160],[130,161],[112,171],[94,182],[74,182],[59,169],[57,148],[64,126],[120,33],[137,19],[155,20],[172,29],[227,63],[241,67],[264,62],[284,64],[303,77],[316,80],[327,74],[338,56],[352,52],[451,69],[472,78],[478,88],[475,96],[459,100],[367,117],[347,121],[336,132],[337,143],[349,147],[365,145]]],
    ['Bahrain','Sakhir, Bahrain',5412,15,'Brake in a straight line before Turn 10. Open the steering early on the exit.',
      [[650,665],[305,874],[241,913],[219,915],[216,898],[229,854],[226,834],[203,812],[178,770],[130,638],[84,484],[81,460],[102,446],[139,461],[231,532],[296,565],[339,579],[377,641],[428,650],[482,617],[550,586],[570,561],[567,538],[540,520],[458,515],[391,508],[339,478],[314,457],[286,453],[279,435],[291,410],[443,211],[491,161],[558,76],[581,63],[617,76],[720,146],[799,232],[815,271],[824,378],[839,430],[872,447],[906,428],[1075,286],[1109,267],[1131,277],[1118,324],[1070,407]]],
    ['Spa-Francorchamps','Stavelot, Belgium',7004,19,'Plan ahead for the Kemmel straight and slow down before the final chicane.',
      [[281,201],[381,71],[405,37],[400,22],[381,29],[298,116],[143,295],[73,380],[61,418],[56,461],[28,500],[26,541],[55,600],[268,956],[364,1068],[388,1076],[414,1053],[444,1054],[491,1091],[523,1097],[556,1083],[620,991],[650,966],[704,951],[720,931],[703,918],[671,919],[543,937],[519,928],[495,895],[397,773],[334,669],[318,608],[334,563],[363,535],[409,527],[459,513],[470,488],[448,451],[446,423],[470,397],[564,313],[576,287],[565,250],[509,137],[468,105],[430,103],[380,121],[347,143],[320,185],[304,226],[286,240],[274,231],[270,218]]]  ];
  // Centripetal-like tangent weighting keeps short hairpins stable beside long straights.
  // Periodic elevation splines in metres. They capture the character of the
  // circuits and join continuously at the lap boundary, without changing lap distance.
  const profiles=[
    [0,0,2,6,14,17,12,8,5,1,-3,-3,2,4,1,-1,-3,-4,-2,0],
    [0,0,.4,1.4,3.5,2.5,3,5,6,5.5,4,1,0,-1,-1,0],
    [0,.3,1,1.6,1.4,0,-.4,.3,1.7,1,.5,1,1.1,0,-.4,0],
    [0,1,.5,-2,-4,-3,-2,0,1,3,4,2,-2,-3,-1,0],
    [0,0,-2,1,4,7,6,7,8,5,1,-2,-3,1,.4,0],
    [0,1,-6,-18,-19,9,22,27,26,24,22,20,13,4,-6,-16,-26,-35,-43,-48,-51,-53,-48,-41,-32,-28,-23,-18,-11,-4,-1,0]
  ];
  function elevation(id,u){
    const v=profiles[id],f=mod(u,1)*v.length,j=Math.floor(f),t=f-j;
    const a=v[mod(j-1,v.length)],b=v[j],c=v[(j+1)%v.length],d=v[(j+2)%v.length];
    return b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)));
  }
  function circuit([name,place,length,turns,tip,p],id){
    if(id===5)p=p.map(([x,z])=>[-x,z]); // Spa runs clockwise.
    const path=[], n=p.length, dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    let total=0;
    for(let i=0;i<n;i++){
      let [a,b,c,d]=[-1,0,1,2].map(k=>p[mod(i+k,n)]);
      for(let j=0;j<100;j++){
        let t=j/100,u=1-t,point=b.map((v,k)=>v*(1+2*t)*u*u+c[k]*(1+2*u)*t*t+
          (c[k]-a[k])*dist(b,c)/(dist(a,b)+dist(b,c))*t*u*u-
          (d[k]-b[k])*dist(b,c)/(dist(c,d)+dist(b,c))*u*t*t);
        if(path.length)total+=dist(path.at(-1),point);
        path.push([...point,total]);
      }
    }
    total+=dist(path.at(-1),p[0]);path.push([...p[0],total]);
    let N=Math.round(length/3), step=length/N,points=[],j=1;
    for(let i=0;i<N;i++){
      let s=i*total/N;
      while(path[j][2]<s)j++;
      let a=path[j-1],b=path[j],t=(s-a[2])/(b[2]-a[2]);
      const xy=k=>(a[k]+t*(b[k]-a[k]))*length/total;
      points.push({x:xy(0),z:xy(1),y:elevation(id,i/N)});
    }
    const at=i=>points[mod(i,N)];
    for(let i=0;i<N;i++){
      let a=at(i-1),b=at(i+1),q=at(i),l=Math.hypot(b.x-a.x,b.z-a.z);
      q.dx=(b.x-a.x)/l;q.dz=(b.z-a.z)/l;q.grade=(b.y-a.y)/l;
    }
    for(let i=0;i<N;i++){
      let a=at(i-3),b=at(i+3),q=at(i);
      q.curve=Math.atan2(a.dx*b.dz-a.dz*b.dx,a.dx*b.dx+a.dz*b.dz)/(6*step);
    }
    function sample(s){
      let f=mod(s,length)/step,i=Math.floor(f),a=at(i),b=at(i+1),t=f-i;
      const lerp=k=>a[k]+(b[k]-a[k])*t;
      return {x:lerp('x'),y:lerp('y'),grade:lerp('grade'),z:lerp('z'),dx:lerp('dx'),dz:lerp('dz'),curve:lerp('curve')};
    }
    return {id,name,place,length,turns,tip,points,step,N,at,sample};
  }
  const tracks=layouts.map(circuit);
  const clock=s=>s==null?'–:––.–––':Math.floor(Math.round(s*1000)/60000)+':'+((Math.round(s*1000)%60000)/1000).toFixed(3).padStart(6,'0');
  function gear(v,o={}){
    if(v<-.2)return 'R';
    if(v<.2)return 'N';
    const car=suv(o);
    if(car)return Math.min(car.gears,1+Math.floor(v*car.gears/car.pace));
    return vehicleId(o)===1?Math.min(6,1+Math.floor(v/16)):Math.min(8,1+Math.floor(v/12));
  }
  function rpm(v,o={}){
    const car=suv(o),speed=Math.abs(v);
    if(!car)return Math.round(3800+Math.min(1,speed/12)*4400+speed%12*575);
    const step=car.pace/car.gears,n=Math.min(car.gears-1,Math.floor(speed/step));
    const floor=n?car.redline*(.45+.043*n):850;
    return Math.round(floor+(car.redline-floor)*Math.min(1,speed/step-n));
  }
  function pose(trace,time){
    if(!trace?.length||time>trace.at(-1)[0])return null;
    let a=0,b=trace.length-1;
    while(b-a>1){let m=(a+b)>>1;if(trace[m][0]<=time)a=m;else b=m;}
    let u=trace[a],v=trace[b],k=clamp((time-u[0])/(v[0]-u[0]||1),0,1);
    return u.map((x,i)=>x+k*(v[i]-x));
  }
  // Signed distance to another racer, including cars on different laps.
  function gapTo(a,b,L){
    const d=b.s-a.s;
    return d-L*Math.round(d/L);
  }
  // Car and bike are intentionally different single-track vehicle models.
  // SI units. Forces below are divided by mass (N/kg). These are game
  // calibrations, not measured data from a particular vehicle.
  const gravity=9.81,rho=1.225;
  function setup(o){
    const wing=clamp(o.wing,0,10),pressure=clamp(o.brakes,0,10);
    const car={
      mass:796,wheelbase:3.54,cgHeight:.32,front:.46,inertia:1.84,
      area:1.18+.047*wing,lift:1.64+.15*wing,aeroFront:.455,
      muX:1.78,brakeMu:1.14,muY:1.93,frontSlip:.065,rearSlip:.041,
      maxLock:.49,brakeMax:20+2.32*pressure,bias:.571,
      driveMax:o.drive?14.3:13.75,ice:o.drive?400000:381000,
      engine:1.59,roll:.016,steeringHz:11.5
    };
    const bike={
      mass:239,wheelbase:1.44,cgHeight:.552,front:.507,inertia:.466,
      area:.288+.009*wing,lift:.048+.009*wing,aeroFront:.64,
      muX:1.28,brakeMu:1.28,muY:1.61,frontSlip:.054,rearSlip:.037,
      maxLock:.402,brakeMax:11.3+1.14*pressure,bias:.818,
      driveMax:11.42,power:181000,engine:1.17,roll:.014,steeringHz:7.1
    };
    const model=suv(o),id=vehicleId(o);
    const c=model?{...model,lift:0,aeroFront:.5,maxLock:.56,bias:.64,
      brakeMax:model.brakeMax*(.65+.07*pressure)}:id===1?bike:car;
    c.id=id;c.bike=id===1;c.formula=id===0;c.suv=!!model;
    c.length=model?.length??(c.bike?2.16:4.82);
    c.width=model?.width??(c.bike?.98:2.09);
    // Responsive brake package has its own tyre and pressure limits.
    // Both the braking guide and simulation use the selected package.
    if(o.brakeFeel===1){
      c.brakeMu*=model?1.09:c.bike?1.12:1.67;
      c.brakeMax*=model?1.1:c.bike?1.16:1.50;
    }
    c.drag=.5*rho*c.area/c.mass;
    c.down=.5*rho*c.lift/c.mass;
    c.a=(1-c.front)*c.wheelbase;c.b=c.front*c.wheelbase;
    return c;
  }

  // Formula car systems. Energy in J, power in W. The deployment map and
  // the aero zones are approximations for these circuits. No lap scripts.
  const capacity=4e6;
  function resetSystems(a,initial=false){
    if(initial)a.energy=.82*capacity;
    a.deployment=a.recharge=a.straight=a.wake=0;
    a.boosting=false;a.dragFactor=a.loadFactor=1;
    a.wheelSlip=0;
  }

  // Use the strongest wake, not a stack of bonuses from a train of cars.
  // The tow fades as we pull out, while reduced downforce hurts fast turns.
  function air(a,field,t,dt,curve,enable){
    let tow=0;
    if(a.v>12){
      for(const b of field){
        if(a===b||b.finish||b.v<12)continue;
        const d=gapTo(a,b,t.length);
        if(d<=0||d>95)continue;
        const width=2.8+.016*d;
        const across=Math.abs(a.x-b.x)/width;
        if(across>=1)continue;
        const overlap=(1-across*across)**2;
        const speed=clamp((Math.min(a.v,b.v)-12)/36,0,1);
        const depth=clamp((d-2)/4,0,1)*((95-d)/90)**2;
        tow=Math.max(tow,overlap*depth*speed);
      }
    }
    a.wake+=(tow-a.wake)*(1-Math.exp(-dt*13));
    const opening=enable&&a.v>34&&Math.abs(curve)<.0014&&
      Math.abs(t.at(Math.floor((a.s+Math.max(26,a.v*.76))/t.step)).curve)<.0018;
    a.straight+=((opening?1:0)-a.straight)*(1-Math.exp(-dt*(opening?6:22)));
    a.dragFactor=(1-.32*a.straight)*(1-.27*a.wake);
    a.loadFactor=(1-.47*a.straight)*(1-.31*a.wake);
  }
  function powerLimit(a,c,v,boost,dt){
    const fast=clamp((v-77)/21,0,1);
    const reserve=clamp(a.energy/8e5,0,1);
    const normal=(a.straight>.5?300000:245000)*(1-.91*fast)*reserve;
    const attack=350000*clamp((100-v)/7,0,1);
    const electric=boost&&v>18?attack:normal;
    a.boosting=boost&&electric>normal&&a.energy>0;
    return c.ice+.92*Math.min(electric,a.energy/dt);
  }
  function meter(a,c,dt,v,throttle,drive,rearBrake){
    // Meter only torque that actually made it through the contact patches.
    // Regen replaces part of friction braking and never doubles the force.
    const watts=c.mass*Math.max(0,v);
    const excess=Math.max(0,drive*watts-c.ice*throttle);
    a.deployment=Math.min(a.energy/dt,excess/.92);
    a.recharge=a.deployment>0||v<4?0:
      Math.min((capacity-a.energy)/dt,.81*Math.min(350000,rearBrake*watts));
    a.energy=clamp(a.energy+(a.recharge-a.deployment)*dt,0,capacity);
    a.boosting=a.boosting&&a.deployment>1000;
  }

  // Leave room for an overlapping car. A bot picks a side when it
  // closes on traffic and stays there until its rear axle is clear.
  function raceLane(b,field,t,curve,goal){
    let nearest=null,dist=44,lo=-5.6,hi=5.6;
    for(const c of field){
      if(c===b||c.finish)continue;
      const d=gapTo(b,c,t.length),dx=c.x-b.x;
      if(Math.abs(d)<10){
        if(dx>0)hi=Math.min(hi,c.x-2.7);else lo=Math.max(lo,c.x+2.7);
      }
      if(d>0&&d<dist&&Math.abs(dx)<2.65){nearest=c;dist=d}
    }
    if(b.mark&&(b.mark.finish||gapTo(b,b.mark,t.length)<-11||gapTo(b,b.mark,t.length)>48))b.mark=null;
    if(nearest&&!b.mark&&dist<34&&goal>nearest.v-1){
      const left=nearest.x-3.45,right=nearest.x+3.45;
      const cost=x=>{
        let v=Math.abs(b.x-x)+Math.abs(x)*.25;
        if(x<lo||x>hi)v+=10;
        for(const c of field){
          if(c===b||c===nearest||c.finish||Math.abs(c.x-x)>2.9)continue;
          const gap=gapTo(b,c,t.length);
          if(gap>-9&&gap<dist+5)v+=6;
        }
        return v;
      };
      b.passLane=clamp(cost(left)<cost(right)?left:right,-5.5,5.5);
      b.mark=nearest;
    }
    const desired=b.mark?b.passLane:clamp(curve*115,-2.2,2.2);
    b.aim=lo<=hi?clamp(desired,lo,hi):b.x;
    if(nearest){
      const room=Math.max(0,dist-6.6);
      const closing=Math.max(0,b.v-nearest.v);
      if(dist<9+.18*b.v+.046*closing*closing){
        goal=Math.min(goal,Math.max(0,nearest.v+(room-.09*b.v)*1.25));
      }
    }
    return goal;
  }
  function trafficSpeed(p,field,L){
    let limit=Infinity;
    for(const b of field){
      if(b===p||b.finish)continue;
      const d=gapTo(p,b,L);
      if(d<3||d>60)continue;
      const side=(b.x-p.x)+.14*(b.lateralSpeed-p.lateralSpeed);
      if(Math.abs(side)>2.36)continue;
      const safe=6.6+.095*p.v;
      const closing=Math.max(0,p.v-b.v);
      if(d<safe+.24*p.v+.05*closing*closing)
        limit=Math.min(limit,Math.max(0,b.v+1.1*(d-safe)));
    }
    return limit;
  }

  // Each node gets a cornering limit, then a backwards braking pass.
  // Use only the remaining grip in bends. Leaving a margin allows time
  // to build brake pressure, steer into the corner and handle a slope.
  const plans=new WeakMap();
  function speedPlan(track,c){
    if(!plans.has(track))plans.set(track,new Map());
    const cache=plans.get(track),key=[c.id,c.area,c.brakeMax,c.brakeMu].join('/');
    if(cache.has(key))return cache.get(key);
    const n=track.N,step=track.step,speeds=new Float32Array(n);
    const safety=c.suv?.71:c.bike?.725:.8;
    for(let i=0;i<n;i++){
      const turn=Math.abs(track.at(i).curve);
      const k=turn/(safety*c.muY)-c.down;
      speeds[i]=Math.min(100,Math.sqrt(gravity/Math.max(.0001,k)));
    }
    for(let j=n*2-1;j>=0;j--){
      const i=j%n,q=track.at(i),v=speeds[(i+1)%n],v2=v*v;
      const load=gravity+c.down*v2;
      const lat=clamp(Math.abs(q.curve)*v2/(c.muY*load),0,.99);
      const tyre=Math.min(c.brakeMax,c.brakeMu*load*Math.sqrt(1-lat*lat));
      // A short wheelbase leaves less rear load for braking while leaning.
      const balance=.67*(1-lat*.96)*load*(1-c.front)*c.wheelbase/c.cgHeight;
      const decel=Math.max(3,Math.min(.73*tyre,balance)+.8*c.drag*v2+gravity*q.grade);
      speeds[i]=Math.min(speeds[i],Math.sqrt(v2+2*step*decel));
    }
    cache.set(key,speeds);
    return speeds;
  }
  function planAt(track,speeds,s){
    const f=mod(s,track.length)/track.step,i=Math.floor(f);
    return speeds[i]+(speeds[(i+1)%track.N]-speeds[i])*(f-i);
  }

  // Each axle spends one traction budget on longitudinal and lateral
  // tyre force. Excess brake demand can lock that axle with ABS disabled.
  function axle(out,c,load,mu,slip,peak,brake,drive,reserve,abs,tc,fade){
    const cap=Math.max(.001,(brake>0?c.brakeMu:c.muX)*load*mu);
    const side=c.muY*load*mu;
    const hold=clamp(reserve,0,.87);
    const room=Math.sqrt(1-hold*hold);
    const locking=!abs?clamp((brake/cap-1)*2.7,0,1)*fade:0;
    const spinning=!tc?clamp((drive/cap-1)*1.34,0,1):0;
    const longitudinal=drive>0?Math.min(drive,cap*(tc?room:1)):
      -Math.min(brake,cap*(abs?room:1));
    const used=longitudinal/cap;
    const remaining=Math.sqrt(Math.max(0,1-used*used));
    out.x=longitudinal*(1-.32*locking-.24*spinning);
    out.availableY=side*remaining;
    out.y=side*clamp(slip/peak,-remaining,remaining);
    if(locking>0){
      // A sliding tyre resists its travel direction. In wheel coordinates
      // this is offset by the slip angle, even at full steering lock.
      out.y=-out.x*Math.sin(slip);
      out.x*=Math.cos(slip);
    }
    out.lock=locking;out.spin=spinning;
    out.abs=abs&&brake>cap*room+.02;
    out.tc=tc&&drive>cap*room+.02;
  }

  class Race {
    constructor(options={},mode='gp',best=null){
      this.o=vehicleOptions({...defaults,...options});this.mode=mode;this.track=tracks[this.o.track];
      this.spec=setup(this.o);this.plan=speedPlan(this.track,this.spec);
      this.rivalSpec=setup({...defaults,vehicle:this.o.vehicle});
      this.rivalPlan=speedPlan(this.track,this.rivalSpec);
      this.frontTyre={};this.rearTyre={};
      this.player={s:0,v:0,x:0,name:'You',color:this.o.paint||teams[this.o.team][2]};
      this.bots=Array.from({length:mode==='gp'?this.o.opponents:0},(_,i)=>{
        let team=teams[(i+this.o.team+1)%teams.length];
        return {name:team[0]+' '+(i+1),s:8+8*i,v:0,x:i%2?-2.4:2.4,color:team[2],seed:i};
      });
      this.total=mode==='gp'?this.o.laps:1;
      this.field=[this.player,...this.bots];
      for(const a of this.field){
        if(this.spec.formula)resetSystems(a,true);
        a.lateralSpeed=0;a.push=0;a.heading=0;a.prevX=a.x;a.prevS=a.s;
      }
      this.contact=0;this.hitCount=0;this.lastHit=-1;this.impactSide=0;
      this.resetMotion();this.time=0;this.count=3.6;this.lap=1;this.start=0;this.best=best;this.finished=false;
      this.laps=[];this.yaw=0;this.steer=0;this.message='';this.until=0;this.newLap();
    }
    setAssists(options){
      Object.assign(this.o,options);
      this.spec=setup(this.o);
      this.plan=speedPlan(this.track,this.spec);
    }
    newLap(){
      this.valid=true;this.sectors=[];this.trace=[[0,0,this.player.x,this.player.v,0,0]];
    }
    say(msg){this.message=msg;this.until=this.time+2}
    resetMotion(){
      if(this.spec.formula)resetSystems(this.player);
      this.draft=false;
      this.prevLean=this.prevYaw=0;this.lean=0;this.throttle=0;this.pressure=0;this.pitch=0;
      this.yawRate=this.sideVelocity=this.prevWheel=this.wheelAngle=this.inputSteer=0;
      this.tyreAccel=this.longG=this.latG=this.lockup=0;this.frontLoad=this.spec.front;
      this.traffic=this.trailBrake=this.holdAtStop=this.autoBrake=this.brake=this.tcActive=this.absActive=false;
      this.reverseDelay=0;this.slip=0;this.steer=0;this.yaw=0;
    }
    recover(){
      this.resetMotion();
      const p=this.player;
      const x=[0,-3,3,-6,6].find(lane=>!this.bots.some(b=>!b.finish&&
        Math.abs(gapTo(p,b,this.track.length))<6&&Math.abs(b.x-lane)<2.25))??0;
      Object.assign(p,{x,v:0,push:0,lateralSpeed:0,heading:0,prevX:x,prevS:p.s});
      this.valid=false;this.say('Recovered · Lap invalid');
    }
    hit(strength,side){
      if(strength<1.25)return;
      if(this.time-this.lastHit>.16){
        this.lastHit=this.time;this.hitCount++;
      }
      this.impactSide=side;
      this.contact=Math.max(this.contact,clamp(strength/21,.12,1));
    }
    // Project overlapping pairs apart along the entry face. Equal-mass impulses
    // transfer momentum only when closing. Extra passes resolve close packs.
    resolveContacts(){
      const field=this.field,L=this.track.length,{length,width,bike}=this.spec;
      for(const a of field){
        const yaw=Math.abs(a.heading),sn=Math.sin(yaw),cs=Math.cos(yaw);
        a.halfS=(length*cs+width*sn)/2;
        a.halfX=(width*cs+length*sn)/2;
      }
      for(let pass=0;pass<12;pass++){
        let correction=0;
        for(let i=0;i<field.length-1;i++){
          const a=field[i];if(a.finish)continue;
          for(let j=i+1;j<field.length;j++){
            const b=field[j];if(b.finish)continue;
            const ds=gapTo(a,b,L);
            if(Math.abs(ds)>length*3)continue;
            const dx=b.x-a.x,wx=a.halfX+b.halfX,px=wx-Math.abs(dx);
            if(px<=0)continue;
            // Distance along the inside lane is shorter than the same arc on
            // the centreline. Account for that compression and corner yaw.
            const turn=this.track.sample(a.s+ds*.5).curve;
            const scale=clamp(1-turn*(a.x+b.x)*.5,.4,1);
            const sx=(a.halfS+b.halfS+Math.abs(turn*ds)*width*.5)/scale;
            const ps=sx-Math.abs(ds);
            if(ps<=0)continue;
            const priorS=Math.abs(ds-(b.s-b.prevS)+(a.s-a.prevS));
            const priorX=Math.abs(b.prevX-a.prevX);
            const front=priorS>=sx&&priorX<wx?true:priorX>=wx&&priorS<sx?false:ps<px;
            const sign=(front?ds:dx)<0?-1:1;
            const penetration=front?ps:px;
            correction=Math.max(correction,penetration);
            const move=(penetration+.001)*.5*sign;
            let closing;
            if(front){
              a.s-=move;b.s+=move;
              closing=(a.v-b.v)*sign;
              if(closing<=0)continue;
              const impulse=closing*(closing>2?.61:.5)*sign;
              a.v-=impulse;b.v+=impulse;
              const scrape=clamp(dx*closing*.064,-2.6,2.6);
              a.push-=scrape;b.push+=scrape;
            }else{
              a.x-=move;b.x+=move;
              closing=(a.lateralSpeed+a.push-b.lateralSpeed-b.push)*sign;
              if(closing<=0)continue;
              const impulse=closing*.62*sign;
              a.push-=impulse;b.push+=impulse;
              const friction=clamp((a.v-b.v)*.16,-closing*.33,closing*.33);
              a.v-=friction;b.v+=friction;
            }
            if(i===0)this.hit(closing,front?0:-sign);
          }
        }
        for(const car of field){
          if(Math.abs(car.x)>12){car.x=clamp(car.x,-12,12);car.push=0}
        }
        if(correction<.001)break;
      }
    }
    // Interpolate a view of the last two fixed ticks. Never feed presentation
    // coordinates back into contact resolution, timing, or recorded laps.
    display(fraction){
      if(!this.time||this.finished)return this;
      if(!this.view){
        const cars=this.field.map(a=>Object.create(a));
        this.view=Object.assign(Object.create(this),{player:cars[0],field:cars,bots:cars.slice(1)});
      }
      const view=this.view,blend=(a,b)=>a+(b-a)*fraction;
      for(let i=0;i<this.field.length;i++){
        const a=this.field[i],v=view.field[i];
        v.s=blend(a.prevS,a.s);v.x=blend(a.prevX,a.x);
      }
      view.yaw=blend(this.prevYaw,this.yaw);
      view.lean=blend(this.prevLean,this.lean);
      view.wheelAngle=blend(this.prevWheel,this.wheelAngle);
      return view;
    }
    get elapsed(){return this.time-this.start}
    get pos(){return 1+this.bots.filter(b=>b.s>this.player.s||b.finish<this.time).length}
    drive(dt,input,q){
      const {o,track:t,player:p,spec:c}=this;
      const follow=(a,b,hz)=>a+(b-a)*(1-Math.exp(-dt*hz));
      const gas=clamp(input.gas||0,0,1),manual=clamp(input.brake||0,0,1);
      const steer=clamp(input.steer||0,-1,1);
      const v=p.v,speed=Math.abs(v),v2=v*v;
      const off=Math.abs(p.x)>7.6;
      const mu=(off?.49:1)*(c.formula?1-.2*p.wheelSlip:1);
      if(c.formula)air(p,this.field,t,dt,q.curve,
        !off&&gas>.55&&manual<.01&&!this.brake&&Math.abs(steer)<.18&&Math.abs(this.steer)<.2);
      const aero=c.down*v2*(c.formula?p.loadFactor:1);
      const normal=gravity+aero;
      const grade=gravity*q.grade/Math.hypot(1,q.grade);
      const latLimit=mu*c.muY*normal;

      // A continuous brake press holds the vehicle after stopping. A
      // fresh press while stationary requests reverse after a short hold.
      if(manual<=.02){this.holdAtStop=false;this.reverseDelay=0}
      else if(v>.015||input.brakeOnly)this.holdAtStop=true;
      const requestReverse=v<=0&&manual>.02&&gas<.02&&!this.holdAtStop;
      if(requestReverse)this.reverseDelay+=dt;else this.reverseDelay=0;
      const reverse=requestReverse&&(v<0||this.reverseDelay>.43);

      this.draft=c.formula?p.wake>.08:v>0&&this.bots.some(b=>{
        const d=gapTo(p,b,t.length);
        return !b.finish&&d>6&&d<30&&Math.abs(p.x-b.x)<2.2;
      });
      // Air and road resistance act regardless of pedal state. The engine
      // loses drive while braking, but still contributes overrun torque.
      const drag=c.drag*v2*(c.formula?p.dragFactor:this.draft?(c.suv?.9:.78):1);
      const rolling=(c.roll+(off?.158:0))*normal+(off?.12*speed:0);
      const engine=c.engine*clamp(speed/7,0,1)*(.63+.37*clamp(speed/60,0,1));
      // Plan timing is independent of manual pressure. Late assistance
      // waits longer before committing and Early leaves extra approach room.
      const level=o.braking===true?2:Number(o.braking);
      const previewDistance=speed*(level===3?.38:level===1?.025:.115);
      const roadTarget=planAt(t,this.plan,p.s+previewDistance);
      const ahead=!o.bike&&level&&this.bots.length?trafficSpeed(p,this.bots,t.length):Infinity;
      this.traffic=ahead<roadTarget&&v>ahead;
      const target=Math.min(roadTarget,ahead);
      const next=planAt(t,this.plan,p.s+previewDistance+4);
      const planDecel=Math.max(0,(target*target-next*next)/8);
      const error=v-target;
      const assist=level&&v>0?clamp((Math.max(0,planDecel-drag-rolling-engine-grade)*
        clamp(1+error/1.45,0,1)+error*5.2)/c.brakeMax,0,1):0;
      // A binary brake key cannot trail off like an analogue pedal. Reduce
      // pressure as the rack winds on, restoring it when the driver unwinds.
      const corner=clamp(Math.abs(this.steer)*1.05,0,1)*clamp((v-4)/9,0,1);
      const ease=input.digitalBrake?(o.brakeEase===2?.71:o.brakeEase===1?.47:0):0;
      const balance=(gravity*(1-c.front)+aero*(1-c.aeroFront))*c.wheelbase/c.cgHeight*(.95-.59*corner);
      const usable=clamp((Math.min(mu*normal*c.brakeMu,balance)-engine)/c.brakeMax,0,1);
      const eased=Math.min(manual,usable)*(1-ease*corner);
      const pedal=ease?manual+(eased-manual)*corner:manual;
      const request=reverse?0:Math.max(pedal,assist);
      this.autoBrake=assist>.012&&assist>pedal;
      this.trailBrake=manual-pedal>.08&&!this.autoBrake;
      const quick=o.brakeFeel===1;
      const rise=quick&&manual>0&&!this.autoBrake?30:14;
      this.pressure=follow(this.pressure,request,request>this.pressure?rise:quick?36:24);
      if(this.pressure<.001&&request===0)this.pressure=0;
      this.brake=this.pressure>.015&&!reverse;
      const throttleLimit=o.braking&&v>0?clamp((target-v)*.69+.15,0,1):1;
      const applying=request>.001||this.pressure>.075;
      this.throttle=follow(this.throttle,applying?0:gas*throttleLimit,applying?35:12);
      const drive=applying?0:this.throttle;
      const available=c.formula?powerLimit(p,c,v,!!input.boost,dt):c.power;
      const driveForce=Math.min(c.driveMax,available/(c.mass*Math.max(1,speed)))*drive;

      // Give short key taps a prompt turn-in while keeping the same lock and tyre
      // limits for a sustained press. The stick retains its own response curve.
      const analog=!!input.analogSteer;
      const sensitivity=clamp((analog?o.stick:o.sensitivity)/10,0,1);
      const key=analog?Math.sign(steer)*Math.pow(Math.abs(steer),1.65-1.1*sensitivity):steer;
      const response=o.bike?8+sensitivity*(21+11*sensitivity):11+sensitivity*(28+14*sensitivity);
      const returning=key===0||key*this.inputSteer<0;
      const speedScale=1-.16*clamp((speed-30)/55,0,1);
      // Without ABS, build steering more gradually as the requested brake
      // force reaches the tyre limit. Never delay straightening the wheel.
      const lockDemand=o.abs?0:clamp(request*c.brakeMax/(mu*c.brakeMu*normal),0,1);
      const rate=analog?36:returning?response*(o.bike?1.92:1.55):
        response*speedScale/(1+lockDemand*lockDemand*(o.bike?2.7:.45));
      this.inputSteer=follow(this.inputSteer,key,rate);
      if(!steer&&Math.abs(this.inputSteer)<.0001)this.inputSteer=0;

      const steerGain=c.frontSlip-c.rearSlip;
      const maxAngle=Math.min(c.maxLock,Math.atan2(c.wheelbase*latLimit,Math.max(v2,1))+steerGain);
      const angleFor=curve=>Math.atan(c.wheelbase*curve)+steerGain*curve*v2/latLimit;
      const denom=clamp(1-q.curve*p.x,.55,1.45);
      const trackCurve=q.curve/denom;
      let correction=0;
      if(o.steering===2&&v>0){
        // Optional line follower for practice. Only this mode reads a future
        // track point or asks the steering rack to correct a lane offset.
        const look=Math.max(7.5,speed*(c.suv?.71:o.bike?.55:.52));
        const preview=t.sample(p.s+speed*(c.suv?.185:o.bike?.145:.105));
        const feed=.34*trackCurve+.66*preview.curve/denom;
        const course=this.yaw+Math.atan2(this.sideVelocity,Math.max(4,v));
        const aim=feed-2.85*course/look-2.9*p.x/(look*look);
        correction=angleFor(aim)*(1-.84*Math.abs(this.inputSteer));
      }else if(o.steering&&v>6){
        // Use body motion only. Countersteer when the rear steps out.
        const rearAngle=Math.atan2(this.sideVelocity-c.b*this.yawRate,Math.max(9,v));
        const excess=Math.max(0,Math.abs(rearAngle)-c.rearSlip*.89);
        const expected=this.inputSteer*latLimit/v;
        const rotation=this.yawRate-expected;
        const damping=clamp((v-6)/9,0,1)*clamp(1-Math.abs(this.inputSteer),0,1);
        // At high speed only a small angle is available. Keep the release
        // correction proportional to that limit to avoid a countersteering kick.
        const gain=steer?.034:Math.min(.034,maxAngle*.42);
        correction=clamp(Math.sign(rearAngle)*excess*.74-rotation*gain*damping,-maxAngle*.56,maxAngle*.56);
      }
      const wheel=clamp(this.inputSteer*maxAngle+correction,-maxAngle,maxAngle);
      // A slow rack used to filter the already smoothed driver input a second time.
      const rack=o.steering===2?(o.bike?18:28):analog?(o.bike?27:43):
        o.bike?24+48*sensitivity:36+64*sensitivity;
      this.wheelAngle=follow(this.wheelAngle,wheel,rack);
      this.steer=clamp(this.wheelAngle/maxAngle,-1,1);

      // Load shifts forward under tyre braking. Aerodynamic drag acts
      // near the centre of mass and is excluded from this pitch moment.
      const transfer=-this.tyreAccel*c.cgHeight/c.wheelbase;
      const aeroBalance=c.aeroFront-(c.formula?.035*p.wake:0);
      const frontLoad=clamp(gravity*c.front+aero*aeroBalance+transfer,.045*normal,.967*normal);
      const rearLoad=normal-frontLoad;
      this.frontLoad=frontLoad/normal;
      const bias=clamp(.32*c.bias+.68*this.frontLoad+.018,.45,.965);
      const braking=this.pressure*c.brakeMax;
      const overrun=engine*(1-drive);
      const frontDrive=c.split??(o.bike||o.drive?0:.35);
      const frontSlip=this.wheelAngle-Math.atan2(this.sideVelocity+c.a*this.yawRate,Math.max(9,v));
      const rearSlip=-Math.atan2(this.sideVelocity-c.b*this.yawRate,Math.max(9,v));
      const turnDemand=clamp(Math.max(Math.abs(this.steer),Math.abs(this.yawRate*v)/latLimit),0,1);
      const fade=clamp((speed-2)/5,0,1);
      const front=this.frontTyre,rear=this.rearTyre;
      // Keep a contact load on the lighter axle, particularly as a bike
      // leans. Brake effort is reduced as a corner uses more rear grip.
      const shiftLimit=c.wheelbase/c.cgHeight;
      const maxBrake=(gravity*(1-c.front)+aero*(1-c.aeroFront))*shiftLimit*(.95-.59*turnDemand);
      const maxDrive=(gravity*c.front+aero*c.aeroFront)*shiftLimit*(.96-.65*turnDemand);
      const service=o.abs?Math.min(braking,Math.max(0,maxBrake-overrun)):braking;
      // On a loaded rear axle reduce torque as the rear slip angle rises,
      // even if the driver has already started unwinding the steering.
      const traction=o.bike?1:clamp(1-10*Math.abs(c.split===1?frontSlip:rearSlip),.08,1);
      const power=o.tc?Math.min(driveForce*traction,maxDrive):driveForce;
      const fx=power*frontDrive-service*bias;
      const rx=power*(1-frontDrive)-service*(1-bias)-overrun;
      // Static axle shares set small-slip stiffness. Load transfer changes
      // available grip without abruptly multiplying the steering gain.
      const frontShare=frontLoad/normal,rearShare=rearLoad/normal;
      axle(front,c,frontLoad,mu,frontSlip,c.frontSlip*frontShare/c.front,Math.max(0,-fx),Math.max(0,fx),
        .61*turnDemand*c.front/frontShare,o.abs,o.tc,fade);
      axle(rear,c,rearLoad,mu,rearSlip,c.rearSlip*rearShare/(1-c.front),Math.max(0,-rx),Math.max(0,rx),
        .80*turnDemand*(1-c.front)/rearShare,o.abs,o.tc,fade);
      // When the rear is saturated, cap front demand to the yaw moment
      // the rear can balance. This leaves a controllable understeer margin.
      const balanced=rear.availableY*c.front/(1-c.front)*.97;
      if(o.abs||service<.05)front.y=clamp(front.y,-balanced,balanced);
      this.lockup=Math.max(front.lock,rear.lock);
      if(c.formula){
        const regen=Math.max(0,-rear.x)*(1-rear.lock);
        meter(p,c,dt,v,drive,Math.max(0,front.x)+Math.max(0,rear.x),regen);
        // A sliding wheel takes time to spin back up once pressure falls.
        // Keep some loss of grip during recovery instead of instantly snapping.
        p.wheelSlip=follow(p.wheelSlip,this.lockup,this.lockup>p.wheelSlip?12:4.8);
      }
      this.slip=Math.max(front.spin,rear.spin);
      this.absActive=o.abs&&speed>1&&(front.abs||rear.abs||service+.05<braking);
      this.tcActive=o.tc&&(front.tc||rear.tc||power+.05<driveForce);

      // Two-axle bicycle equations in the body frame. A kinematic solution
      // near walking speed avoids dividing by tiny velocities or pivoting
      // in place. The rear contact patch sets the low-speed turn radius.
      const cs=Math.cos(this.wheelAngle),sn=Math.sin(this.wheelAngle);
      const tyreX=rear.x+front.x*cs-front.y*sn;
      const frontY=front.y*cs+front.x*sn;
      const tyreY=frontY+rear.y;
      const dynamic=clamp((v-6)/7,0,1);
      const lowRate=v*Math.tan(this.wheelAngle)/c.wheelbase;
      let highRate=this.yawRate+dt*(c.a*frontY-c.b*rear.y)/c.inertia;
      // Damp residual yaw as grip assist unwinds, especially on a short-wheelbase bike.
      if(o.steering===1&&!steer){
        const damping=clamp((v-15)/55,0,1)*(o.bike?22:6);
        highRate*=Math.exp(-damping*dt);
      }
      // With both axles sliding, dissipate residual rotation from turn-in.
      const slide=Math.min(front.lock,rear.lock);
      if(slide>0)highRate*=Math.exp(-6*slide*dt);
      this.yawRate=clamp(lowRate+(highRate-lowRate)*dynamic,-1.95,1.95);
      const side=this.sideVelocity+dt*(tyreY-v*this.yawRate);
      const lowSide=c.b*lowRate;
      this.sideVelocity=clamp(lowSide+(side-lowSide)*dynamic,-speed*.38,speed*.38);
      const longitudinal=tyreX+this.yawRate*this.sideVelocity;
      let accel=longitudinal-drag-rolling-grade;
      if(v<0){
        accel=drag+rolling+engine-grade+(gas>0?gas*14:0);
        if(input.brakeOnly)accel+=service;
        else if(reverse)accel-=manual*5.4;
      }else if(reverse)accel=-5.4*manual;
      if(v<=0&&(reverse||v<0))p.v=clamp(v+accel*dt,-12,0);
      else p.v=Math.max(0,v+accel*dt);
      if(v===0&&!reverse&&(gas===0||applying))p.v=0;
      if(p.v===0){this.yawRate=0;this.sideVelocity=0}

      this.longG=(p.v-v)/(dt*gravity);
      this.latG=(dynamic*tyreY+(1-dynamic)*lowRate*v)/gravity;
      this.tyreAccel=follow(this.tyreAccel,p.v>0?tyreX:0,16);
      this.pitch=follow(this.pitch,clamp(-this.tyreAccel/(c.suv?15:o.bike?13:32),-.55,1),8);
      this.lean=follow(this.lean,c.suv?clamp(-this.latG*c.rollAngle,-.09,.09):clamp(Math.atan(this.latG),-1.16,1.16),o.bike?8:14);
      const longitudinalSpeed=p.v*Math.cos(this.yaw)-this.sideVelocity*Math.sin(this.yaw);
      const advance=longitudinalSpeed*dt/denom;
      this.yaw=clamp(this.yaw+this.yawRate*dt-q.curve*advance,-1.18,1.18);
      p.lateralSpeed=Math.sin(this.yaw)*p.v+Math.cos(this.yaw)*this.sideVelocity;
      p.x+=(p.lateralSpeed+p.push)*dt;
      p.s=Math.max((this.lap-1)*t.length-65,p.s+advance);
      if(Math.abs(p.x)>9&&this.valid){this.valid=false;this.say('Track limits - Lap invalid')}
      if(Math.abs(p.x)>12){
        p.x=Math.sign(p.x)*11.98;p.v*=clamp(.88-Math.abs(this.yaw)*.42,.43,.86);
        this.hit(Math.abs(p.lateralSpeed+p.push),-Math.sign(p.x));
        this.yaw*=-.35;this.yawRate=0;this.sideVelocity=0;p.push=0;
      }
      p.heading=this.yaw;
    }
    step(dt,input={}){
      if(this.finished)return;
      if(this.count>0){this.count=Math.max(0,this.count-dt);return}
      this.prevYaw=this.yaw;this.prevLean=this.lean;this.prevWheel=this.wheelAngle;
      this.time+=dt;
      const {track:t,player:p,o}=this,L=t.length,q=t.sample(p.s);
      this.contact*=Math.exp(-dt*8);
      for(const a of this.field){
        a.prevX=a.x;a.prevS=a.s;
        a.push=clamp(a.push*Math.exp(-dt*5.2),-16,16);
      }
      this.drive(dt,input,q);
      const follow=(from,to,hz)=>from+(to-from)*Math.min(1,hz*dt);
      for(const b of this.bots){
        if(b.finish)continue;
        const node=t.at(Math.floor(b.s/t.step)),v2=b.v*b.v;
        const rival=this.rivalSpec;
        const pace=[.78,.885,.98,1.045][o.difficulty]*(.966+.008*(b.seed%7));
        let goal=Math.min(rival.pace??(o.bike?96:91),planAt(t,this.rivalPlan,b.s+b.v*.12))*pace;
        let x;
        if(o.bike){
          x=Math.sin(b.s/106+b.seed*2.9)*3.3;
          for(const c of this.field){
            if(c===b||c.finish)continue;
            const gap=gapTo(b,c,L);
            if(gap>0&&gap<23&&Math.abs(c.x-b.x)<2.4){
              x=c.x>0?-3.6:3.6;
              if(gap<8)goal=Math.min(goal,Math.max(0,c.v-2));
            }
          }
        }else{
          goal=raceLane(b,this.field,t,node.curve,goal);
          x=b.aim;
        }
        const side=clamp((x-b.x)*2,-4.1,4.1)*Math.min(1,b.v/11);
        b.lateralSpeed=follow(b.lateralSpeed,side,7);
        b.heading=Math.atan2(b.lateralSpeed,Math.max(11,b.v));
        b.x+=(b.lateralSpeed+b.push)*dt;
        // Rivals anticipate the same corners and obey a class-specific
        // braking limit, but keep their independent lane controller.
        if(rival.formula)air(b,this.field,t,dt,node.curve,goal>b.v-.5&&!b.brake);
        const load=gravity+rival.down*v2*(rival.formula?b.loadFactor:1);
        const drag=rival.drag*v2*(rival.formula?b.dragFactor:1)+rival.roll*load+gravity*node.grade;
        const cornerUse=clamp(v2*Math.abs(node.curve)/(rival.muY*load),0,.95);
        const brakeLimit=Math.min(rival.brakeMax,rival.brakeMu*load*Math.sqrt(1-cornerUse*cornerUse));
        const power=rival.formula?powerLimit(b,rival,b.v,b.wake>.15&&b.energy>5e5,dt):rival.power;
        const driveLimit=Math.min(rival.driveMax,power/(rival.mass*Math.max(1,b.v)));
        const demand=(goal-b.v)*3.6+drag;
        b.brake=demand<-.65;
        const force=clamp(demand,-brakeLimit,driveLimit*(o.bike?pace:Math.min(1,pace)));
        if(rival.formula)meter(b,rival,dt,b.v,1,Math.max(force,0),Math.max(0,-force)*.39);
        b.v=Math.max(0,b.v+dt*(force-drag));
        b.s+=b.v*dt;
      }
      if(this.bots.length)this.resolveContacts();
      for(const b of this.bots)if(!b.finish&&b.s>=L*this.total)b.finish=this.time;
      let s=p.s-(this.lap-1)*L;
      if(this.elapsed-this.trace.at(-1)[0]>=.095||s>=L)this.trace.push([this.elapsed,s,p.x,p.v,this.lean,this.yaw]);
      if(s>=L*(this.sectors.length+1)/3)this.sectors.push(this.elapsed-this.sectors.reduce((a,b)=>a+b,0));
      if(s>=L){
        let lap={time:this.elapsed,sectors:this.sectors,valid:this.valid,trace:this.trace};
        this.laps.push(lap);
        if(this.valid&&(!this.best||lap.time<this.best.time)){this.best=lap;this.say('Personal best · '+clock(lap.time))}
        if(this.lap===this.total){this.finished=true;return}
        this.lap++;this.start=this.time;this.newLap();
      }
    }
  }
  return {Race,tracks,teams,defaults,garage,vehicleId,vehicleOptions,suv,capacity,clamp,mod,pose,gear,rpm,clock,gapTo,planAt,
    brakingPlan:(track,options=defaults)=>speedPlan(track,setup({...defaults,...options}))};
})();
if(typeof module!=='undefined')module.exports=GP;



