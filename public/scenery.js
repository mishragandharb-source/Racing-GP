'use strict';
// Deterministic, local texture generation. All random choices are made once,
// outside the frame loop, so the same piece of scenery stays put at every speed.
const Scenery=(()=>{
  const TAU=2*Math.PI;
  function random(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }
  function make(w,h){
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;return canvas;
  }
  const palettes=[
    ['#e66a23','#228456','#7d8d48','#5a7184'],
    ['#c33227','#148e63','#668345','#769398'],
    ['#d63729','#367cbb','#668956','#6c879e'],
    ['#234789','#c53737','#849959','#8895a7'],
    ['#dd4026','#15808c','#c3a175','#bf7767'],
    ['#e1b626','#c32d25','#507337','#466967']
  ];
  function foliage(c,type){
    const rand=random(363+type);
    function line(x,y,u,v,w,color){
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
      c.strokeStyle=color;c.lineWidth=w;c.stroke();
    }
    const pine=type===2;
    if(type===3){
      for(let i=0;i<46;i++)line(113+i*.28,254-4*i,113+(i+1)*.28,250-4*i,7-i*.09,i%3?'#534635':'#907864');
      for(let j=0;j<24;j++){
        const s=j%2?1:-1,h=13+rand()*65,w=rand()*77+29;
        let x=126,y=76;
        for(let i=1;i<46;i++){
          let t=i/45,u=126+s*w*t,v=76-h*4*t*(1-t)+t*(rand()*3+24);
          line(x,y,u,v,1.9-t,'#3e4828');
          line(x,y,x+s*(5+rand()*13)*(1-t),y+7+rand()*23*(1-t),1.25+rand(),'hsl(79 34% '+(15+rand()*27)+'%)');
          x=u;y=v;
        }
      }
      return;
    }
    // Tapered branch skeletons. Clusters have dark interiors and small
    // highlights only on the sun-facing edges, with gaps through the crown.
    const leafColors=Array.from({length:64},(_,k)=>{
      const rgb=pine?[9+k*.91,19+k*1.59,20+k*.86]:
        type===1?[14+k*1.34,18+k*1.71,12+k*.91]:[21+k*1.73,28+k*1.75,15+k*.76];
      return 'rgb('+rgb.map(Math.round).join(',')+')';
    });
    function tuft(x,y,r,brightness){
      const clusters=pine?8:15;
      for(let i=0;i<clusters;i++){
        const a=rand()*TAU,d=Math.sqrt(rand())*r,u=x+Math.cos(a)*d,v=y+Math.sin(a)*d*.69;
        const shade=brightness+rand()*13+6*(y-v)/r;
        const rr=r*(.21+rand()*.36);
        c.fillStyle=leafColors[Math.max(0,Math.floor(shade*.38))];
        c.beginPath();c.ellipse(u,v,rr,rr*.63,rand()-.5,0,TAU);c.fill();
        for(let j=0;j<32;j++){
          const angle=rand()*TAU,t=rand()**.43,dx=Math.cos(angle)*t,dy=Math.sin(angle)*t;
          const k=shade+rand()*16-12-12*dy+7*dx;
          c.fillStyle=leafColors[Math.max(0,Math.min(63,k|0))];
          c.fillRect(u+dx*rr*1.39,v+dy*rr,rand()*2.6+.8,.65+rand()*1.64);
        }
      }
    }
    const leaves=[];
    line(128,257,125,35,pine?5:7,'#392f25');
    line(130,257,126,35,1.8,'#79694b');
    if(pine){
      for(let i=0;i<73;i++){
        const y=214-i*2.77,w=(.21+rand()*.79)*(y*.29+4),s=i%2?1:-1;
        line(126,y-8,126+w*s,y+5,1.9,'#302c21');
        for(let j=0;j<4;j++)leaves.push([126+s*w*j/3,y+(j-1)*4+rand()*4,4+w*.2,8+rand()*13+(215-y)*.047]);
      }
    }else{
      for(let i=0;i<31;i++){
        const a=i*2.399,rad=rand()**.39;
        const x=126+Math.cos(a)*rad*(type?63:89),y=105+Math.sin(a)*rad*(type?75:55);
        let bx=126,by=209-rand()*68;
        for(let j=1;j<5;j++){
          let ex=126+(x-126)*j/4+rand()*8-4,ey=by+(y-by)/(5-j);
          line(bx,by,ex,ey,4.2-j*.78,'#443c2b');
          bx=ex;by=ey;
          if(j>1)leaves.push([bx+rand()*16-8,by-5,9+rand()*14,8+rand()*14+(152-by)*.127]);
        }
        leaves.push([x+rand()*9,y-9,10+rand()*10,17+rand()*11+(144-y)*.11]);
      }
    }
    leaves.sort((a,b)=>b[1]-a[1]);
    for(const leaf of leaves)tuft(...leaf);
  }
  // The top half of each circuit's signage sheet is reserved for its gantry.
  function signs(id){
    const a=make(2048,512),c=a.getContext('2d');
    const words=['BUDDH INTERNATIONAL CIRCUIT','MONZA','CIRCUIT GILLES VILLENEUVE','SILVERSTONE','BAHRAIN','SPA-FRANCORCHAMPS'];
    const stripes=[['#ff822a','#f1efe7','#17875e'],['#229563','#ffffff','#e22e22'],['#e33535','#ffffff','#e33535'],
      ['#3263ba','#f5f5f5','#e33535'],['#eeeeef','#bd2e2f','#d92b28'],['#22252a','#ffcd28','#e33535']][id];
    const grad=c.createLinearGradient(0,0,0,256);
    grad.addColorStop(0,'#29384c');grad.addColorStop(1,'#0e1828');c.fillStyle=grad;c.fillRect(0,0,2048,256);
    function title(txt,x,y,px,width,color='#fffef7'){
      c.fillStyle=color;c.textAlign='center';c.font='italic bold '+px+'px Arial';c.fillText(txt,x,y,width);
    }
    for(const s of [1,-1]){
      c.save();if(s<0){c.translate(2048,0);c.scale(-1,1)}
      for(let i=0;i<3;i++){
        const x=i*91-16;
        c.beginPath();c.moveTo(x,0);c.lineTo(x+86,0);c.lineTo(x+4,256);c.lineTo(x-82,256);
        c.fillStyle=stripes[i];c.fill();
      }
      c.restore();
    }
    title(words[id],1024,178,151,1490);
    c.fillStyle='#cdd8dd';c.fillRect(0,256,2048,256);
    for(let i=0;i<4;i++){
      const x=i*512;
      c.fillStyle=['#202836','#db4529','#f2f1e9','#0f544d'][i];c.fillRect(x,256,512,256);
      title(['APEX','VECTOR','ORBIT','VAYU'][i],x+256,433,117,436,i===2?'#191f2d':'#fffdfa');
    }
    return a;
  }
  function atlas(){
    const a=make(1024,1024),c=a.getContext('2d'),rand=random(44);
    for(let k=0;k<4;k++){
      c.save();c.translate(256*k,0);c.beginPath();c.rect(4,4,248,252);c.clip();foliage(c,k);c.restore();
    }
    function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
    function label(str,x,y,size,color){
      c.fillStyle=color;c.font='italic bold '+size+'px Arial';c.textAlign='center';c.fillText(str,x,y);
    }
    for(let k=0;k<2;k++){
      const y=256+k*256;
      rect(0,y,1024,256,k?'#132337':'#e9e7df');
      rect(0,y+7,1024,7,k?'#f96629':'#c3c6c7');
      rect(0,y+235,1024,13,k?'#e94624':'#b8bec4');
      const col=k?'#faf7ec':'#102538';
      for(let i=0;i<3;i++){
        c.fillStyle=i===0?col:'#ff4827';c.beginPath();
        let x=123+i*43;c.moveTo(x,y+64);c.lineTo(x+33,y+64);c.lineTo(x-17,y+183);c.lineTo(x-50,y+183);c.fill();
      }
      label('RACING',480,y+183,150,col);label('GP',865,y+183,150,'#fc4d25');
    }
    // Paint the two grandstand banks once. Vary seats, caps, silhouettes
    // and shirt colours per spectator without extra draw calls per frame.
    c.clearRect(0,768,256,256);
    const shirts=['#eb4936','#f8f2e2','#214885','#aac2d2','#f7be3b','#203443','#889a9f','#397568','#b82820'];
    const skin=['#e6b493','#b87a5a','#825640','#664637','#f4ceab'];
    for(let row=0;row<16;row++){
      let y=770+row*16;
      for(let col=0;col<34;col++){
        const u=col*7.5+rand()*1.8+(row%2)*2,v=y+rand()*2.45;
        if(rand()<.09)continue;
        const tone=skin[Math.floor(rand()*skin.length)];
        const shirt=shirts[Math.floor(rand()*shirts.length)];
        rect(u,v+3,6,9,shirt);
        rect(u+.3,v+11,2.2,3,'#222c39');
        rect(u+3.2,v+11,2.2,3,'#263241');
        rect(u+.5,v+4,1.2,6,'#ffffff35');
        rect(u+4,v+4,2,7,'#00000046');
        rect(u+1.4,v,3.2,3.7,tone);
        rect(u+3.7,v+1,1,2.3,'#3419095a');
        rect(u+1,v-1,4.1,2,rand()>.68?shirt:'#221e21');
        rect(u-.8,v+4,1.1,4,tone);
        if(rand()<.14)rect(u+5.5,v-1.8,1.4,9,tone);
        rect(u,v+11,6,1,'#1823336f');
      }
    }
    rect(256,768,256,256,'#899299');
    for(let k=0;k<3;k++){
      const y=768+k*86;
      rect(256,y,256,75,k<2?'#304655':'#192733');
      for(let j=0;j<6;j++){
        const x=256+j*43;
        rect(x,y+6,40,32,k<2?'#5b7b93':'#34404a');
        rect(x,y,3,76,'#a4aeb5');
        rect(x+7,y+6,22,2,'#ffecbc');
      }
      rect(256,y+74,256,11,'#d8d7d2');
      rect(256,y+75,256,4,'#485565');
    }
    for(let i=0;i<3;i++){
      rect(512,768+i*85,256,85,'#f4f2e9');
      label([150,100,50][i],640,837+i*85,76,'#141926');
    }
    rect(768,768,256,256,'#161f2a');
    c.save();c.translate(896,911);c.scale(.92,4.3);label('RACING GP',0,12,39,'#fff9ec');c.restore();
    return a;
  }
  function noise(){
    let a=make(512,512),c=a.getContext('2d'),image=c.createImageData(512,512),rand=random(556);
    for(let i=0;i<image.data.length;i+=4){
      image.data[i]=rand()*256;image.data[i+1]=rand()*256;image.data[i+2]=rand()*256;image.data[i+3]=255;
    }
    c.putImageData(image,0,0);return a;
  }
  function horizon(id){
    const w=4096,h=512,a=make(w,h),c=a.getContext('2d'),rand=random(15+id),desert=id===4;
    const grad=c.createLinearGradient(0,0,0,h);
    const hues=desert?['#394d81','#b98891','#ffc383','#ffe2ab']:['#184577','#4478ae','#a6c2d9','#f6e9d4'];
    hues.forEach((col,i)=>grad.addColorStop([0,.45,.79,1][i],col));
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    for(let i=0;i<112;i++){
      let u=rand()*w,v=rand()*390+28,width=rand()*160+31;
      for(let j=0;j<24;j++){
        const x=u+(rand()-.5)*width*1.75,y=v-rand()*width*.19,r=width*(.12+rand()*.31);
        for(let k of [0,x<w/2?w:-w]){
          if(x+k+r<0||x+k-r>w)continue;
          c.save();c.translate(x+k,y);c.scale(1,.58);
          const g=c.createRadialGradient(0,0,0,0,0,r);
          g.addColorStop(0,'rgba(254,250,238,.195)');g.addColorStop(.57,'rgba(243,245,250,.108)');g.addColorStop(.85,'rgba(220,227,241,.046)');g.addColorStop(1,'rgba(255,255,255,0)');
          c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
        }
      }
    }
    for(let k=0;k<4;k++){
      c.fillStyle=desert?['#d39073','#be7d6c','#925f62','#745058'][k]:
        ['#a4bbc7','#889fa9','#698993','#466c6b'][k];
      c.beginPath();c.moveTo(0,h);
      for(let i=0;i<=w;i+=2){
        const t=TAU*i/w+k*57;
        const noise=(rand()-.5)*4+16*Math.sin(t*6)+15*Math.sin(t*17)+6*Math.sin(t*37)+3*Math.cos(t*123)+2*Math.sin(t*313);
        const peak=(68+noise)*(1-k*.195)*[.39,.76,.52,.43,.66,1.27][id];
        c.lineTo(i,h-peak);
      }
      c.lineTo(w,h);c.fill();
    }
    if(id===0||id===2||desert)for(let i=0;i<260;i++){
      const x=rand()*w,sz=rand()*20+5,y=h-8-rand()*rand()*(id===0?36:66);
      c.fillStyle=desert?'#815b60':'#8697a3';c.fillRect(x,y,sz,h-y);
      c.fillStyle='#ffe1bb55';c.fillRect(x,y,sz*.24,h-y);
      c.fillStyle='#20385444';for(let j=y+4;j<h;j+=5)c.fillRect(x+sz*.3,j,sz*.7,2);
    }
    if(!desert){
      for(let x=0;x<w;x++){
        const h0=9+Math.sin(x*TAU/128)*5+rand()*8;
        c.fillStyle='#435c52';c.fillRect(x,h-h0,1,h0);
      }
    }
    return a;
  }
  const suns=[[.55,.656,.584],[-.81,.60,.45],[.59,.74,-.45],[-.3,.64,-.67],[.7,.327,-.59],[.48,.61,-.72]].map(d=>{
    const n=Math.hypot(...d);return d.map(v=>v/n);
  });
  const sun=id=>suns[id];
  let sheet;
  return {sun,signs,random,noise,horizon,palettes,atlas:()=>sheet??=atlas()};
})();
