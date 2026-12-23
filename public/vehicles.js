'use strict';
// Build the same geometry for WebGL and the cached Canvas fallback.
const Vehicles=(()=>{
  const cache=new Map(),PI=Math.PI;
  const tire=0x23242a,carbon=0x191e26,silver=0x959ca5,white=0xe9edf1,dark=0x090d12;
  function bake(type,color,angle,high,large,mesh=null,preview=false){
    const id=Number(type),bike=id===1,suv=id>=2?GP.garage[id]:null;
    const paint=mesh?-1:parseInt(color.slice(1),16);
    const canvas=document.createElement('canvas');
    const W=canvas.width=preview?1040:large?720:288,H=canvas.height=Math.round(W*(preview?.556:suv?1.19:bike?1.65:.87));
    const ctx=canvas.getContext('2d');
    if(!mesh&&(!ctx.createImageData||typeof ImageData==='undefined'))return canvas;
    const im=mesh?null:ctx.createImageData(W,H),pixels=im?.data,depth=mesh?null:new Float32Array(W*H);
    const ca=Math.cos(angle),sa=Math.sin(angle),elev=preview?.19:bike?(high?.33:.214):(high?.455:.321);
    const ce=Math.cos(elev),se=Math.sin(elev),f=W/(preview?suv.length*1.28:bike?1.16:2.55);
    const center=preview?0:suv?suv.length/2:bike?.65:1.86;
    function point(x,y,z){
      let u=x*ca+z*sa,d=z*ca-x*sa+center,k=preview?13/(13+d*ce-y*se):7/(7+d*ce-y*se);
      return [W*(preview?.473:.5)+f*u*k,H*(preview?.746:.949)-f*(y*ce+d*se)*k,k,x,y,z];
    }
    let rolling=false;
    function tri(a,b,c,col){
      if(mesh){
        const u=b[3]-a[3],v=b[4]-a[4],w=b[5]-a[5],i=c[3]-a[3],j=c[4]-a[4],k=c[5]-a[5];
        let nx=v*k-w*j,ny=w*i-u*k,nz=u*j-v*i;
        const norm=Math.hypot(nx,ny,nz);
        if(norm<1e-10)return;
        const material=col===paint?1:col===tire?2:col===0xec2920?3:col===carbon?4:
          col===silver?5:col===0x385268?6:col===-2?7:col===-3?8:0;
        for(const p of [a,b,c])mesh.push(p[3],p[4],p[5],p[6]??nx/norm,p[7]??ny/norm,p[8]??nz/norm,
          ((col>>16)&255)/255,((col>>8)&255)/255,(col&255)/255,material+(rolling?16:0));
        return;
      }
      const ax=b[0]-a[0],ay=b[1]-a[1],bx=c[0]-a[0],by=c[1]-a[1],det=ax*by-ay*bx;
      if(Math.abs(det)<.001)return;
      const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(W,Math.ceil(Math.max(a[0],b[0],c[0])));
      const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(H,Math.ceil(Math.max(a[1],b[1],c[1])));
      let u=b[3]-a[3],v=b[4]-a[4],w=b[5]-a[5],i=c[3]-a[3],j=c[4]-a[4],k=c[5]-a[5];
      let nx=v*k-w*j,ny=w*i-u*k,nz=u*j-v*i;
      let length=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
      if((nx*sa-nz*ca)*ce+ny*se<0)length=-length;
      nx/=length;ny/=length;nz/=length;
      const gloss=col===tire?.12:col===carbon?.32:.96;
      const diffuse=Math.max(0,-.55*nx+.76*ny-.34*nz);
      const spec=Math.pow(Math.max(0,-.334*nx+.577*ny-.744*nz),38)*gloss*190;
      const edge=Math.pow(1-Math.min(1,Math.abs(ny*se-nz*ce)),4)*gloss*82;
      const ao=.6+.4*Math.min(1,(a[4]+b[4]+c[4])*.88);
      const light=(.46+diffuse*.72+.16*ny)*ao, shine=spec+edge;
      let red=(col>>16)*light+shine,green=((col>>8)&255)*light+shine,blue=(col&255)*light+shine*1.07+3;
      if(suv&&col===0xe6f5ff){red=226;green=245;blue=255}
      const windowGlass=suv&&col===0x385268;
      const coachwork=suv&&col===paint;
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const px=x+.5-a[0],py=y+.5-a[1],m=(px*by-py*bx)/det,n=(py*ax-px*ay)/det;
        if(m<-.00001||n<-.00001||m+n>1.00001)continue;
        let z=a[2]+m*(b[2]-a[2])+n*(c[2]-a[2]),id=y*W+x;
        if(z<depth[id])continue;
        depth[id]=z;id*=4;
        if(windowGlass){
          const h=1-y/H,band=Math.max(0,1-Math.abs(.59-h+.12*x/W)*18);
          const reflection=95*h*h+24*band+15*ny;
          pixels[id]=8+reflection;pixels[id+1]=17+reflection*1.09;pixels[id+2]=26+reflection*1.27;
        }else{
          const shade=coachwork?.61+.38*Math.min(1,(1-y/H)*2.12):1;
          pixels[id]=red*shade;pixels[id+1]=green*shade;pixels[id+2]=blue*shade;
        }
        pixels[id+3]=255;
      }
    }
    function quad(a,b,c,d,col){tri(a,b,c,col);tri(c,d,a,col)}
    function surface(rows,cols,fn,col){
      // A shared normal at each surface vertex removes visible polygon bands.
      // Leave mechanical edges (wing end plates, diffuser, etc.) crisp.
      const grid=[];
      for(let j=0;j<=rows;j++){
        const row=[];
        for(let i=0;i<cols;i++)row.push(point(...fn(j/rows,i/cols*2*PI)));
        grid.push(row);
      }
      for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
        const a=grid[j][i],b=grid[j][(i+1)%cols];
        if(mesh){
          const left=grid[j][(i+cols-1)%cols],lo=grid[Math.max(0,j-1)][i],hi=grid[Math.min(rows,j+1)][i];
          let x=b[3]-left[3],y=b[4]-left[4],z=b[5]-left[5];
          if(x*x+y*y+z*z<1e-15){
            const adj=grid[j===0?1:j-1],l=adj[(i+cols-1)%cols],r=adj[(i+1)%cols];
            x=r[3]-l[3];y=r[4]-l[4];z=r[5]-l[5];
          }
          const u=hi[3]-lo[3],v=hi[4]-lo[4],w=hi[5]-lo[5];
          const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u,n=Math.hypot(nx,ny,nz);
          if(n>1e-10)a.push(nx/n,ny/n,nz/n);
        }
      }
      for(let j=1;j<=rows;j++)for(let i=0;i<cols;i++){
        const k=(i+1)%cols;
        quad(grid[j-1][i],grid[j-1][k],grid[j][k],grid[j][i],col);
      }
    }
    // Loft elliptical sections along the chassis: z, centre x/y, half-width, half-height.
    function body(sections,col){
      surface(sections.length-1,large?24:10,(t,a)=>{
        const [z,x,y,w,h]=sections[Math.round(t*(sections.length-1))];
        const form=q=>Math.sign(q)*Math.abs(q)**.73;
        return [x+w*form(Math.cos(a)),y+h*form(Math.sin(a)),z];
      },col);
    }
    function oval(x,y,z,w,h,d,col){
      surface(mesh?(large?13:5):large?24:12,mesh?(large?22:8):large?38:18,(t,a)=>{
        const r=Math.sin(t*PI);
        return [x+w*r*Math.sin(a),y+h*Math.cos(t*PI),z+d*r*Math.cos(a)];
      },col);
    }
    function box(x,y,z,w,h,d,col){
      let a=[];
      for(let i=0;i<8;i++)a.push(point(x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2));
      for(const [i,j,k,l] of [[0,1,3,2],[4,5,7,6],[0,4,6,2],[1,5,7,3],[2,3,7,6],[0,1,5,4]])quad(a[i],a[j],a[k],a[l],col);
    }
    function rod(a,b,r,col){
      let [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z,L=Math.hypot(dx,dy,dz);
      let v=Math.hypot(dx,dy),ux=v?dy/v:1,uy=v?-dx/v:0;
      surface(1,mesh&&!large?5:12,(t,theta)=>{
        let c=r*Math.cos(theta),s=r*Math.sin(theta)/L;
        return [x+dx*t+ux*c-uy*dz*s,y+dy*t+uy*c+ux*dz*s,z+dz*t+(dx*uy-dy*ux)*s];
      },col);
    }
    function wheel(x,z,r,w){
      rolling=true;
      const profile=bike?[[0,.5],[.8,.73],[1,.85],[.94,.91],[.7,.96],[.38,.99],[0,1]]:[[0,.48],[.92,.73],[1,.9],[.98,.969],[.86,.996],[.61,1],[0,1]];
      for(let s of [-1,1]){
        surface(profile.length-1,mesh?(large?36:12):44,(t,a)=>{
          const [p,q]=profile[Math.round(t*(profile.length-1))];
          return [x+p*s*w/2,r+r*q*Math.cos(a),z+r*q*Math.sin(a)];
        },tire);
        rod([x,r,z],[x+s*w*.51,r,z],r*.64,carbon);
        rod([x,r,z],[x+s*w*.54,r,z],r*.22,silver);
        if(mesh||suv){
          const side=x+s*w*.502;
          function ring(radius,thickness,col){
            surface(1,large?36:14,(t,a)=>[side,r+(radius+t*thickness)*Math.sin(a),z+(radius+t*thickness)*Math.cos(a)],col);
          }
          ring(.47*r,.28*r,carbon);
          ring(.78*r,.033*r,suv?0x37393d:0xf7bd48);
          ring(.68*r,.016*r,silver);
          if(large)for(let j=0;j<10;j++){
            const a=j*PI/5;rod([side,r,z],[side,r+.61*r*Math.cos(a),z+.61*r*Math.sin(a)],suv?.018:.009,silver);
          }
        }
      }
      rolling=false;
    }
    // The SUV shells use horizontal sections with different corner radii.
    // Each row is [height, half width, rear limit, nose limit, corner radius].
    function sportUtility(model){
      const creta=id===2,fort=id===3,thar=id===4;
      const {radius:r,axle,tyre,height:H}=model,ax=model.wheelbase/2;
      const A=model.width/2,L=model.length/2,R=-L+(thar?.25:0);
      const B=thar?1.145:fort?1.14:1.045,cap=thar?1.29:fort?1.38:1.18;
      const glass=0x385268,trim=0x11171d,lens=0x690f16,lights=0xec2920,
        chrome=0xa2b1be,alloy=0xc7d1d5,shine=0xe6f5ff,plastic=0x303942;
      const rad=thar?.08:.18;
      function shell(rows,col){
        const seg=large?5:2;
        const rings=rows.map(([y,w,rear,nose,radius])=>{
          const ring=[];
          for(let j=0;j<4;j++)for(let k=0;k<=seg;k++){
            const angle=(j+k/seg)*PI/2;
            ring.push(point((j===0||j===3?1:-1)*(w-radius)+radius*Math.cos(angle),y,
              (j<2?nose-radius:rear+radius)+radius*Math.sin(angle)));
          }
          return ring;
        });
        const size=rings[0].length;
        for(let i=0;i<size;i++){
          const j=(i+1)%size;
          for(let k=1;k<rings.length;k++){
            const a=rings[k-1],b=rings[k];quad(a[i],a[j],b[j],b[i],col);
          }
          if(i>0&&j)tri(rings.at(-1)[0],rings.at(-1)[i],rings.at(-1)[j],col);
        }
      }
      const side=(s,x,y,z)=>point(s*x,y,z);
      const slab=(x,y,z,w,h,col,d=.018)=>box(x,y,z,w,h,d,col);
      function disc(x,y,z,radius,depth,col){
        const steps=large?32:14;
        const p=(i,z)=>point(x+radius*Math.cos(2*PI*i/steps),y+radius*Math.sin(2*PI*i/steps),z);
        const mid=point(x,y,z-depth);
        for(let i=0;i<steps;i++){
          quad(p(i,z),p(i+1,z),p(i+1,z-depth),p(i,z-depth),col);
          tri(mid,p(i,z-depth),p(i+1,z-depth),col);
        }
      }
      box(0,.265,0,A*1.64,.17,ax*2+.13,dark);
      shell([[.205,A-.104,R+.08,L-.11,rad],[.29,A-.02,R+.014,L-.03,rad],
        [.43,A-.006,R-.017,L,rad],[.51,A-.022,R+.018,L-.014,rad]],trim);
      shell([[.43,A-.022,R+.027,L-.013,rad],[.54,A-.011,R+.01,L-.005,rad],
        [B-.22,A-.012,R+.014,L-.011,rad],[B-.098,A,R+.019,L-.024,rad],
        [B-.055,A-.006,R+.024,L-.074,rad],[B,A-.045,R+.031,L-.166,rad]],paint);
      // Waist, sloped glasshouse, roof and leading edge of the bonnet.
      const rearBase=R+.059,roofTail=rearBase+(thar?.025:creta?.19:.26);
      const roofFront=thar?.56:fort?.30:.24,roofWidth=A-(thar?.085:.171);
      const sill=A-.058,top=H-.096;
      shell([[B-.006,sill+.011,rearBase-.01,cap+.017,.092],
        [B+.047,sill,rearBase,cap,.091],[top,roofWidth,roofTail,roofFront,.095]],glass);
      shell([[top-.016,roofWidth+.007,roofTail-.034,roofFront+.02,.085],
        [H-.037,roofWidth,roofTail-.012,roofFront-.015,.096],
        [H-.017,roofWidth-.091,roofTail+.095,roofFront-.08,.125]],thar?trim:paint);
      shell([[B-.023,sill+.004,R+.026,L-.161,.115],
        [B+.013,sill-.033,R+.075,L-.222,.11]],paint);
      const roofColor=thar?trim:paint;
      for(const s of [-1,1]){
        // A and D pillars, door cut lines, reflective trim, rear quarter glass.
        const P=(x,y,z)=>side(s,x,y,z);
        const lo=(z,offset=.008)=>P(sill+offset,B+.021,z);
        const hi=(z,offset=.008)=>P(roofWidth+offset,top,z);
        quad(lo(cap-.093),lo(cap-.183),hi(roofFront-.182),hi(roofFront-.075),roofColor);
        rod([s*(sill-.018),B+.02,cap-.049],[s*(roofWidth-.037),top,roofFront-.042],.032,roofColor);
        const post=thar?-.47:-.285;
        quad(lo(post-.065),lo(post+.065),hi(post+.053),hi(post-.063),trim);
        quad(lo(rearBase+.072),lo(rearBase+(thar?.226:.292)),hi(roofTail+.245),hi(roofTail+.04),roofColor);
        rod([s*(sill-.025),B+.026,rearBase+.042],[s*(roofWidth-.038),top,roofTail+.042],thar?.062:.057,roofColor);
        if(!thar){
          quad(lo(-1.132),lo(-1.049),hi(-.88),hi(-.983),trim);
          if(fort)quad(lo(rearBase+.28),lo(-.96),P(sill-.006,B+.113,-1.15),P(sill-.033,B+.235,rearBase+.33),paint);
          rod([s*sill,B+.026,cap-.065],[s*sill,B+.026,rearBase+.109],.014,silver);
          if(large){
            box(s*(roofWidth-.083),H,roofTail*.44,.045,.046,-roofTail+.01,chrome);
            for(const z of [roofTail+.149,roofFront-.19])box(s*(roofWidth-.083),H-.022,z,.063,.072,.169,trim);
          }
        }
        box(s*(A+.005),.296,0,.105,.083,ax*1.46,plastic);
        if(!creta)box(s*(A+.049),.269,0,.118,.041,ax*1.48,silver);
        for(const z of (thar?[post]:[post,-1.064])){
          box(s*(A-.004),B-.353,z,.013,.532,.015,trim);
          box(s*(A+.003),B-.177,z+.164,.042,.038,.185,thar?trim:chrome);
        }
        if(thar)for(const h of [.55,.862])box(s*A,h,.623,.045,.083,.135,trim);
        box(s*(A-.006),B-.341,.735,.014,.54,.013,trim);
        box(s*(A-.049),B+.029,.715,.19,.07,.125,trim);
        box(s*(A+.095),B+.108,.703,.224,.128,.162,trim);
        box(s*(A+.1),B+.104,.634,.183,.087,.036,silver);
        box(s*(A+.094),B+.133,.766,.215,.079,.066,paint);
        if(large){
          rod([s*.467,B+.021,cap],[s*.58,B+.014,L-.237],.015,paint);
          rod([s*.53,B+.038,cap],[s*.031,B+.048,cap-.006],.012,dark);
        }
        for(const z of [-ax,ax]){
          // Moulded arch with a dark wheel well recessed inside the outer lip.
          const edge=thar?A+.053:A+.021, hole=r+.036, lip=thar?.107:.063;
          const arch=(a,rad,x)=>P(x,r+rad*Math.sin(a),z+rad*Math.cos(a));
          const steps=large?22:10;
          for(let i=0;i<steps;i++){
            const a=i*PI/steps,b=(i+1)*PI/steps;
            quad(arch(a,hole,edge),arch(b,hole,edge),arch(b,hole+lip,A-.008),arch(a,hole+lip,A-.008),thar?plastic:trim);
            quad(arch(a,hole,edge),arch(b,hole,edge),arch(b,hole,axle),arch(a,hole,axle),dark);
            tri(P(A+.001,r,z),arch(a,hole,A+.001),arch(b,hole,A+.001),dark);
          }
          wheel(s*axle,z,r,tyre);
        }
      }
      // Hatch, rear glass and roof spoiler.
      const rear=R+.006;
      slab(0,B-.019,rear,2*sill-.096,.041,trim);
      if(thar){
        for(let i=1;i<6;i++)slab(0,B+.085*i,rearBase-.009+.003*i,1.359,.005,0x243641,.006);
        rod([.056,1.221,rearBase-.015],[-.479,1.277,rearBase-.007],.014,trim);
        for(const x of [-.57,-.28,0,.28,.57])box(x,H-.011,-.64,.042,.026,1.72,plastic);
      }
      if(!thar){
        box(0,H-.08,roofTail-.091,2*roofWidth+.095,.057,.244,roofColor);
        slab(0,H-.112,roofTail-.212,.454,.034,lights);
        if(large){
          const span=top-B;
          for(let i=1;i<7;i++){
            const f=i/8,y=B+.05+f*(span-.05),z=rearBase+(roofTail-rearBase)*f-.009;
            slab(0,y,z,1.29-.15*f,.005,0x243641,.009);
          }
          rod([.12,B+.086,rearBase-.013],[-.39,B+.14,rearBase-.006],.016,trim);
          box(0,H+.009,roofTail+.462,.058,.068,.12,trim);
        }
      }
      const plate=(x,y,z,w)=>{
        slab(x,y,z,w+.057,.15,dark,.022);slab(x,y,z-.017,w,.112,0xd9e4e5,.016);
        if(large){
          const marks=['65655','34751','65644','00000','75557','11111'];
          for(let i=0;i<marks.length;i++)for(let row=0;row<5;row++)for(let col=0;col<3;col++)
            if((+marks[i][row])&(4>>col))slab(x+(i-2.5)*.053+(col-1)*.011,y+.023-row*.0115,z-.028,.0111,.0117,0x19212c,.008);
        }
      };
      if(creta){
        slab(0,.939,rear,1.57,.152,trim,.054);
        slab(0,.964,rear-.033,1.576,.03,lights);
        slab(0,.872,rear-.026,1.292,.015,silver);
        for(const s of [-1,1]){
          slab(s*.726,.946,rear-.035,.169,.059,lights);
          slab(s*.8,.877,rear-.016,.047,.18,lights,.063);
          slab(s*.733,.796,rear-.017,.157,.036,lights,.051);
          slab(s*.691,.899,rear-.042,.113,.024,white);
          slab(s*.732,.422,R-.034,.151,.054,lens);
          box(s*.435,.305,R-.015,.117,.141,.086,chrome);
        }
        slab(0,.256,R-.026,1.05,.093,chrome,.066);
        slab(0,.365,R-.026,.895,.085,dark,.058);
        plate(0,.53,R-.029,.444);
      }else if(fort){
        slab(0,.974,rear-.008,1.31,.093,chrome,.035);
        slab(0,.92,rear-.023,1.17,.038,trim);
        for(const s of [-1,1]){
          const z=R-.053;
          quad(point(s*.368,.991,z),point(s*.84,1.098,z+.045),
            point(s*.86,.907,z+.045),point(s*.416,.902,z),lens);
          for(let i=0;i<2;i++)rod([s*.463,.973-.044*i,z-.007],[s*.833,1.048-.068*i,z+.009],.018,lights);
          slab(s*.686,.936,z+.008,.228,.028,white);
          slab(s*.766,.506,R-.021,.214,.087,trim,.049);
          slab(s*.766,.513,R-.049,.153,.037,lens);
          slab(s*.52,.291,R-.036,.294,.046,chrome,.046);
          if(large)rod([s*.567,.264,R+.063],[s*.567,.253,R-.065],.053,silver);
        }
        plate(0,.735,R-.007,.481);
        slab(0,.35,R-.033,.889,.117,plastic,.045);
      }else{
        // Hard top, tailgate-mounted spare and vertical lamps.
        slab(0,H-.112,roofTail-.051,.389,.044,lights);
        slab(0,1.164,R-.018,1.58,.079,trim,.044);
        for(const s of [-1,1]){
          slab(s*.713,.798,R-.007,.224,.311,trim,.064);
          slab(s*.713,.803,R-.043,.191,.272,lens);
          for(const h of [.708,.89])slab(s*.713,h,R-.059,.149,.039,lights);
          for(const u of [-1,1])slab(s*.713+u*.063,.799,R-.058,.023,.191,lights);
          slab(s*.713,.800,R-.061,.088,.052,white);
          slab(s*.701,.39,R-.055,.318,.117,plastic,.063);
          slab(s*.703,.395,R-.09,.123,.038,lens);
          slab(s*.538,1.657,rearBase-.016,.128,.055,trim);
        }
        plate(-.519,.499,R-.096,.381);
        const cy=.954;
        disc(0,cy,R,.37,.212,tire);disc(0,cy,R-.209,.325,.02,trim);
        disc(0,cy,R-.23,.23,.017,plastic);disc(0,cy,R-.248,.197,.007,dark);
        for(let j=0;j<(large?32:16);j++){
          const a=2*PI*j/(large?32:16),sn=Math.sin(a),cs=Math.cos(a);
          rod([.36*cs,cy+.36*sn,R-.024],[.36*cs,cy+.36*sn,R-.198],.028,0x202328);
        }
        for(let j=0;j<5;j++){
          const a=2*PI*j/5;
          for(const t of [-.12,.12])rod([0,cy,R-.269],[.211*Math.cos(a+t),cy+.211*Math.sin(a+t),R-.269],.016,silver);
        }
        disc(0,cy,R-.264,.073,.02,plastic);
      }
      // Distinct grilles, headlamps and running lights in the garage and rear view.
      slab(0,B-.234,L-.007,thar?.91:fort?1.18:1.45,.296,trim,.052);
      slab(0,.456,L+.009,1.29,.12,dark,.042);
      if(thar){
        for(let j=-3;j<=3;j++){
          slab(j*.106,.894,L+.024,.065,.252,paint);
          slab(j*.106,.894,L+.035,.044,.212,0x07090c);
        }
      }else{
        for(let j=0;j<4;j++)slab(0,B-.139-j*.066,L+.021,1.35-.1*j,.021,fort?chrome:plastic);
        if(creta)slab(0,B-.102,L+.026,1.437,.024,shine);
      }
      for(const s of [-1,1]){
        if(thar){
          for(const [radius,col,z] of [[.167,trim,.017],[.128,alloy,.047],[.102,shine,.062]])
            disc(s*.564,.913,L+z,radius,.009,col);
          slab(s*.792,.761,L-.014,.126,.083,0xffb03a);
        }else{
          slab(s*.672,B-.192,L+.014,.324,.127,plastic,.042);
          slab(s*.689,B-.16,L+.044,.296,.037,shine);
          if(creta){
            slab(s*.819,.821,L+.027,.046,.232,shine);
            slab(s*.716,.673,L+.019,.139,.119,white);
          }else{
            slab(s*.646,B-.214,L+.049,.079,.062,white);
            slab(s*.694,.599,L+.017,.167,.072,silver);
          }
        }
      }
      if(large&&!thar){
        // Spaced metal letters on the tailgate.
        const font={A:'25755',C:'34443',E:'74747',F:'74744',N:'55775',O:'25552',R:'65655',T:'72222',U:'55557'};
        const word=model.badge,y=fort?.98:.716,z=fort?R-.038:R-.002;
        for(let i=0;i<word.length;i++)for(let row=0;row<5;row++)for(let col=0;col<3;col++)
          if((+font[word[i]][row])&(4>>col))slab((i-(word.length-1)*.5)*.077+(col-1)*.012,
            y+(.024-row*.012),z,.0124,.0124,fort?trim:alloy,.008);
      }
    }
    if(suv){
      sportUtility(suv);
      if(mesh)return new Float32Array(mesh);
      ctx.putImageData(im,0,0);
      return canvas;
    }else if(!bike){
      box(0,.106,-.05,1.71,.096,3.78,carbon);
      oval(0,.37,.1,.385,.33,1.76,paint);
      oval(0,.59,.26,.34,.18,.68,carbon);
      oval(0,.74,.37,.163,.174,.168,white);
      oval(0,.785,.36,.164,.06,.168,paint);
      body([[-1.84,0,.45,.10,.085],[-1.56,0,.485,.133,.15],[-1.08,0,.53,.15,.201],
        [-.64,0,.59,.194,.277],[-.39,0,.66,.219,.349],[-.18,0,.677,.19,.366],
        [-.03,0,.69,.145,.295],[.042,0,.71,.093,.12]],paint);
      oval(0,.94,-.207,.134,.131,.203,carbon);
      oval(0,.945,-.12,.109,.098,.172,dark);
      body([[-1.73,0,.615,.012,.012],[-1.47,0,.706,.013,.10],[-.84,0,.78,.013,.129],
        [-.45,0,.865,.015,.117],[-.17,0,.89,.021,.106]],paint);
      body([[.51,0,.476,.235,.127],[.96,0,.43,.21,.117],[1.55,0,.356,.131,.112],
        [2.16,0,.25,.113,.066],[2.38,0,.224,.081,.036]],paint);
      box(0,.14,2.25,1.94,.055,.42,carbon);
      for(let s of [-1,1]){
        wheel(s*.805,-1.63,.367,.405);wheel(s*.84,1.62,.356,.306);
        body([[-1.44,s*.241,.285,.028,.072],[-1.12,s*.33,.295,.145,.097],
          [-.78,s*.39,.339,.27,.132],[-.4,s*.47,.397,.337,.161],
          [.03,s*.51,.43,.347,.18],[.48,s*.524,.435,.36,.192],
          [.69,s*.536,.46,.32,.121],[.72,s*.531,.456,.25,.045]],paint);
        oval(s*.548,.434,.69,.263,.089,.063,carbon);
        if(large){
          for(let i=0;i<7;i++){
            const k=i/7;
            rod([s*(.395-.036*k),.614-.061*k,.36-k*.72],[s*(.605-.035*k),.615-.064*k,.31-k*.72],.011,carbon);
          }
        }
        rod([s*.18,.68,-.09],[s*.31,.82,.34],.035,carbon);
        rod([s*.31,.82,.34],[0,.80,.74],.03,carbon);
        rod([s*.25,.54,.55],[s*.67,.66,.56],.018,carbon);
        box(s*.675,.68,.56,.18,.072,.113,paint);
        box(s*.675,.68,.495,.146,.045,.017,silver);
        for(let z of [-1.63,1.62])for(let h of [.22,.47]){
          const attach=z>0?.048:.14;
          rod([s*attach,z>0?.37+(h-.35)*.55:h,z-.27],[s*.78,.35,z],.027,carbon);
          rod([s*attach,z>0?.315+(h-.35)*.45:h,z+.33],[s*.78,.35,z],.022,carbon);
        }
        box(s*.104,.549,-1.954,.038,.68,.133,carbon);
        box(s*.611,.811,-1.984,.043,.37,.408,paint);
        box(s*.60,.827,-1.983,.039,.32,.418,carbon);
        box(s*.48,.45,-1.89,.044,.24,.13,carbon);
        box(s*.483,.47,-1.968,.019,.14,.01,0xec2920);
        box(s*.38,.135,-1.92,.25,.033,.46,carbon);
        rod([s*.117,.333,-1.59],[s*.057,.57,-1.957],.026,silver);
      }
      box(0,.41,-1.969,1.08,.07,.31,carbon);
      box(0,.245,-1.965,.198,.313,.30,carbon);
      box(0,.181,-2.08,1.12,.042,.176,carbon);
      for(let k=-5;k<=5;k++)box(.106*k,.128,-2.09,.018,.135,.25,carbon);
      rod([0,.55,-1.80],[0,.56,-2.09],.086,silver);
      rod([0,.55,-1.81],[0,.56,-2.097],.064,dark);
      // Curved main plane, two upper flaps, DRS actuator and carbon end fences.
      box(0,.86,-2.054,1.205,.172,.222,mesh?-2:carbon);
      box(0,.967,-2.053,1.23,.033,.227,paint);
      box(0,.736,-1.975,1.20,.042,.38,carbon);
      box(0,.751,-2.16,1.21,.017,.026,silver);
      box(0,.955,-1.94,.07,.087,.24,carbon);
      if(large)for(let s of [-1,1]){
        box(s*.619,.876,-2.166,.046,.255,.048,paint);
        box(s*.606,.75,-2.2,.019,.126,.008,0xec2920);
        for(let j=0;j<5;j++)box(s*.621,.692+j*.043,-2.194,.031,.013,.016,carbon);
        box(s*.83,.148,-1.17,.062,.12,.42,carbon);
        rod([s*.21,.48,-1.68],[s*.68,.38,-1.82],.014,silver);
        box(s*.736,.186,2.138,.501,.028,.395,paint);
        box(s*.736,.252,2.009,.498,.026,.164,carbon);
        box(s*.734,.302,1.968,.515,.025,.121,paint);
      }
    }else{
      wheel(0,-.63,.322,.218);wheel(0,.78,.301,.134);
      oval(0,.53,.32,.293,.32,.69,paint);
      oval(0,.723,.34,.306,.153,.46,carbon);
      oval(0,.861,.41,.237,.205,.40,paint);
      oval(0,.946,.71,.235,.242,.252,0x385268);
      for(let s of [-1,1]){
        rod([s*.132,.297,-.61],[s*.13,.49,.036],.051,silver);
        rod([s*.181,.467,-.21],[s*.266,.494,-.32],.044,carbon);
        // Folded boots, calves and thighs, shoulders and arms of the tucked rider.
        rod([s*.208,.455,-.258],[s*.25,.481,-.09],.068,dark);
        rod([s*.21,.502,-.226],[s*.284,.622,.10],.092,carbon);
        rod([s*.28,.62,.125],[s*.125,.882,-.21],.117,paint);
        oval(s*.252,.656,.051,.105,.133,.139,dark);
        oval(s*.21,.53,-.211,.073,.047,.079,white);
        rod([s*.165,1.085,.183],[s*.347,.869,.149],.093,paint);
        rod([s*.349,.863,.155],[s*.328,.883,.56],.073,carbon);
        oval(s*.333,.874,.188,.093,.081,.108,white);
        oval(s*.316,.903,.539,.072,.071,.092,dark);
        rod([s*.188,.892,.534],[s*.39,.9,.512],.029,carbon);
        rod([s*.24,.46,-.05],[s*.202,.626,-.678],.072,carbon);
        rod([s*.203,.626,-.66],[s*.202,.632,-.698],.063,silver);
        rod([s*.202,.63,-.676],[s*.202,.632,-.706],.049,dark);
      }
      oval(0,.873,-.155,.214,.162,.209,carbon);
      oval(0,1.007,.129,.237,.187,.376,paint);
      oval(0,1.085,.006,.172,.156,.294,carbon);
      oval(0,1.10,.003,.158,.135,.304,paint);
      oval(0,1.226,.354,.168,.175,.188,white);
      oval(0,1.298,.353,.159,.063,.176,paint);
      oval(0,1.251,.346,.177,.044,.193,carbon);
      oval(0,1.355,.34,.085,.048,.138,paint);
      oval(0,.753,-.447,.188,.11,.362,carbon);
      body([[-.903,0,.772,.083,.018],[-.829,0,.785,.148,.054],[-.686,0,.796,.17,.085],
        [-.52,0,.786,.198,.082],[-.36,0,.781,.19,.078],[-.13,0,.729,.132,.025]],paint);
      if(mesh){
        oval(0,1.11,-.266,.116,.088,.03,-3);
        for(let s of [-1,1]){
          rod([s*.158,1.15,.129],[s*.243,1.039,.165],.053,white);
          rod([s*.242,1.037,.151],[s*.299,.953,.133],.05,carbon);
          oval(s*.217,.555,-.23,.058,.12,.07,paint);
          box(s*.28,.768,.55,.161,.022,.212,carbon);
          rod([s*.118,.45,-.405],[s*.118,.474,-.657],.012,0xd09d5a);
        }
      }
    }
    if(mesh){
      if(!bike){
        box(0,.25,-2.13,.076,.147,.02,0xec2920);
        oval(0,.56,-2.102,.065,.065,.007,dark);
        oval(0,.777,.422,.159,.075,.144,0x141d28);
        for(let s of [-1,1]){
          rod([s*.08,.68,-.27],[s*.045,.28,-1.68],.038,white);
          box(s*.72,.197,2.14,.478,.037,.28,paint);
          box(s*.936,.229,2.21,.038,.195,.465,paint);
          box(s*.61,.14,-.20,.52,.027,2.31,paint);
          rod([s*.182,.659,.355],[s*.169,.698,.59],.056,paint);
        }
      }else{
        box(0,.779,-.893,.145,.022,.027,0xec2920);
        for(let s of [-1,1]){
          oval(s*.203,.632,-.71,.051,.054,.009,dark);
          rod([s*.11, .3,.78],[s*.115,.899,.532],.027,0xb5925d);
        }
      }
      return new Float32Array(mesh);
    }
    ctx.putImageData(im,0,0);
    function decal(x,y,z,text,size,col){
      const [u,v]=point(x,y,z);
      ctx.fillStyle=col;ctx.font='italic bold '+(size*f)+'px Arial';ctx.textAlign='center';ctx.fillText(text,u,v);
    }
    function port(x,y,z,r){
      const [u,v]=point(x,y,z);
      ctx.fillStyle='#a1a6af';ctx.beginPath();ctx.arc(u,v,r*f,0,PI*2);ctx.fill();
      ctx.fillStyle='#10131b';ctx.beginPath();ctx.arc(u,v,r*f*.82,0,PI*2);ctx.fill();
    }
    if(bike){
      for(let s of [-1,1])port(s*.202,.632,-.705,.063);
      decal(0,1.135,-.275,'07',.100,'#fff8ee');
      decal(0,.779,-.833,'R G P',.033,'#171922');
    }else{
      port(0,.56,-2.097,.081);
      decal(0,.817,-2.15,'R A C I N G    G P',.108,'#fff8ee');
    }
    return canvas;
  }
  function draw(c,type,x,y,w,color,brake,ghost,lean,high,player){
    const bike=+type===1,suv=+type>=2;
    let key=[+type,color,+high,+player].join('');
    if(!cache.has(key)){
      if(cache.size>45)cache.clear();
      cache.set(key,bake(type,color,0,high,player));
    }
    const image=cache.get(key);
    const width=w*(bike?.573:1.237),height=width*image.height/image.width;
    c.save();c.translate(x,y);
    if(ghost)c.globalAlpha=.42;
    for(let i=0;i<3;i++){
      c.fillStyle=['#07091742','#08081356','#07081488'][i];
      c.beginPath();c.ellipse(-w*.023,-w*.035,width*(.49-.045*i),height*(.088-.014*i),0,0,Math.PI*2);c.fill();
    }
    if(bike)c.rotate(GP.clamp(lean,-1,1)*.83);
    else c.transform(1,0,-lean*.089,1,0,0);
    c.drawImage(image,-width*.5,-height*.949,width,height);
    if(suv&&brake){
      c.fillStyle='#ff4532';c.shadowColor='#ff2700';c.shadowBlur=11;
      for(let sign of [-1,1])c.fillRect(width*(sign*.262-.04),-height*(high?.309:.307),width*.08,width*.02);
    }else if(!suv&&(!bike||brake)){
      const y0=-height*(bike?.432:.103),s=width*(bike?.07:.018);
      c.fillStyle=brake?'#ff6137':'#c73019';
      if(brake){c.shadowColor='#ff2700';c.shadowBlur=12}
      c.fillRect(-s,y0,s*2,s*(bike?.39:2.45));
    }
    c.restore();
  }
  let previewKey,previewURL;
  function preview(type,color){
    const key=type+color;
    if(key!==previewKey){
      const cv=bake(type,color,2.22,false,true,null,true);
      previewURL=cv.toDataURL?.()||'';previewKey=key;
    }
    return previewURL;
  }
  return {draw,preview,mesh:(type,large)=>bake(type,'',0,false,large,[])};
})();

