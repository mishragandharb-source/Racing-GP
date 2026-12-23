'use strict';
// WebGL 2 renderer. Static geometry is organised into spans of about 90 metres.
// Both cameras and the physics simulation sample the same centreline.
const CircuitGL=(()=>{
  // The light camera is snapped in light space so texels stay still as the
  // chase camera moves. A separate depth pass also captures alpha-cutout leaves.
  const vs=`#version 300 es
  precision highp float;
  precision highp int;
  layout(location=0) in vec3 point;
  layout(location=1) in vec3 data;
  layout(location=2) in vec3 rgb;
  layout(location=3) in float type;
  uniform vec3 eye,forward,right,origin,paint,sun;
  uniform vec4 lens,pose,params,lightBox,motion,runningGear;
  uniform int object;
  out vec3 uv,colour,world,local,shadowUV;
  flat out int kind;
  out float depth;
  void main(){
    vec3 p=point;
    kind=int(type+.5);colour=rgb;uv=data;local=p;
    if(object==1||object==2){
      vec3 along=normalize(vec3(pose.x,motion.x,pose.y)),across=vec3(-pose.y,0.,pose.x);
      mat3 r=mat3(across,cross(across,along),along);
      if(object==1){
        mat3 m=r*mat3(pose.z,-pose.w,0.,pose.w,pose.z,0.,0.,0.,1.);
        vec3 normal=data;
        bool suv=motion.w>1.5;
        if(kind>=16){
          kind-=16;
          bool front=point.z>0.,bike=motion.w>.5;
          float radius=bike?(front?.301:.322):(front?.356:.367);
          vec3 pivot=vec3(bike?0.:sign(p.x)*(front?.84:.805),radius,bike?(front?.78:-.63):(front?1.62:-1.63));
          if(suv){
            m=r;
            radius=runningGear.y;
            pivot=vec3(sign(p.x)*runningGear.x,radius,sign(p.z)*runningGear.z);
          }
          float phase=motion.y/radius;
          mat2 rolling=mat2(cos(phase),sin(phase),-sin(phase),cos(phase));
          p-=pivot;
          p.yz=rolling*p.yz;normal.yz=rolling*normal.yz;
          if(front){
            mat2 steer=mat2(cos(motion.z),-sin(motion.z),sin(motion.z),cos(motion.z));
            p.xz=steer*p.xz;normal.xz=steer*normal.xz;
          }
          p+=pivot;
        }else if(suv){
          // The tyres remain on the ground while the sprung body rolls.
          p.y-=.58;
        }
        p=origin+m*p;
        if(suv&&type<16.)p+=r[1]*.58;
        uv=m*normal;
        if(kind==1)colour=paint;
      }else{
        vec2 h=p.xz*(params.x>.5?vec2(.54,1.36):vec2(1.40,2.71));
        if(motion.w>1.5)h=p.xz*vec2(1.17,runningGear.w*.545);
        p=origin+r*vec3(h.x,.024,h.y);
      }
    }else if(kind==6){
      p+=right*data.x;
    }
    world=p;
    vec3 v=p-eye;
    depth=dot(v,forward);
    vec3 U=normalize(vec3(sun.z,0.,-sun.x)),V=cross(sun,U);
    vec3 q=vec3(dot(p,U),dot(p,V),-dot(p,sun));
    q=(q-lightBox.xyz)*vec3(1./92.,1./92.,.0042);
    shadowUV=q+.5;
    #ifdef LIGHT_PASS
      gl_Position=vec4(q*2.,1.);
    #else
      gl_Position=vec4(dot(v,right)*lens.x,v.y*lens.y+depth*lens.z,depth*1.0003-.32,depth);
    #endif
  }`;
  const depthFS=`#version 300 es
  precision highp float;
  precision highp int;
  in vec3 uv;
  flat in int kind;
  uniform int object;
  uniform sampler2D tex;
  void main(){
    if(object==0&&kind==11)discard;
    if(object==0&&kind==6&&texture(tex,uv.yz).a<.4)discard;
  }`;
  const fs=`#version 300 es
  precision highp float;
  precision highp int;
  precision highp sampler2DShadow;
  uniform sampler2D tex,grain,sky,signs;
  uniform sampler2DShadow shade;
  uniform vec3 eye,haze,sun,paint;
  uniform vec4 params,lightBox,motion;
  uniform int object;
  in vec3 uv,colour,world,local,shadowUV;
  flat in int kind;
  in float depth;
  out vec4 pixel;
  float shadeAt(float bias){
    float edge=max(abs(shadowUV.x-.5),abs(shadowUV.y-.5));
    if(lightBox.w==0.||edge>.5||shadowUV.z<0.||shadowUV.z>1.)return 0.;
    vec3 q=shadowUV-vec3(0.,0.,bias);
    vec3 off=vec3(.61,.26,0.)*lightBox.w;
    float v=texture(shade,q+off)+texture(shade,q-off);
    off=vec3(off.y,-off.x,0.);
    v+=texture(shade,q+off)+texture(shade,q-off);
    return (1.-v*.25)*(1.-smoothstep(.32,.49,edge));
  }
  vec3 reflected(vec3 r){
    vec2 st=vec2(atan(r.z,r.x)/6.2831853+.5,clamp(1.-r.y*1.59,.002,.998));
    vec3 skyTint=textureLod(sky,st,3.1).rgb;
    vec3 field=mix(vec3(.10,.106,.115),vec3(.045,.066,.069),smoothstep(-.18,.05,r.y));
    return mix(field,skyTint,smoothstep(.006,.14,r.y));
  }
  void main(){
    vec3 c=colour;
    float alpha=1.;
    bool dusk=sun.y<.48;
    vec3 sunlight=dusk?vec3(1.,.71,.46):vec3(1.,.946,.86);
    if(object==1){
      vec3 v=normalize(eye-world),n=normalize(uv);
      if(dot(n,v)<0.)n=-n;
      float df=max(0.,dot(n,sun));
      float sh=shadeAt(.00014+.000335*(1.-df));
      float d=df*(1.-sh);
      float ao=mix(.41,1.,smoothstep(-.03,.49,local.y));
      float h=max(0.,dot(normalize(sun+v),n));
      float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
      vec3 ray=reflect(-v,n);
      float skyWeight=clamp(.5+.5*n.y,0.,1.);
      vec3 ambient=mix(vec3(.27,.27,.29),vec3(.68,.73,.82),skyWeight);
      if(kind==2){
        // Contact wear, darker shoulder, a narrow sheen along the tread.
        float sx=params.x>.5?abs(local.x)/.109:abs(abs(local.x)-(local.z>0.?.84:.805))/(local.z>0.?.153:.2025);
        if(params.x>1.5)sx=abs(abs(local.x)-.81)/.125;
        float shoulder=smoothstep(.7,.98,sx);
        float grit=texture(grain,vec2(local.x*1.8,(local.y+local.z)*.38)).r-.5;
        float wear=texture(grain,vec2(local.x*.41,.14)).g;
        float ridges=.55+.45*cos(local.x*209.);
        c=vec3(.063,.065,.073)*(.84+skyWeight*.68+1.21*d+grit*.49+wear*.32-.35*shoulder);
        c+=vec3(.022,.021,.017)*ridges*(1.-shoulder)*smoothstep(.35,.85,skyWeight);
        c+=vec3(.035,.037,.04)*smoothstep(.765,.91,sx)*(1.-smoothstep(.91,.98,sx));
        c+=vec3(.89,.93,1.)*(pow(h,14.)*.11*(1.-sh)+.047*rim+.042*smoothstep(.0,.65,ray.y));
      }else{
        vec3 refl=reflected(ray);
        float gloss=.072,shine=.51;
        if(kind==1){
          float x=abs(local.x);
          // Hand-painted pinstripes follow the haunches, spine and leathers.
          if(params.x>1.5){
            c*=.92+.08*smoothstep(.35,1.2,local.y);
          }else if(params.x<.5){
            float stripe=x-.526-.11*local.z;
            if(local.y>.39&&local.y<.66&&local.z<.69&&local.z> -1.22&&x>.21){
              if(abs(stripe)<.078)c*=.205;
              if(abs(stripe-.09)<.016)c=vec3(.98,.9,.7);
            }
            if(local.z<-.08&&local.y>.57&&x<.24&&abs(x-.056)<.017)c=vec3(.98,.92,.87);
          }else{
            if(local.y>.94&&local.y<1.2&&x>.114&&x<.151)c=vec3(.93,.94,.93);
            if(local.y>.69&&local.y<.89&&local.z<-.39&&abs(x+.13*local.z)<.041)c=vec3(.065,.075,.09);
            if(local.y>1.28&&x<.029)c=vec3(1.,.95,.85);
          }
          gloss=.27;shine=1.17;
        }else if(kind==4){
          c*=.71+.18*cos((local.x+local.y*2.)*430.);
          gloss=.055;shine=.19;
        }else if(kind==5){
          gloss=.45;shine=1.15;c*=.64;
        }else if(kind==6){
          gloss=.52;c=vec3(.047,.115,.17);
          if(params.x>1.5){
            c=vec3(.021,.042,.076)+vec3(.045,.067,.098)*smoothstep(1.13,1.79,local.y);
            gloss=.205+.16*rim;
          }
        }else if(kind==7){
          vec2 st=vec2(.875+local.x*.204,.875-(local.y-.86)*1.4);
          c=textureLod(tex,st,clamp(log2(max(1.,depth*.163)),0.,5.)).rgb;
          if(local.z> -2.15)c=vec3(.08,.093,.106);
          float edge=abs(local.x)+.23*(local.y-.86);
          if(edge>.515)c=mix(c,paint,.84);
          if(abs(edge-.505)<.01)c=vec3(.87,.9,.91);
          gloss=.114;shine=.43;
        }else if(kind==8){
          vec2 st=vec2(.875+local.x*.99,.875-(local.y-1.11)*1.36);
          c=textureLod(tex,st,1.35).rgb;gloss=.05;shine=.28;
        }
        c*=ambient*(1.-sh*.12)+sunlight*d*.646;
        c+=refl*(gloss+rim*.38)*(.91-.48*sh);
        c+=sunlight*(pow(h,100.)+pow(h,19.)*.11)*shine*(1.-sh);
      }
      c*=ao;
      if(kind==3){
        vec2 diode=fract(local.xy*vec2(41.,42.)+.5)-.5;
        float led=1.-smoothstep(.23,.46,length(diode));
        if(params.x>1.5)led=.72;
        c=mix(vec3(.43,.015,.01),vec3(1.,.052,.012),led)+params.z*vec3(1.3,.105,.035)*(1.+led);
      }
      if(params.w>.5){c=mix(c,vec3(.16,.87,1.),.67);alpha=.28+rim*.4;}
    }else if(kind==1){
      vec2 t=uv.xy;
      vec3 grains=texture(grain,t*vec2(.148,.139)).rgb-.5;
      vec2 wear=texture(grain,t*vec2(.052,.00086)).rg-.5;
      float variations=texture(grain,t*vec2(.003,.00057)).b-.5;
      float lane=abs(abs(t.x-uv.z)-.83);
      float rub=1.-smoothstep(.18,1.17,lane+wear.x*.26+variations*.19);
      c=vec3(.304,.307,.313)+grains.r*.087+grains.g*.058+wear.y*.042+variations*.038-rub*.044;
      float seam=abs(fract((t.x+1.85+variations*.056)/3.68)-.5)*3.68;
      c-=.039*(1.-smoothstep(.006,.018+fwidth(t.x),seam))*(1.-smoothstep(8.,38.,depth));
      c+=vec3(.038,.024,.009)*smoothstep(4.8,7.3,abs(t.x));
      c-=.034*(1.-smoothstep(.018,.06,abs(abs(t.x)-4.08)));
      float shine=max(0.,dot(normalize(eye-world),vec3(-sun.x,sun.y,-sun.z)));
      c+=sunlight*pow(shine,7.)*.087;
      c+=vec3(.067,.083,.098)*smoothstep(8.,115.,depth);
      // Paint and worn starting boxes on both sides of the grid.
      if(t.y>=0.&&t.y<.87)c=mix(vec3(.125),vec3(.93),mod(floor(t.x/.435)+floor(t.y/.435),2.))+grains.r*.085;
      if(t.y> -135.&&t.y<134.){
        vec2 q=vec2(abs(t.x)-2.4,mod(2.5-t.y+(t.x>0.?8.:0.),16.));
        if((abs(q.x)<1.22&&q.y<.13)||(abs(abs(q.x)-1.17)<.058&&q.y<1.55))c=vec3(.88)+grains.r*.11;
        if(abs(q.x)<.48&&q.y>4.7&&q.y<4.84)c=vec3(.937,.691,.22);
      }
      float k=abs(t.x-uv.z);
      if(params.y>=0.&&k<.33){
        float stripe=1.-smoothstep(3.66,3.9,mod(t.y+1.18*k,5.4));
        float delta=params.y-colour.r*110.;
        vec3 guide=mix(vec3(.15,.94,.61),vec3(1.,.77,.12),smoothstep(-9.,-1.,delta));
        guide=mix(guide,vec3(1.,.19,.045),smoothstep(0.,7.,delta));
        c=mix(c,guide,.56*stripe*(1.-smoothstep(.183,.236,k))*smoothstep(7.,16.,depth));
      }
    }else if(kind==2){
      vec2 x=world.xz;
      float detail=texture(grain,x*.052).r-.5;
      float clumps=texture(grain,x*.0051).g-.5;
      c+=detail*.163+clumps*.15;
      c*=.936+.064*smoothstep(-.16,.16,sin(uv.y*.44));
      c*=mix(.69,1.,smoothstep(0.,2.,abs(abs(uv.x)-13.38)));
    }else if(kind==3){
      c=mix(c,vec3(.93,.921,.888),step(.5,fract(uv.y/6.6)));
      c*=.85+.15*smoothstep(.0,.115,fract(uv.y/.94));
      c+=.098*(texture(grain,uv.xy*vec2(.258,.041)).r-.5);
    }else if(kind==4){
      c*=texture(tex,uv.xy).rgb;
    }else if(kind==5){
      vec2 f=vec2(uv.x+uv.y,uv.x-uv.y)*6.;
      vec2 a=abs(fract(f)-.5),aa=clamp(fwidth(f)*.52,.03,.39);
      vec2 grid=1.-smoothstep(vec2(.0),aa+.051,a);
      alpha=.061+max(grid.x,grid.y)*.265*(1.-smoothstep(3.,30.,depth));
      if(fract(uv.x/4.5)<.024||uv.y>2.90||uv.y<.037)alpha=.965;
    }else if(kind==6){
      vec4 p=texture(tex,uv.yz);
      if(p.a<.38)discard;
      c*=p.rgb*mix(vec3(1.12,1.12,1.04),vec3(.57,.67,.77),smoothstep(.025,.187,uv.z));
      if(dusk)c*=vec3(1.12,.88,.71);
    }else if(kind==7){
      vec2 w=abs(uv.xy);
      float d=length(uv.xy);
      float contact=params.x<.5?length((w-vec2(.579,.601))*vec2(3.4,4.31)):length((w-vec2(0.,.493))*vec2(2.54,2.91));
      alpha=max((1.-smoothstep(.36,1.,d))*.69,(1.-smoothstep(.42,1.,contact))*.88);
    }else if(kind==8){
      c+=.106*(texture(grain,uv.xy*.07).b-.5);
      if(fract(uv.y/4.)<.01)c*=.86;
    }else if(kind==9){
      float d=fract(uv.x/4.);
      float streak=texture(grain,uv.xy*vec2(.052,.007)).r;
      c=mix(vec3(.295,.363,.409),vec3(.77,.831,.84),smoothstep(.0,.67,uv.y));
      c*=(.913+.15*streak)*(.93+.07*cos(uv.y*39.));
      if(d<.009)c*=.47;
      if(uv.y>.12&&uv.y<.23)c*=.48;
    }else if(kind==10){
      vec3 viewRay=normalize(world-eye);
      vec3 glass=reflected(vec3(-viewRay.x,-viewRay.y,viewRay.z));
      c=mix(vec3(.055,.099,.14),vec3(.22,.315,.39),smoothstep(.08,.89,fract(uv.y)))+glass*.264;
      c*=.85+.15*cos(floor(uv.x*1.67)*73.);
      if(fract(uv.x*1.67)<.054||fract(uv.y)>.968)c=vec3(.57,.608,.635);
      if(fract(uv.y)>.86&&fract(uv.y)<.888&&fract(uv.x)>.35)c=vec3(1.,.928,.78);
    }else if(kind==11){
      // Each upright strip represents one seating row. Keep the aisle positions
      // aligned across rows while varying the spectators along the balcony.
      float row=floor(uv.y*16.);
      float station=uv.x*.055+step(8.,row)*.37;
      float block=floor(station);
      float u=fract(station);
      float aisle=min(u,1.-u);
      if(aisle<.037)discard;
      float seat=fract(u+row*.293);
      vec2 st=vec2(.006+mix(seat,1.-seat,mod(block,2.))*.237,.75+uv.y*.25);
      vec4 crowd=textureLod(tex,st,clamp(log2(max(1.,depth*.039)),0.,3.35));
      if(crowd.a<.39)discard;
      float tint=fract(sin(block*7.73)*246.91);
      c=crowd.rgb*mix(vec3(.96,1.,1.08),vec3(1.14,.99,.92),tint);
    }else if(kind==12){
      c*=texture(signs,uv.xy).rgb;
    }else if(kind==13){
      c=dusk?vec3(1.25,1.13,.94):vec3(.69,.74,.76);
    }else if(kind==14){
      float x=uv.x*5.;
      float d=length((vec2(fract(x),uv.y)-.5)*vec2(1.,1.25));
      if(d<.345)c=(floor(x)<params.z?vec3(1.45,.069,.03):vec3(.217,.07,.052));
    }
    if(object==0&&kind!=5&&kind!=6&&kind<13){
      float sh=shadeAt(.000042+.00112*lightBox.w*1536.*(.385/sun.y));
      c*=mix(dusk?vec3(1.11,.902,.747):vec3(1.04,1.012,.967),vec3(.51,.589,.713),sh);
    }
    float fog=1.-exp(-max(0.,depth-18.)*(dusk?.00345:.00195));
    fog=max(fog,smoothstep(276.,537.,depth));
    c=mix(c,haze,fog);
    c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.044);
    pixel=vec4(c,alpha);
  }`;
  const skyV=`#version 300 es
  out vec2 ndc;
  void main(){
    ndc=vec2((gl_VertexID==1)?3.:-1.,(gl_VertexID==2)?3.:-1.);
    gl_Position=vec4(ndc,1.,1.);
  }`;
  const skyF=`#version 300 es
  precision highp float;
  precision highp int;
  in vec2 ndc;
  uniform sampler2D sky;
  uniform vec4 lens;
  uniform vec3 forward,right,sun,ground;
  out vec4 pixel;
  void main(){
    vec3 ray=normalize(forward+right*(ndc.x/lens.x)+vec3(0.,(ndc.y-lens.z)/lens.y,0.));
    float up=ray.y;
    vec2 st=vec2(atan(ray.z,ray.x)/6.2831853+.5,clamp(1.-up*1.59,.001,.999));
    vec3 c=textureLod(sky,st,0.).rgb;
    float d=distance(ray,sun);
    c+=vec3(1.,.79,.48)*(.32*exp(-d*4.)+.62*exp(-d*27.)+.49*(1.-smoothstep(.018,.020,d)));
    if(up<0.)c=mix(ground,c,exp(up*80.));
    pixel=vec4(c,1.);
  }`;
  const rgb=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255];
  function mesh(track,plan=GP.brakingPlan(track)){
    const colours=Scenery.palettes[track.id].map(rgb),rand=Scenery.random(143+track.id);
    // Grow only when needed, without boxing millions of coordinates in JS arrays.
    let storage=new Float32Array(track.N*1320);
    const verts={length:0,push(...values){
      if(this.length+values.length+64>storage.length){
        const next=new Float32Array(storage.length+262144);next.set(storage);storage=next;
      }
      storage.set(values,this.length);this.length+=values.length;
    }};
    const spans=[],fences=[],white=[1,1,1],black=[.072,.105,.132],silver=[.57,.62,.65],cream=[.92,.92,.89];
    const start=new Set([26,Math.round(track.N*.33),Math.round(track.N*.68)]);
    const braking=new Map();
    let last=-200;
    for(let i=0;i<track.N;i++){
      const q=track.at(i);
      if(Math.abs(q.curve)<.013||i-last<78)continue;
      for(let j=0;j<3;j++)braking.set(GP.mod(i-Math.round((150-50*j)/track.step),track.N),{row:j,side:-Math.sign(q.curve)});
      last=i;
    }
    const pos=(q,x,h=0)=>[q.x-q.dz*x,q.y+h,q.z+q.dx*x];
    function quad(a,b,c,d,mode,tint,lo=0,top=0,hi=1,bottom=1){
      const i=verts.length;
      verts.push(...a,lo,top,0,...tint,mode,...b,hi,top,0,...tint,mode,...c,hi,bottom,0,...tint,mode);
      storage.copyWithin(i+30,i,i+10);
      storage.copyWithin(i+40,i+20,i+30);
      verts.length+=20;
      verts.push(...d,lo,bottom,0,...tint,mode);
    }
    function tree(q,x,scale,type){
      const [u,y,z]=pos(q,x),w=scale*(.375+.213*rand())*(rand()<.5?-1:1),c=.76+rand()*.44;
      const l=type*.25+.002,r=l+.246;
      const leaf=(v,j,k)=>verts.push(u,v+y,z,j,k,v>0?.002:.247,c,c,c,6);
      leaf(scale,-w,l);leaf(scale,w,r);leaf(0,w,r);
      leaf(scale,-w,l);leaf(0,w,r);leaf(0,-w,l);
    }
    // A safety check keeps trunks and architecture away from nearby hairpins.
    function clear(q,x,radius){
      const [u,,z]=pos(q,x);
      for(let j=0;j<track.N;j+=3){
        const p=track.at(j);
        if((p.x-u)**2+(p.z-z)**2<radius*radius)return false;
      }
      return true;
    }
    for(let i=0;i<track.N;i++){
      if(i%32===0)spans.push(verts.length/10);
      const q=track.at(i),p=track.at(i+1),metres=i*track.step;
      const dist=i>track.N-100?metres-track.length:metres;
      const pit=dist>=-144&&dist<192;
      const stand=pit||(i>track.N*.47&&i<track.N*.51);
      const at=pos;
      const strip=(l,r,y,w,kind,col)=>quad(at(q,l,y),at(q,r,w),at(p,r,w),at(p,l,y),kind,col,l,dist,r,dist+track.step);
      const panel=(x0,x1,y0,y1,kind,col,u0=0,v0=0,u1=1,v1=1)=>
        quad(pos(q,x0,y1),pos(p,x0,y1),pos(p,x1,y0),pos(q,x1,y0),kind,col,u0,v0,u1,v1);
      const road=(t,x,s)=>verts.push(...pos(t,x),x,s,GP.clamp(t.curve*154,-3.5,3.5),plan[t===q?i:(i+1)%track.N]/110,1,0,1);
      road(q,-7.35,dist);road(q,7.35,dist);road(p,7.35,dist+track.step);
      road(q,-7.35,dist);road(p,7.35,dist+track.step);road(p,-7.35,dist+track.step);
      for(let side of [-1,1]){
        const s=side;
        const wall=13.2*s;
        strip(7.35*s,7.53*s,.006,.006,0,cream);
        strip(7.53*s,8.47*s,.021,.012,3,[.79,.12,.093]);
        strip(8.47*s,9.12*s,.002,.002,8,colours[1]);
        strip(9.12*s,13.4*s,0,0,pit||Math.abs(q.curve)>.006?8:2,pit?[.425,.43,.44]:Math.abs(q.curve)>.006?[.69,.61,.48]:colours[2]);
        strip(13.4*s,39*s,-.03,-.15,2,colours[2]);
        strip(39*s,61*s,-.15,-4.8,2,colours[2]);
        // Stagger sponsor boards with bare corrugated guardrails.
        if(i%3===0&&(pit||i%57<19)){
          const idx=(Math.floor(i/(pit?15:57))+(s<0?2:0)+track.id)%5;
          const u=(idx%4)*.25;
          const last=track.at(Math.min(track.N,i+3));
          const u0=idx===4?.002:u+.004,u1=idx===4?.998:u+.246;
          quad(pos(q,wall,1.11),pos(last,wall,1.11),pos(last,wall,.14),pos(q,wall,.14),
            idx===4?4:12,white,s<0?u0:u1,idx===4?.504:.516,s<0?u1:u0,idx===4?.747:.986);
        }
        panel(wall+s*.13,wall+s*.13,0,1.22,9,silver,metres,1.22,metres+track.step,0);
        strip(wall,wall+.41*s,1.22,1.22,0,cream);
        if(stand&&(side<0||pit)){
          const crowd=side<0;
          if(crowd){
            // Split stands into two banks with a service aisle and a cantilever roof.
            panel(s*16.5,s*16.5,0,1.5,0,silver);
            // panel() places the high edge at x0. Seat rows rise away from the road.
            const seats=(near,far,base,top,first,count)=>{
              panel(s*far,s*near,base,top,0,[.25,.285,.317]);
              for(let row=0;row<count;row++){
                const k=(row+.48)/count,x=s*(near+k*(far-near)),h=base+k*(top-base);
                const v=(first+row)/16;
                panel(x,x,h-.012,h+1.25,11,white,dist,v+.003,dist+track.step,v+.059);
              }
            };
            seats(16.5,22,1.5,5.3,0,7);
            panel(s*22,s*22,5.3,6.02,0,black);
            panel(s*21.9,s*21.9,6.02,6.11,0,silver);
            seats(22,29,6.02,11.27,8,8);
            if(i%7===1||i%11===3){
              // Small fabric banners break up the dark balcony rail.
              const x=s*21.8;
              const flag=[colours[0],cream,colours[1], [.09,.24,.55], [.84,.18,.09]][i%5];
              panel(x,x,5.12,6.08,0,flag);
              panel(x-s*.03,x-s*.03,5.5,5.7,0,i%5===1?black:cream);
            }
            panel(s*29,s*29,10.8,13,0,black);
            const roof=d=>13.65+Math.cos(d*.057)*.61;
            const y=roof(dist),z=roof(dist+track.step);
            quad(pos(q,s*14.8,y),pos(p,s*14.8,z),pos(p,s*30,12.6),pos(q,s*30,12.6),0,[.20,.229,.251]);
            quad(pos(q,s*14.8,y+.74),pos(p,s*14.8,z+.74),pos(p,s*14.8,z),pos(q,s*14.8,y),0,i%30<18?cream:colours[0]);
            if(i%4===0){
              const h=s*21;
              quad(pos(q,h-.132,4.2),pos(q,h+.132,4.2),pos(q,h+.103,13.3),pos(q,h-.103,13.3),0,silver);
              quad(pos(q,h,11.7),pos(q,h,11.94),pos(q,s*14.81,y+.14),pos(q,s*14.81,y-.055),0,cream);
              quad(pos(q,h,11.7),pos(q,h,11.94),pos(q,s*29,12.65),pos(q,s*29,12.42),0,silver);
            }
          }else{
            panel(s*18,s*18,0,3.5,4,white,.253,.919,.498,.997);
            panel(s*17.7,s*17.7,3.5,10.7,10,white,dist,2,dist+track.step,0);
            for(const y of [3.5,7.1,10.7]){
              panel(s*15.2,s*17.95,y,y,0,black);
              panel(s*15.2,s*15.2,y,y+.32,0,y===10.7?colours[0]:cream);
              panel(s*15.25,s*15.25,y+.32,y+.42,0,black);
              if(y<10.7)panel(s*15.24,s*15.24,y+1.02,y+1.09,0,silver);
            }
            if(i%3===0){
              const x=s*15.5;
              quad(pos(q,x-.14,0),pos(q,x+.14,0),pos(q,x+.14,10.73),pos(q,x-.14,10.73),0,cream);
              quad(pos(q,x,8.5),pos(q,x,8.7),pos(q,x-2.22,10.75),pos(q,x-2.22,10.53),0,cream);
            }
          }
        }else{
          const treeZone=.5+.36*Math.cos(metres*.012+s*4)+.17*Math.cos(metres*.09);
          if(i%2===0&&rand()<(track.id===4?.29:track.id===5?.95:.49+.47*treeZone)){
            const x=s*(16.45+rand()*7);
            if(clear(q,x,14.7)){
              const type=track.id===4?3:track.id===5?(rand()>.17?2:1):rand()>.5?0:1;
              tree(q,x,7+rand()*8.5,type);
              if(track.id!==4&&clear(q,x*1.54,16))tree(q,x*1.54,12+rand()*11,type);
              if(track.id!==4&&rand()>.29)tree(q,s*16.7,2.73+rand()*3.68,i%4?1:0);
            }
          }
          if(braking.has(i)&&s===braking.get(i).side){
            const m=braking.get(i).row,x=12.06*s;
            quad(pos(q,x-1,2.45),pos(q,x+1,2.45),pos(q,x+1,1.38),pos(q,x-1,1.38),4,white,
              .503,.753+m*.082,.747,.830+m*.082);
            quad(pos(q,x-.042,0),pos(q,x+.042,0),pos(q,x+.042,1.38),pos(q,x-.042,1.38),0,silver);
          }
        }
        if(i%(track.id===4?9:pit?15:47)===0){
          const pole=14*s;
          const height=track.id===4?14:pit?10:11.2;
          quad(pos(q,pole-.085,0),pos(q,pole+.085,0),pos(q,pole+.054,height),pos(q,pole-.054,height),0,silver);
          const lamp=(x,y,offset)=>{const v=pos(q,pole+x,height+y);v[0]-=q.dx*offset;v[2]-=q.dz*offset;return v};
          quad(lamp(-1.42,.45,0),lamp(1.42,.45,0),lamp(1.42,-.3,0),lamp(-1.42,-.3,0),0,black);
          for(let j=-2;j<=2;j++){
            const e=j*.546;
            quad(lamp(e-.235,.368,.08),lamp(e+.235,.368,.08),lamp(e+.235,-.21,.08),lamp(e-.235,-.21,.08),13,cream);
          }
        }
      }
      if(start.has(i)){
        quad(pos(q,-14,8.4),pos(q,14,8.4),pos(q,14,5.7),pos(q,-14,5.7),12,white,.001,.004,.999,.494);
        quad(pos(q,-14,5.7),pos(q,14,5.7),pos(p,14,5.7),pos(p,-14,5.7),0,black);
        for(const s of [-1,1]){
          quad(pos(q,12.65*s,0),pos(q,13.2*s,0),pos(q,13.2*s,5.7),pos(q,12.65*s,5.7),0,black);
          quad(pos(q,13*s,3.5),pos(q,13*s,3.94),pos(q,10.8*s,5.7),pos(q,10.47*s,5.7),0,silver);
        }
        if(i===26){
          quad(pos(q,-2.04,5.69),pos(q,2.04,5.69),pos(q,2.04,4.67),pos(q,-2.04,4.67),14,black);
        }
      }
    }
    spans.push(verts.length/10);
    // Translucent safety fences are composited after opaque trackside geometry.
    for(let i=0;i<track.N;i++){
      if(i%32===0)fences.push(verts.length/10);
      const q=track.at(i),p=track.at(i+1),u=i*track.step;
      for(let x of [-13.44,13.44]){
        quad(pos(q,x,4.16),pos(p,x,4.16),pos(p,x,1.21),pos(q,x,1.21),5,[.21,.25,.26],u,2.95,u+track.step,0);
      }
    }
    fences.push(verts.length/10);
    return {spans,fences,vertices:storage.subarray(0,verts.length)};
  }

  function create(canvas){
    if(typeof WebGL2RenderingContext==='undefined')return null;
    const gl=canvas.getContext('webgl2',{alpha:false,depth:true,antialias:true,powerPreference:'high-performance'});
    if(!gl)return null;
    function shader(type,src){
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      return s;
    }
    function program(v,f){
      const p=gl.createProgram();
      gl.attachShader(p,shader(gl.VERTEX_SHADER,v));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,f));
      gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
      const uniforms={program:p};
      for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
        const name=gl.getActiveUniform(p,i).name;
        uniforms[name]=gl.getUniformLocation(p,name);
      }
      return uniforms;
    }
    function buffer(vertices){
      let vao=gl.createVertexArray(),vbo=gl.createBuffer();
      gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      for(let i=0;i<4;i++){
        gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,40,i*12);
      }
      return {vao,vbo,count:vertices.length/10};
    }
    function texture(unit,source){
      gl.activeTexture(gl.TEXTURE0+unit);
      let tex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,unit===1?gl.REPEAT:gl.CLAMP_TO_EDGE);
      // Filter oblique textures on hardware that supports it.
      const ext=gl.getExtension?.('EXT_texture_filter_anisotropic');
      if(ext&&unit!==0)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      gl.generateMipmap(gl.TEXTURE_2D);return tex;
    }
    const scene=program(vs,fs),sky=program(skyV,skyF);
    const caster=program(vs.replace('#version 300 es','#version 300 es\n#define LIGHT_PASS'),depthFS);
    texture(0,Scenery.atlas());texture(1,Scenery.noise());
    // The same depth texture serves all views. Performance mode skips the pass.
    let shadowSize=0,depthMap,depthTarget,shadowOK=false;
    function resizeShadows(size){
      if(shadowSize===size)return;
      if(depthMap){gl.deleteFramebuffer(depthTarget);gl.deleteTexture(depthMap)}
      shadowSize=size;
      gl.activeTexture(gl.TEXTURE0+3);
      depthMap=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,depthMap);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
      for(let k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
      for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
      depthTarget=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,depthTarget);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depthMap,0);
      gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
      shadowOK=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    let track,road,spans,fences,skyTexture,signTexture,ground;
    const models={};
    const shadow=buffer(new Float32Array([[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]].flatMap(([x,z])=>[x,.013,z,x,z,0,.018,.022,.036,7])));
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    let linePlan;
    function prepare(t,type,plan){
      if(track!==t||linePlan!==plan){
        const data=mesh(t,plan);
        linePlan=plan;
        if(road){
          gl.deleteBuffer(road.vbo);gl.deleteVertexArray(road.vao);
        }
        road=buffer(data.vertices);spans=data.spans;fences=data.fences;
        // Changing brake response affects the line, but leaves the scenery intact.
        if(track!==t){
          if(track){gl.deleteTexture(skyTexture);gl.deleteTexture(signTexture)}
          track=t;
          signTexture=texture(4,Scenery.signs(t.id));skyTexture=texture(2,Scenery.horizon(t.id));ground=rgb(Scenery.palettes[t.id][2]);
        }
      }
      if(!models[+type])models[+type]=[buffer(Vehicles.mesh(type,false)),buffer(Vehicles.mesh(type,true))];
    }
    function draw(r,back){
      const t=r.track,o=r.o,p=r.player,bike=o.bike;
      const type=GP.vehicleId(o),suv=GP.suv(o);
      if(t!==track||linePlan!==r.plan||!models[type])prepare(t,type,r.plan);
      const cam=back?2:o.camera,high=cam===1,onboard=cam===2;
      const W=canvas.width,H=canvas.height;
      const f=Math.min(W*.8,H*(high?1.035:onboard?1.012:1.101))*(1-.052*Math.min(1,p.v/94));
      const here=t.sample(p.s),q=t.sample(p.s+(onboard?0:1.35));
      const yaw=Math.atan2(q.dz,q.dx)+r.yaw*(onboard?1:high?.74:.88)+(back?Math.PI:0);
      const dir=[Math.cos(yaw),0,Math.sin(yaw)],right=[-dir[2],0,dir[0]];
      const distance=suv?(onboard?(back?suv.length*.53:.48):high?11.9:suv.length/2+4.93):
        onboard?(back?(bike?1.12:2.5):bike?.525:.685):high?11.9:bike?4.55:6.49;
      const height=suv?(onboard?suv.height-.31:high?5.42:suv.height+1.105):
        onboard?(bike?1.294:.925):high?5.18:bike?1.68:1.95;
      const grade=here.grade*(back?-1:1);
      const kick=(r.contact||0),travel=onboard?distance:-distance;
      const eye=[here.x-here.dz*p.x,here.y+grade*travel+height+kick*.04*Math.sin(71*r.time),here.z+here.dx*p.x];
      for(let i of [0,2])eye[i]+=dir[i]*travel+right[i]*kick*(r.impactSide||.28)*.15;
      const horizon=(onboard?.448:high?.28:suv?.305:bike?.362:.369)-.012*(r.pitch||0)+.007*kick*Math.sin(56*r.time);
      const lens=[2*f/W,2*f/H,1-2*horizon-grade*2*f/H,0];
      const sun=Scenery.sun(t.id);
      const lights=o.quality!==2&&(o.quality===1||canvas.renderScale>.69||canvas.renderScale===undefined);
      resizeShadows(lights?(o.quality===1?2048:W<1100?1024:1536):1);
      const visibleShadows=lights&&shadowOK;
      const lightDir=Math.hypot(sun[0],sun[2]);
      const U=[sun[2]/lightDir,0,-sun[0]/lightDir];
      const V=[sun[1]*U[2],lightDir,-sun[1]*U[0]];
      const focus=[eye[0]+dir[0]*21,eye[1],eye[2]+dir[2]*21];
      const dot=v=>v[0]*focus[0]+v[1]*focus[1]+v[2]*focus[2];
      const snap=x=>Math.round(x*shadowSize/92)*92/shadowSize;
      const lightBox=[snap(dot(U)),snap(dot(V)),-dot(sun),visibleShadows?1/shadowSize:0];
      function use(program){
        gl.useProgram(program.program);gl.uniform3fv(program.forward,dir);gl.uniform3fv(program.right,right);
        gl.uniform3fv(program.sun,sun);gl.uniform4fv(program.lens,lens);
      }
      const n=spans.length-1,start=Math.floor(GP.mod(p.s,t.length)/t.step/32),far=o.quality===2?4:6;
      function visible(parts,shadowPass=false){
        const count=shadowPass?4:far+3;
        const index=shadowPass?start-2:back?start-far-1:start-2;
        for(let i=0;i<count;){
          const from=GP.mod(index+i,n),to=Math.min(n,from+count-i);
          gl.drawArrays(gl.TRIANGLES,parts[from],parts[to]-parts[from]);i+=to-from;
        }
      }
      const cars=[];
      function add(a,gap,isPlayer=false,ghost=false){
        if(gap>350||isPlayer&&back)return;
        if(!isPlayer&&(gap< -distance+1||(gap<-(bike?1.1:2.45)&&Math.abs(a.x-p.x)<(bike?1:2.1))))return;
        const q=t.sample(a.s),ang=Math.atan2(q.dz,q.dx)+(isPlayer?r.yaw:(a.heading||0));
        let bank=bike?(isPlayer?r.lean:(a.lean??GP.clamp(q.curve*a.v*a.v/22,-1,1)))*.83:0;
        if(suv)bank=isPlayer?r.lean:GP.clamp(-q.curve*a.v*a.v/9.81*suv.rollAngle,-.09,.09);
        const origin=[q.x-q.dz*a.x,q.y+.009,q.z+q.dx*a.x];
        const pose=[Math.cos(ang),Math.sin(ang),Math.cos(bank),Math.sin(bank)];
        cars.push({a,origin,pose,isPlayer,ghost,gap,grade:q.grade,near:Math.abs(gap)<19});
      }
      add(p,0,true);
      for(const b of r.bots)if(!b.finish)add(b,GP.gapTo(p,b,t.length)*(back?-1:1));
      if(o.ghost&&r.best?.trace){
        const g=GP.pose(r.best.trace,r.elapsed);
        if(g){
          let car={s:g[1],x:g[2],v:g[3],lean:g[4],heading:g[5],color:'#86e0fa'};
          const gap=GP.gapTo(p,car,t.length)*(back?-1:1);
          if(Math.abs(gap)>3.8||Math.abs(car.x-p.x)>2.5)add(car,gap,false,true);
        }
      }
      function place(program,car){
        gl.uniform3fv(program.origin,car.origin);gl.uniform4fv(program.pose,car.pose);
        const angle=car.isPlayer?(r.wheelAngle||0):Math.atan((suv?.wheelbase??(bike?1.44:3.54))*t.sample(car.a.s).curve);
        gl.uniform4f(program.motion,car.grade,car.a.s,angle,type);
        if(suv)gl.uniform4f(program.runningGear,suv.axle,suv.radius,suv.wheelbase/2,suv.length);
      }
      gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);
      if(visibleShadows){
        gl.bindFramebuffer(gl.FRAMEBUFFER,depthTarget);
        gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.45,1.5);
        gl.viewport(0,0,shadowSize,shadowSize);gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(caster.program);
        gl.uniform4fv(caster.lightBox,lightBox);gl.uniform3fv(caster.sun,sun);
        gl.uniform3fv(caster.right,U);gl.uniform1i(caster.tex,0);
        gl.uniform1i(caster.object,0);
        gl.bindVertexArray(road.vao);visible(spans,true);
        gl.uniform1i(caster.object,1);
        for(let car of cars){
          if(car.ghost||car.gap>83)continue;
          const model=models[type][0];gl.bindVertexArray(model.vao);
          place(caster,car);
          gl.drawArrays(gl.TRIANGLES,0,model.count);
        }
        gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      }
      gl.viewport(0,0,W,H);gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      use(sky);gl.uniform1i(sky.sky,2);gl.uniform3fv(sky.ground,ground);
      gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.enable(gl.DEPTH_TEST);use(scene);
      gl.uniform1i(scene.tex,0);gl.uniform1i(scene.grain,1);gl.uniform1i(scene.sky,2);
      gl.uniform1i(scene.signs,4);gl.uniform1i(scene.shade,3);gl.uniform4fv(scene.lightBox,lightBox);
      gl.uniform3fv(scene.eye,eye);
      gl.uniform3fv(scene.haze,t.id===4?[.97,.744,.568]:[.81,.859,.894]);
      gl.uniform1i(scene.object,0);
      gl.uniform4f(scene.params,+bike,o.line&&!back?p.v:-1,r.count?Math.min(5,1+Math.floor((3.6-r.count)/.58)):0,0);
      gl.bindVertexArray(road.vao);visible(spans);
      gl.enable(gl.BLEND);gl.depthMask(false);visible(fences);
      gl.bindVertexArray(shadow.vao);gl.uniform1i(scene.object,2);
      gl.uniform4f(scene.params,+bike,0,0,0);
      for(let car of cars){
        if(car.ghost)continue;
        place(scene,car);
        gl.drawArrays(gl.TRIANGLES,0,6);
      }
      gl.depthMask(true);gl.uniform1i(scene.object,1);
      for(const car of cars){
        const {a,isPlayer,ghost,near}=car;
        if(suv&&onboard&&isPlayer)continue;
        const model=models[type][+near];gl.bindVertexArray(model.vao);
        const brake=isPlayer?r.autoBrake||r.brake:a.brake;
        gl.uniform4f(scene.params,type,0,brake?1:0,ghost?1:0);
        place(scene,car);
        gl.uniform3fv(scene.paint,rgb(a.color));
        gl.drawArrays(gl.TRIANGLES,0,model.count);
      }
      gl.bindVertexArray(null);
    }
    return {draw,prepare};
  }
  return {create,mesh};
})();
