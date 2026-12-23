'use strict';
const View=(()=>{
  const cv=document.querySelector('#world'), c=cv.getContext('2d');
  const world=document.querySelector('#circuit');
  let gpu=null,attempted=false,panorama,foliage,skyId;
  function prepare(race){
    if(!attempted){
      attempted=true;
      try{gpu=CircuitGL.create(world)}catch(error){console.warn('Using Canvas fallback',error)}
    }
    if(gpu){
      try{gpu.prepare(race.track,GP.vehicleId(race.o),race.plan)}catch(error){
        console.warn('Using Canvas fallback',error);gpu=null;
      }
    }
    if(!gpu&&typeof ImageData!=='undefined'&&skyId!==race.track.id){
      skyId=race.track.id;panorama=Scenery.horizon(skyId);foliage=Scenery.atlas();
    }
  }
  world.addEventListener?.('webglcontextlost',e=>{e.preventDefault();gpu=null});
  world.addEventListener?.('webglcontextrestored',()=>{attempted=false});
  let W,H,X,Y,F,quality=1,mapLayer,mapKey;
  function resize(){
    let ratio=Math.min(1.4,devicePixelRatio,1920/innerWidth,1080/innerHeight)*quality;
    W=cv.width=Math.round(innerWidth*ratio);H=cv.height=Math.round(innerHeight*ratio);
    world.width=W;world.height=H;world.renderScale=quality;
    X=W/2;Y=.39*H;F=Math.min(W*.86,H*1.22);
  }
  resize();addEventListener('resize',resize);
  function rect(col,x,y,w,h){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function poly(col,...ps){
    c.fillStyle=col;c.beginPath();for(const p of ps)c.lineTo(p[0],p[1]);c.closePath();c.fill();
  }
  function circle(col,x,y,r){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
  function gradient(y,h,...colors){
    let g=c.createLinearGradient(0,y,0,y+h);colors.forEach((a,i)=>g.addColorStop(i/(colors.length-1),a));return g;
  }
  function bg(id,angle){
    if(panorama){
      const width=2*Math.PI*F,height=Math.max(Y+1,.64*F);
      let x=X-GP.mod(angle+Math.PI,2*Math.PI)*F;
      if(x>0)x-=width;
      for(;x<W;x+=width)c.drawImage(panorama,x,Y-height,width+1,height+1);
      rect(Scenery.palettes[id][2],0,Y,W,H);
      return;
    }
    const dusk=id===4,plain=id===0;
    rect(gradient(0,Y,...(dusk?['#373060','#db707b','#ffdb89']:['#3887ce','#a3daf4','#fff1cf'])),0,0,W,Y+2);
    let sun=X+Math.sin(angle+.7)*W*.45;
    circle('#fff8ce',sun,Y*.62,H*.05);
    for(let j=0;j<3;j++){
      let h=dusk?['#9e5571','#73425e','#60364f'][j]:['#aebcc3','#8a9fab','#60848b'][j];
      c.fillStyle=h;c.beginPath();c.moveTo(0,Y);
      for(let x=0;x<W+24;x+=18){
        let k=x/F+angle+j*57;
        let peak=(.06+.035*Math.sin(13*k)+.012*Math.cos(97*k)+.014*Math.cos(31*k))*(id===5?1.7:plain?.45:1);
        c.lineTo(x,Y-(peak*(1-.25*j))*H);
      }
      c.lineTo(W,Y);c.fill();
    }
    rect(dusk?'#ca9a6a':plain?'#9baf60':'#619653',0,Y,W,H);
    if(plain||id===2||dusk)for(let j=-1;j<65;j++){
      let x=GP.mod(j*W/64-angle*F,W),h=(.018+.034*(1+Math.sin(j*72)))*H;
      rect(dusk?'#7e5361':'#74858b',x,Y-h,W/69,h);
      rect('#ffffff4a',x,Y-h,W/240,h);
    }
  }
  let dashCache;
  function dashboard(bike,paint){
    // Draw the bezel, body panels and switchgear once. The live LCD and
    // shift lights share the same transform as the wheel and bar assembly.
    if(dashCache?.bike===bike&&dashCache.paint===paint)return dashCache.image;
    const img=document.createElement('canvas');img.width=1440;img.height=640;
    const g=img.getContext('2d');g.scale(2,2);g.translate(360,130);
    function round(x,y,w,h,r,col,stroke){
      g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=col;g.fill();
      if(stroke){g.strokeStyle=stroke;g.lineWidth=1.3;g.stroke()}
    }
    function dot(x,y,r,col){
      g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
    }
    function ramp(y,h,cols){
      const f=g.createLinearGradient(0,y,0,y+h);
      cols.forEach((v,i)=>f.addColorStop(i/(cols.length-1),v));return f;
    }
    function shape(fill,points){
      g.beginPath();for(const p of points)g.lineTo(...p);
      g.closePath();g.fillStyle=fill;g.fill();
    }
    const metal=ramp(-55,89,['#454a51','#1e2328','#9199a0','#101216','#484e57']);
    const padded=ramp(-70,155,['#535863','#202229','#0c0d10','#303239','#070810']);
    const panel=ramp(-91,154,['#646c71','#292f36','#090c11','#22262c']);
    if(bike){
      for(const side of [-1,1]){
        g.save();g.scale(side,1);
        shape('#080b0e',[[48,49],[151,-8],[241,-53],[260,-39],[170,25],[94,71]]);
        shape(metal,[[61,51],[164,3],[227,-32],[236,-20],[147,42],[72,76]]);
        round(185,-37,167,40,17,padded,'#15171d');
        round(225,-51,44,68,9,panel,'#111');
        round(238,-42,17,17,4,side>0?'#ce3219':'#407994','#111');
        shape(paint,[[66,81],[357,0],[357,164],[66,175]]);
        shape('#161c25',[[75,89],[357,19],[357,171],[66,178]]);
        for(const [radius,col] of [[41,'#080c10'],[34,'#858c94'],[31,'#121821'],[26,'#ac7132'],[20,'#24272a'],[11,'#a4afbf'],[7,'#161c21']])dot(153,41,radius,col);
        g.restore();
      }
      round(-112,-91,224,166,26,panel,'#11141a');
    }else{
      round(-162,-83,324,175,32,panel,'#030609');
      round(-160,-79,320,168,31,'#101318','#525961');
      for(let side of [-1,1]){
        g.save();g.scale(side,1);
        round(150,-83,61,193,24,padded,'#090a0c');
        round(151,-70,56,44,16,paint,'#17181b');
        round(98,-69,59,135,18,panel,'#16191d');
        for(let j=0;j<4;j++){
          const x=116+j%2*24,y=-46+Math.floor(j/2)*25;
          dot(x,y,11.5,'#07080c');dot(x,y,8.3,['#2faf95','#cd3425','#3872be','#f8bc38'][j]);dot(x-1,y-2,4,'#fff3');
        }
        dot(128,25,23,'#060911');dot(128,25,18,side<0?'#8f3014':'#24529b');
        dot(128,25,13,'#111826');round(127,10,3,12,1,'#f9f6ed');
        // Glove cuffs, thumb padding and stitched leather.
        shape(padded,[[151,10],[174,-21],[202,-33],[225,-22],[243,19],[237,62],[316,139],[211,155],[170,87]]);
        round(157,-16,42,68,18,padded,'#55565b');
        shape(paint,[[195,7],[219,-4],[233,29],[228,58],[204,61]]);
        shape('#e3e6ea',[[180,60],[232,46],[233,52],[182,67]]);
        g.restore();
      }
    }
    round(-99,-74,198,133,13,'#050609','#4e5459');
    round(-91,-52,182,100,5,'#101b23','#303941');
    round(-87,13,174,1,0,'#435159');
    g.textAlign='center';g.font='bold 9px Arial';g.fillStyle='#91acb8';g.fillText('KM/H',-59,28);g.fillText('GEAR',0,28);g.fillText('RPM',57,28);
    dashCache={bike,paint,image:img};
    return img;
  }
  function suvCockpit(r,model){
    const p=r.player,speed=Math.round(3.6*Math.abs(p.v)),rev=GP.rpm(p.v,r.o);
    const k=Math.min(H/600,W/860),flat=model.badge==='THAR';
    c.save();c.translate(X,H);c.scale(k,k);
    const edge=W/(2*k),base=-H/k;
    // Windshield pillars, bonnet, and a stitched dash with a small trim strip.
    for(const s of [-1,1]){
      c.save();c.scale(s,1);
      const top=edge*(flat?.89:.697);
      poly('#1d2530',[top,base],[top+61,base],[edge+12,-117],[edge-16,-117]);
      poly('#070d12',[top+18,base],[top+44,base],[edge,-140],[edge-9,-140]);
      c.restore();
    }
    poly(p.color,[-edge,-132],[-edge*.66,-172],[0,-176],[edge*.66,-172],[edge,-132]);
    poly(gradient(-175,49,'#ffffff54','#12162555'),[-edge,-132],[-edge*.66,-172],[0,-176],[edge*.66,-172],[edge,-132]);
    rect(gradient(-150,150,'#37404a','#151a21','#090e14'),-edge,-146,edge*2,146);
    rect('#65727e',-edge,-99,edge*2,2);
    rect(p.color,-edge,-96,edge*2,3);
    for(const s of [-1,1]){
      const x=s*276;
      rect('#090e14',x-55,-84,110,37);
      for(let i=0;i<5;i++)rect('#444d59',x-51,-80+i*7,102,2);
    }
    poly('#11151a',[-219,0],[-185,-133],[-147,-153],[147,-153],[185,-133],[219,0]);
    rect('#080e16',-138,-128,276,119);
    c.textAlign='center';
    function dial(x,value,max,label){
      c.save();c.translate(x,-69);circle('#5d6975',0,0,45);circle('#111820',0,0,43);
      for(let j=0;j<=32;j++){
        const a=2.37+j*.146,h=j%4?3:8;
        c.fillStyle=j>27?'#ff5326':'#ccdbe3';
        c.save();c.rotate(a);c.fillRect(39-h,-1,h,2);c.restore();
      }
      c.save();c.rotate(2.37+4.67*Math.min(1,value/max));rect('#ff562c',-4,-1.4,39,2.8);c.restore();
      circle('#91a3b4',0,0,3);
      c.fillStyle='#f6faff';c.font='bold 11px Consolas,monospace';c.fillText(label,0,23);c.restore();
    }
    dial(-88,speed,220,'KM/H');dial(88,rev,model.redline,rev+' RPM');
    c.fillStyle='#eff7ff';c.font='bold 35px Consolas,monospace';c.fillText(speed,0,-78);
    c.font='bold 12px Arial';c.fillStyle='#acbecf';c.fillText('KM/H',0,-63);
    c.font='bold 26px Consolas,monospace';c.fillStyle='#77efcf';c.fillText(GP.gear(p.v,r.o),0,-35);
    rect('#f05038',-36,-24,34*(r.pressure||0),3);rect('#5efac1',2,-24,34*(r.throttle||0),3);
    c.translate(0,40);c.rotate((r.steer||0)*.8);
    c.beginPath();c.arc(0,0,192,0,Math.PI*2);c.strokeStyle='#080c10';c.lineWidth=32;c.stroke();
    c.strokeStyle='#293038';c.lineWidth=23;c.stroke();
    rect(p.color,-6,-205,12,25);
    c.restore();
  }
  function cockpit(r){
    const model=GP.suv(r.o);
    if(model)return suvCockpit(r,model);
    const bike=r.o.bike,p=r.player,k=Math.min(H/534,W/790),v=p.v;
    const gear=GP.gear(v,r.o);
    const rev=GP.rpm(v);
    c.save();c.translate(X,H-k*53);c.scale(k,k);
    if(bike){
      c.rotate((r.lean||0)*.19);
      for(const s of [-1,1]){
        c.save();c.scale(s,1);
        poly('#171c23',[300,16],[352,1],[545,-42],[850,95],[850,300],[300,300]);
        poly(p.color,[310,14],[352,1],[545,-42],[541,-24],[310,34]);
        poly('#334454',[358,33],[512,1],[473,26],[360,66]);
        c.restore();
      }
      c.beginPath();c.moveTo(-344,132);c.bezierCurveTo(-295,-224,295,-224,344,132);
      c.fillStyle=gradient(-160,192,'#69abcc1c','#293a5b4c','#0b1429e8');c.fill();
      c.lineWidth=4;c.strokeStyle='#152336be';c.stroke();
      c.lineWidth=1;c.strokeStyle='#bcdaf3cf';c.stroke();
    }else{
      c.beginPath();c.moveTo(-424,128);c.lineTo(-285,-22);c.lineTo(285,-22);c.lineTo(424,128);
      c.fillStyle='#121621';c.fill();c.strokeStyle=p.color;c.lineWidth=7;c.stroke();
      c.rotate((r.steer||0)*.17);
    }
    c.drawImage(dashboard(bike,p.color),-360,-130,720,320);
    for(let i=0;i<15;i++){
      const yes=(rev-3100)/810>i;
      circle(yes?(i<6?'#68ffb3':i<11?'#ff5b41':'#6abaff'):'#28303a',(i-7)*11.63,-63,3.56);
    }
    c.textAlign='center';c.fillStyle='#eefbff';c.font='bold 26px Consolas,monospace';
    c.fillText(Math.round(Math.abs(v)*3.6),-59,1);
    c.font='bold 17px Consolas,monospace';c.fillText(rev,57,0);
    c.fillStyle='#75fac1';c.font='bold 54px Consolas,monospace';c.fillText(gear,0,6);
    rect('#e84734',-86,36,84*(r.pressure||0),4);rect('#59eb93',2,36,84*(r.throttle||0),4);
    c.restore();
  }
  function draw(r,back=false){
    if(!attempted||(!gpu&&skyId!==r.track.id&&typeof ImageData!=='undefined'))prepare(r);
    if(gpu){
      c.clearRect(0,0,W,H);gpu.draw(r,back);
      if(!back&&r.o.camera===2)cockpit(r);
      return;
    }
    const p=r.player,t=r.track,o=r.o,cam=back?2:o.camera;
    const suv=GP.suv(o),type=GP.vehicleId(o);
    const vehicle=(x,y,w,color,brake,ghost,lean,player=false)=>Vehicles.draw(c,type,x,y,w,color,brake,ghost,lean,cam===1,player);
    const height=(suv?[2.94,5.3,suv.height-.31]:[2.25,4.7,1.15])[cam],follow=(suv?[8.75,12,0]:[6.4,11,0])[cam],sign=back?-1:1;
    Y=H*((suv?[.31,.29,.45]:[.36,.32,.45])[cam]-(r.pitch||0)*(cam===2?.027:.012));
    const origin=t.sample(p.s),head=t.sample(p.s+1.35);
    const yaw=Math.atan2(head.dz,head.dx)+r.yaw*.68+(back?Math.PI:0);
    const dx=Math.cos(yaw),dz=Math.sin(yaw);
    const ox=origin.x-origin.dz*p.x-dx*follow,oz=origin.z+origin.dx*p.x-dz*follow;
    bg(t.id,yaw);
    function project(q,x,h=0){
      const a=q.x-q.dz*x-ox,b=q.z+q.dx*x-oz,z=a*dx+b*dz;
      let f=F/Math.max(.4,z);
      return [X+(dx*b-dz*a)*f,Y+(height-h)*f,f,z];
    }
    let base=Math.floor((p.s-follow)/t.step),road=[];
    for(let j=-1;j<=132;j++){
      let i=base+j*sign;
      if(j>24&&GP.mod(i,t.N)%(j>60?6:3)!==0)continue;
      let q=t.at(i),a=project(q,0);
      if(j>1&&(a[3]<.1||q.dx*dx*sign+q.dz*dz*sign<-.12))break;
      road.push({j,i:GP.mod(i,t.N),q,a});
    }
    let cars=r.bots.filter(b=>!b.finish||r.finished);
    const ghost=o.ghost&&GP.pose(r.best?.trace,r.elapsed);
    if(ghost&&(Math.abs(GP.gapTo(p,{s:ghost[1]},t.length))>3.8||Math.abs(ghost[2]-p.x)>2.5))cars=[...cars,{s:ghost[1],x:ghost[2],v:ghost[3],color:'#74fcff',ghost:true}];
    let nearby=cars.map(b=>({b,gap:(GP.mod(b.s-p.s+t.length/2,t.length)-t.length/2)*sign})).filter(s=>s.gap>-follow+2&&s.gap<440).sort((a,b)=>a.gap-b.gap);
    for(let j=road.length-2;j>=0;j--){
      const {q,i,a,j:distance}=road[j],next=road[j+1],b=next.a;
      if(b[3]<.2||b[1]>H+F)continue;
      const strip=(l,u,col,h=0,k=h)=>poly(col,project(q,l,h),project(q,u,k),project(next.q,u,k),project(next.q,l,h));
      const stripe=i%6<3,stand=i<67||i>t.N-52;
      if(stripe&&distance<24)rect('#11182b0c',0,b[1],W,a[1]-b[1]+.3);
      strip(-13,13,'#828b86');strip(-10,10,t.id===4?'#378d9e':'#279c87');
      strip(-8.4,8.4,stripe?'#fff3df':'#ed4837');strip(-7.5,7.5,'#faf6e8');
      strip(-7.27,7.27,distance>45?'#606470':stripe?'#484c56':'#4a4e58');
      for(let s of [-1,1]){
        if(distance<25)strip(s*2.4,s*4.5,'#1115271c');
        if(i%5===0&&stand)strip(4.7*s,4.84*s,'#eeeeed99');
      }
      if(i===0)for(let k=-12;k<12;k++)strip(k*.6,(k+1)*.6,k%2?'#ece8e3':'#20212b');
      if(o.line&&(distance>22||i%3!==0)&&!back){
        const middle=GP.clamp(q.curve*170,-3,3);
        strip(middle-.34,middle+.34,r.plan[i]<p.v-3?'#ff4323dd':r.plan[i]<p.v+4?'#ffcb38cc':'#68ffb0b0');
      }
      for(let s of [-1,1]){
        let side=s*13.2,pt=project(q,side);
        if(pt[3]<.5||pt[0]<-pt[2]*7||pt[0]>W+pt[2]*7)continue;
                let [x,y,f]=pt;
        if(distance<26&&i%6===0&&!stand){
          strip(8*s,13*s,'#131f3229');
        }
        if(stand){
          strip(side,side,s<0?'#263242':'#919aa6',0,6.6);
          strip(side,side,s<0?['#ef5441','#e6d8c3','#355885'][i%3]:'#26394b',1.9,4.4);
          strip(side,side,'#e5e8ed',6.3,6.7);
          strip(side,side,'#3f4659',5.5,6.15);
          if(i%4===0&&distance<42)rect('#cdd4d3',x,y-6.3*f,.22*f,6.3*f);
          if(s<0&&distance<24)for(let k=0;k<7;k++)rect(k%2?'#222947':'#f6cc86',x+(k%3)*.24*f,y-(2+k*.32)*f,.32*f,.28*f);
        }else if(i%6===0&&foliage){
          const type=t.id===4?3:t.id===5?2:(i%12?1:0);
          const [tx,ty,tf]=project(q,s*(18+Math.sin(8*i+s)));
          const size=(10.5+Math.sin(i*2.76+s)*3.4)*tf;
          c.drawImage(foliage,type*256+2,1,252,254,tx-size*.5,ty-size,size,size);
        }else if(i%6===0){
          let h=5+Math.sin(i)*2;
          rect('#46352a',x,y-h*f,.45*f,h*f);
          if(t.id===5)poly('#184c42',[x-2*f,y-f],[x,y-10*f],[x+2*f,y-f]);
          else {circle(i%2?'#315e3b':'#466f39',x,y-h*f,2.7*f);circle('#629149',x+f,y-(h+1)*f,1.65*f)}
        }
        strip(side,side,i%14<7?'#1c2942':'#f45133',0,1.15);
        strip(side,side,'#ecdfd7',1.15,1.26);
      }
      if([27,Math.round(t.N*.35),Math.round(t.N*.71)].some(g=>i<=g&&next.i>g)){
        const A=project(q,-13,5.5),B=project(q,13,5.5);
        if(a[3]>2){
          for(const s of [-12,12])strip(s,s+.38,'#252c3a',0,5.6);
          poly('#111725',A,B,project(q,13,7.7),project(q,-13,7.7));
          poly('#ff512c',A,B,project(q,13,5.7),project(q,-13,5.7));
          c.fillStyle='#fff';c.font='italic 900 '+Math.max(2,a[2]*1.28)+'px Arial';c.textAlign='center';
          c.fillText('RACING  /  GP',a[0],a[1]-6.15*a[2]);
        }
      }
      while(nearby.length&&nearby.at(-1).gap>=distance*t.step-follow){
        let {b,gap}=nearby.pop(),[x,y,f,z]=project(t.sample(b.s),b.x);
        if(z>1.9&&gap<road.at(-1).j*t.step&&!(!b.ghost&&gap<-2&&cam===0))vehicle(x,y,2.09*f,b.color,b.brake,b.ghost,o.bike?t.sample(b.s).curve*b.v*b.v/24:0);
      }
    }
    if(cam!==2&&suv)vehicle(X,Y+F*height/(follow-suv.length/2),Math.min(F*(cam===0?.30:.214),W*.51),p.color,r.brake,false,-r.lean,true);
    else if(cam!==2)vehicle(X,Y+F*height/(follow-(o.bike?.58:1.51)),Math.min(F*(cam===0?(o.bike?.34:.39):.217),W*.56),p.color,r.autoBrake||r.brake,false,o.bike?(r.lean??head.curve*p.v*p.v/26):r.steer,true);
    else if(!back)cockpit(r);
  }
  function map(t,r,large=false){
    let w=Math.min(W*.21,H*.34),h=w*.64,x=22,y=H-h-22;
    if(large){w=Math.min(W*.8,H);h=w*.67;x=X-w/2;y=(H-h)/2}
    const {minX,minZ,dx,dz}=bounds(t),k=Math.min((w-34)/dx,(h-30)/dz);
    const xy=q=>[x+w*.5+(q.x-minX-dx/2)*k,y+h*.5+(q.z-minZ-dz/2)*k];
    const key=[t.id,large,W,H].join();
    if(mapKey!==key){
      mapLayer=document.createElement("canvas");mapLayer.width=Math.ceil(w);mapLayer.height=Math.ceil(h);mapKey=key;
      const c=mapLayer.getContext("2d");c.translate(-x,-y);
      c.beginPath();c.roundRect(x,y,w,h,12);c.fillStyle='#0a1023aa';c.fill();
    c.beginPath();for(let i=0;i<t.N;i+=3)c.lineTo(...xy(t.at(i)));c.closePath();c.strokeStyle='#f5f3edcc';c.lineWidth=large?5:2.5;c.stroke();
    }
    c.drawImage(mapLayer,x,y);
    for(let b of [...r.bots,r.player]){
      let pt=xy(t.sample(b.s));circle('#101323',...pt,b===r.player?7:4);circle(b===r.player?'#ff542d':b.color,...pt,b===r.player?5:3);
    }
  }
  function bounds(t){
    if(!t.bounds){
      let xs=t.points.map(q=>q.x),zs=t.points.map(q=>q.z),minX=Math.min(...xs),minZ=Math.min(...zs);
      t.bounds={minX,minZ,dx:Math.max(...xs)-minX,dz:Math.max(...zs)-minZ};
    }return t.bounds;
  }
  function setQuality(q){if(quality!==q){quality=q;resize()}}
  return {draw,map,bounds,resize,setQuality,prepare,cockpit,get resolution(){return W+" x "+H},get renderer(){return gpu?"WebGL 2":"Canvas 2D"}};
})();


