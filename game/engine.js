// DUSK RUNNER — pure-JS software-rendered flight game. No libraries, no network.
// Same renderer runs in the browser (putImageData) and in Node (PNG screenshots),
// so screenshots are genuine renders of this exact code.
(function (root) {
'use strict';
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const C=(r,g,b)=>[clamp(r,0,255)|0,clamp(g,0,255)|0,clamp(b,0,255)|0];
const mix=(a,b,t)=>C(lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t));
const pack=c=>(255<<24)|(c[2]<<16)|(c[1]<<8)|c[0];

// ---------- framebuffer ----------
function FB(w,h){this.w=w;this.h=h;this.px=new Uint32Array(w*h);}
FB.prototype.fill=function(c){this.px.fill(pack(c));};
FB.prototype.set=function(x,y,c){x|=0;y|=0;if(x>=0&&y>=0&&x<this.w&&y<this.h)this.px[y*this.w+x]=pack(c);};
FB.prototype.blend=function(x,y,c,a){x|=0;y|=0;if(x<0||y<0||x>=this.w||y>=this.h)return;
  const i=y*this.w+x,p=this.px[i];
  const r=(p&255)+ (c[0]-(p&255))*a, g=((p>>8)&255)+(c[1]-((p>>8)&255))*a, b=((p>>16)&255)+(c[2]-((p>>16)&255))*a;
  this.px[i]=(255<<24)|((b|0)<<16)|((g|0)<<8)|(r|0);};
FB.prototype.rect=function(x,y,w,h,c,a){x|=0;y|=0;w|=0;h|=0;
  for(let j=Math.max(0,y);j<Math.min(this.h,y+h);j++)for(let i=Math.max(0,x);i<Math.min(this.w,x+w);i++)
    a===undefined?this.px[j*this.w+i]=pack(c):this.blend(i,j,c,a);};
FB.prototype.poly=function(pts,c,a){ // scanline fill
  let minY=1e9,maxY=-1e9;for(const p of pts){minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);}
  minY=Math.max(0,Math.floor(minY));maxY=Math.min(this.h-1,Math.ceil(maxY));
  const pc=pack(c);
  for(let y=minY;y<=maxY;y++){const xs=[];
    for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length];
      if((p[1]<=y&&q[1]>y)||(q[1]<=y&&p[1]>y))xs.push(p[0]+(y-p[1])/(q[1]-p[1])*(q[0]-p[0]));}
    xs.sort((m,n)=>m-n);
    for(let k=0;k+1<xs.length;k+=2){const x0=Math.max(0,Math.ceil(xs[k])),x1=Math.min(this.w-1,Math.floor(xs[k+1]));
      if(a===undefined){for(let x=x0;x<=x1;x++)this.px[y*this.w+x]=pc;}
      else for(let x=x0;x<=x1;x++)this.blend(x,y,c,a);}}};
FB.prototype.line=function(x0,y0,x1,y1,c,a,w){const d=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);
  for(let i=0;i<=d;i++){const x=lerp(x0,x1,i/d),y=lerp(y0,y1,i/d);
    if(w&&w>1)this.rect(x-w/2,y-w/2,w,w,c,a);else a===undefined?this.set(x,y,c):this.blend(x,y,c,a);}};
FB.prototype.circle=function(cx,cy,r,c,a,fill){const r2=r*r;
  for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++){
    const d=(x-cx)*(x-cx)+(y-cy)*(y-cy);
    if(fill?d<=r2:(d<=r2&&d>=(r-1.6)*(r-1.6)))a===undefined?this.set(x,y,c):this.blend(x,y,c,a);}};

// ---------- 3x5 bitmap font ----------
const FONT={A:'010101111101101',B:'110101110101110',C:'011100100100011',D:'110101101101110',
E:'111100110100111',F:'111100110100100',G:'011100101101011',H:'101101111101101',I:'111010010010111',
J:'001001001101010',K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'101111111111101',
O:'010101101101010',P:'110101110100100',Q:'010101101110011',R:'110101110101101',S:'011100010001110',
T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',
Y:'101101010010010',Z:'111001010100111','0':'111101101101111','1':'010110010010111','2':'110001010100111',
'3':'110001010001110','4':'101101111001001','5':'111100110001110','6':'011100110101010','7':'111001010010010',
'8':'010101010101010','9':'010101011001110','.':'000000000000010',':':'000010000010000','-':'000000111000000',
'/':'001001010100100','+':'000010111010000','%':'101001010100101','(':'001010010010001',')':'100010010010100',
'!':'010010010000010',' ':'000000000000000','>':'100010001010100','<':'001010100010001','=':'000111000111000'};
FB.prototype.text=function(s,x,y,scale,c,a){s=String(s).toUpperCase();let cx=x;
  for(const ch of s){const g=FONT[ch]||FONT[' '];
    for(let r=0;r<5;r++)for(let col=0;col<3;col++)if(g[r*3+col]==='1')
      this.rect(cx+col*scale,y+r*scale,scale,scale,c,a);
    cx+=4*scale;}return cx-x;};
FB.prototype.textC=function(s,cx,y,scale,c,a){const w=String(s).length*4*scale-scale;this.text(s,cx-w/2,y,scale,c,a);};

// ---------- terrain ----------
function hash(x,z){let n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);}
function vnoise(x,z){const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi;
  const u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf);
  return lerp(lerp(hash(xi,zi),hash(xi+1,zi),u),lerp(hash(xi,zi+1),hash(xi+1,zi+1),u),v);}
function fbm(x,z){return vnoise(x,z)*0.55+vnoise(x*2.1,z*2.1)*0.28+vnoise(x*4.3,z*4.3)*0.17;}
const RUNWAY={x:0,z0:-260,z1:340,h:14};
function groundH(x,z){
  let h=fbm(x*0.0016+7,z*0.0016+3)*265-40;
  const ridge=Math.abs(fbm(x*0.0007+20,z*0.0007)-0.5)*2;
  h+=Math.pow(1-ridge,3)*185;                       // mountain ridges
  const riverX=Math.sin(z*0.0011)*420+650;          // river valley to the east
  const rd=Math.abs(x-riverX); if(rd<190)h=lerp(6,h,clamp(rd/190,0,1));
  const dx=Math.abs(x-RUNWAY.x);                    // flatten runway plateau
  if(dx<420&&z>RUNWAY.z0-1100&&z<RUNWAY.z1+500){
    const t=clamp(Math.min((420-dx)/260,(z-(RUNWAY.z0-1100))/700,((RUNWAY.z1+500)-z)/400),0,1);
    h=lerp(h,RUNWAY.h,clamp(t,0,1));}
  return h;}
const WATER=9;

// ---------- game state ----------
function newGame(){return{
  state:'menu', t:0,
  pos:[0,320,-1500], heading:0, pitch:0, roll:0, speed:62, throttle:0.62,
  rings:[ [0,300,-700],[260,340,100],[-320,420,950],[180,380,1900],[-140,330,2850],[60,300,3750] ]
    .map(p=>({p,got:false})),
  msg:'', msgT:0, cockpit:false, score:0};}
function reset(g){Object.assign(g,newGame());g.state='fly';}
function update(g,dt,inp){
  g.t+=dt; if(g.msgT>0)g.msgT-=dt;
  if(g.state==='menu'){g.heading=Math.sin(g.t*0.05)*0.5;g.pos=[Math.sin(g.t*0.05)*300,380,-900+Math.cos(g.t*0.03)*200];
    g.roll=Math.sin(g.t*0.11)*0.25;g.pitch=Math.sin(g.t*0.07)*0.05;return;}
  if(g.state!=='fly')return;
  const rollT=clamp((inp.left?-0.85:0)+(inp.right?0.85:0)+(inp.mouseX||0),-1,1);
  const pitchT=clamp((inp.up?0.42:0)+(inp.down?-0.42:0)+(inp.mouseY||0),-0.55,0.55);
  g.roll=lerp(g.roll,rollT,dt*3.2); g.pitch=lerp(g.pitch,pitchT,dt*2.6);
  if(inp.throttleUp)g.throttle=clamp(g.throttle+dt*0.5,0,1);
  if(inp.throttleDown)g.throttle=clamp(g.throttle-dt*0.5,0,1);
  const target=28+g.throttle*95-Math.sin(g.pitch)*38;
  g.speed=lerp(g.speed,target,dt*0.7);
  g.heading+=Math.sin(g.roll)*dt*0.55*(62/Math.max(g.speed,30));
  const cp=Math.cos(g.pitch);
  g.pos[0]+=Math.sin(g.heading)*cp*g.speed*dt;
  g.pos[2]+=Math.cos(g.heading)*cp*g.speed*dt;
  g.pos[1]+=Math.sin(g.pitch)*g.speed*dt-(g.speed<34?(34-g.speed)*dt*0.55:0);
  g.pos[1]=Math.min(g.pos[1],1400);
  for(const r of g.rings){if(r.got)continue;
    const d=Math.hypot(g.pos[0]-r.p[0],g.pos[1]-r.p[1],g.pos[2]-r.p[2]);
    if(d<85){r.got=true;g.score+=1000;g.msg='RING CLEAR  +1000';g.msgT=2.2;
      if(g.rings.every(q=>q.got)){g.msg='ALL RINGS CLEAR - LAND ON THE RUNWAY';g.msgT=4;}}}
  const gh=groundH(g.pos[0],g.pos[2]);
  const onRunway=Math.abs(g.pos[0]-RUNWAY.x)<26&&g.pos[2]>RUNWAY.z0&&g.pos[2]<RUNWAY.z1;
  if(g.pos[1]<=gh+4){
    if(onRunway&&Math.abs(g.pitch)<0.22&&Math.abs(g.roll)<0.35&&g.speed<78){
      g.state=g.rings.every(q=>q.got)?'win':'landed';g.score+=g.state==='win'?2500:400;
    }else g.state='crash';}
}

// ---------- rendering ----------
function render(fb,g){
  const W=fb.w,H=fb.h;
  // dusk sky gradient + sun glow
  const sunDir=[Math.sin(g.heading+0.55),0.10,Math.cos(g.heading+0.55)];
  for(let y=0;y<H;y++){const t=y/H;
    const c=t<0.52?mix(C(24,20,64),C(122,52,96),t/0.52):mix(C(122,52,96),C(250,138,72),(t-0.52)/0.48);
    fb.rect(0,y,W,1,c);}
  // stars up top
  for(let i=0;i<260;i++){const sx=hash(i,3)*W,sy=hash(i,7)*H*0.4;
    if(hash(i,11)>0.35)fb.blend(sx,sy,C(255,244,220),0.25+hash(i,13)*0.6);}
  // camera basis
  const camBack=g.cockpit?0:52, camUp=g.cockpit?3:15;
  const fwd=[Math.sin(g.heading)*Math.cos(g.pitch),Math.sin(g.pitch),Math.cos(g.heading)*Math.cos(g.pitch)];
  const cam=[g.pos[0]-fwd[0]*camBack,g.pos[1]-fwd[1]*camBack+camUp,g.pos[2]-fwd[2]*camBack];
  const right=[Math.cos(g.heading),0,-Math.sin(g.heading)];
  const up=[-Math.sin(g.heading)*Math.sin(g.pitch),Math.cos(g.pitch),-Math.cos(g.heading)*Math.sin(g.pitch)];
  const cr=Math.cos(g.roll),sr=Math.sin(g.roll);
  const R=[right[0]*cr+up[0]*sr,right[1]*cr+up[1]*sr,right[2]*cr+up[2]*sr];
  const U=[up[0]*cr-right[0]*sr,up[1]*cr-right[1]*sr,up[2]*cr-right[2]*sr];
  const F=fwd, focal=H*1.05;
  function proj(p){const d=[p[0]-cam[0],p[1]-cam[1],p[2]-cam[2]];
    const z=d[0]*F[0]+d[1]*F[1]+d[2]*F[2]; if(z<2)return null;
    const x=d[0]*R[0]+d[1]*R[1]+d[2]*R[2], y=d[0]*U[0]+d[1]*U[1]+d[2]*U[2];
    return [W/2+x/z*focal,H*0.54-y/z*focal,z];}
  // sun disc + glow
  const sp=proj([cam[0]+sunDir[0]*4000,cam[1]+sunDir[1]*4000,cam[2]+sunDir[2]*4000]);
  if(sp){for(let r=190;r>26;r-=14)fb.circle(sp[0],sp[1],r,C(255,150,70),0.05,true);
    fb.circle(sp[0],sp[1],34,C(255,214,150),undefined,true);
    fb.circle(sp[0],sp[1],26,C(255,240,205),undefined,true);}
  // lens flare streaks from the sun
  if(sp){fb.rect(0,sp[1]-2,W,4,C(255,170,90),0.10);fb.circle(sp[0],sp[1],70,C(255,190,110),0.10,true);}
  // dusk cloud banks, lit pink from below (deterministic billboards)
  for(let i=0;i<26;i++){const a=hash(i,31)*Math.PI*2,dd=1500+hash(i,33)*2200;
    const p=proj([cam[0]+Math.sin(a)*dd,cam[1]+260+hash(i,35)*420,cam[2]+Math.cos(a)*dd]);
    if(!p)continue;const cw=clamp(520/p[2]*focal,30,420),chh=cw*0.20;
    const ell=[];for(let k=0;k<=20;k++){const t=k/20*Math.PI*2;
      ell.push([p[0]+Math.cos(t)*cw*0.75,p[1]+Math.sin(t)*chh*(0.7+0.3*Math.sin(t*3+i))]);}
    fb.poly(ell,C(92,50,96),0.20);
    const ell2=ell.map(q=>[q[0],q[1]+chh*0.45]);
    fb.poly(ell2,C(255,138,108),0.10);}
  // terrain grid, far rows first
  const step=46, NX=64, NZ=58;
  const cx=Math.round(g.pos[0]/step)*step, cz=Math.round(g.pos[2]/step)*step;
  const horizon=C(238,128,84), fogC=C(196,96,96);
  const pts=[];
  for(let j=0;j<=NZ;j++){pts.push([]);
    for(let i=0;i<=NX;i++){const x=cx+(i-NX/2)*step,z=cz+(j-NZ/2)*step;
      pts[j].push({s:proj([x,groundH(x,z),z]),h:groundH(x,z),x,z});}}
  for(let j=NZ-1;j>=0;j--)for(let i=0;i<NX;i++){
    const a=pts[j][i],b=pts[j][i+1],c2=pts[j+1][i+1],d=pts[j+1][i];
    if(!a.s||!b.s||!c2.s||!d.s)continue; if(Math.min(a.s[2],b.s[2],c2.s[2],d.s[2])<28)continue;
    const dist=(a.s[2]+c2.s[2])/2; if(dist>2900)continue;
    const h=(a.h+b.h+c2.h+d.h)/4;
    let col;
    if(h<WATER)col=mix(C(38,70,120),C(250,150,90),0.35+0.3*Math.sin(a.x*0.05+g.t*2)*0.5);
    else if(h<70)col=mix(C(34,84,56),C(96,120,64),fbm(a.x*0.004,a.z*0.004)); else if(h<180)col=mix(C(58,96,60),C(128,110,70),fbm(a.x*0.003+9,a.z*0.003));
    else if(h<300)col=C(112,84,74); else if(h<430)col=C(140,110,104); else col=mix(C(238,226,232),C(255,196,170),0.45);
    const shade=clamp(0.72+((b.h-a.h)+(d.h-a.h))*0.004,0.45,1.25);
    col=C(col[0]*shade,col[1]*shade,col[2]*shade);
    const fog=clamp(dist/2900,0,1); col=mix(col,dist>1900?horizon:fogC,fog*fog*0.92);
    fb.poly([a.s,b.s,c2.s,d.s],col);}
  // city lights in the valley (deterministic)
  for(let i=0;i<900;i++){const x=hash(i,21)*2600-1300,z=hash(i,23)*5200-1600;
    const h=groundH(x,z); if(h>95||h<WATER)continue;
    const s=proj([x,h+2,z]); if(!s||s[2]>2400)continue;
    const tw=0.55+0.45*Math.sin(g.t*3+i);
    fb.blend(s[0],s[1],C(255,196,110),clamp(tw*(1-s[2]/2400),0,1));
    if(s[2]<900){fb.circle(s[0],s[1],2.4,C(255,210,140),0.55,true);} if(s[2]<420)fb.circle(s[0],s[1],5,C(255,190,110),0.22,true);}
  drawRunway(fb,proj,g);
  // rings
  for(const r of g.rings){const s=proj(r.p); if(!s)continue;
    const rad=clamp(42/s[2]*focal,4,900);
    const col=r.got?C(90,255,170):C(255,196,64);
    for(let k=3;k>=1;k--)fb.circle(s[0],s[1],rad+k*5,col,0.10);
    fb.circle(s[0],s[1],rad,col,undefined);
    fb.circle(s[0],s[1],rad-3,col,0.8);
    fb.circle(s[0],s[1],rad*0.92,col,0.07,true);
    for(let k=0;k<10;k++){const aa=g.t*1.6+k/10*Math.PI*2;
      fb.circle(s[0]+Math.cos(aa)*rad,s[1]+Math.sin(aa)*rad,clamp(rad*0.045,1.5,6),col,0.85,true);}
    if(!r.got&&s[2]<1600)fb.textC(Math.round(s[2])+'M',s[0],s[1]-rad-22,2,col,0.9);}
  if(!g.cockpit&&g.state!=='menu')drawPlane(fb,g,W,H);
  if(g.cockpit)drawCockpit(fb,g,W,H);
  if(g.state==='menu')drawMenu(fb,g,W,H);
  else drawHUD(fb,g,W,H);
  // vignette + grain
  for(let y=0;y<H;y+=3)for(let x=0;x<W;x+=3){
    const dx=(x/W-0.5)*2,dy=(y/H-0.5)*2,d=dx*dx+dy*dy;
    if(d>0.55)fb.rect(x,y,3,3,C(8,6,20),clamp((d-0.55)*0.34,0,0.4));}
}
function drawRunway(fb,proj,g){
  const y=RUNWAY.h+1.5,x=RUNWAY.x;
  const corners=[[x-24,y,RUNWAY.z0],[x+24,y,RUNWAY.z0],[x+24,y,RUNWAY.z1],[x-24,y,RUNWAY.z1]].map(proj);
  if(corners.some(c=>!c))return;
  fb.poly(corners,C(52,52,62));
  for(let z=RUNWAY.z0+16;z<RUNWAY.z1-10;z+=44){ // centreline dashes
    const a=proj([x-1.6,y+0.4,z]),b=proj([x+1.6,y+0.4,z]),c=proj([x+1.6,y+0.4,z+22]),d=proj([x-1.6,y+0.4,z+22]);
    if(a&&b&&c&&d)fb.poly([a,b,c,d],C(240,240,235));}
  for(let z=RUNWAY.z0;z<=RUNWAY.z1;z+=40)for(const sx of[-27,27]){ // edge lights
    const s=proj([x+sx,y+2,z]); if(s&&s[2]<2200){fb.blend(s[0],s[1],C(140,220,255),0.95);
      if(s[2]<800)fb.circle(s[0],s[1],3,C(140,220,255),0.35,true);}}
  const th=proj([x,y+3,RUNWAY.z0]); if(th)fb.textC('RWY 36',th[0],th[1]-26,2,C(255,255,255),0.85);
}
function drawPlane(fb,g,W,H){
  const cx=W/2, cy=H*0.70+Math.sin(g.t*7)*2 - g.pitch*60;
  const s=H/1380, bank=g.roll*0.85;
  const rot=(x,y)=>[cx+(x*Math.cos(bank)-y*Math.sin(bank))*s,cy+(x*Math.sin(bank)+y*Math.cos(bank))*s];
  const body=C(214,222,235), dark=C(38,44,66), accent=C(255,122,46), shade=C(150,164,190);
  // wings
  fb.poly([rot(-330,26),rot(-46,-6),rot(-40,34),rot(-300,58)],shade);
  fb.poly([rot(330,26),rot(46,-6),rot(40,34),rot(300,58)],body);
  fb.poly([rot(-330,26),rot(-300,58),rot(-268,54),rot(-292,30)],accent);
  fb.poly([rot(330,26),rot(300,58),rot(268,54),rot(292,30)],accent);
  // tailplane + fin
  fb.poly([rot(-118,96),rot(-16,78),rot(-14,100),rot(-104,112)],shade);
  fb.poly([rot(118,96),rot(16,78),rot(14,100),rot(104,112)],body);
  fb.poly([rot(-6,96),rot(0,18),rot(16,60),rot(14,98)],accent);
  // fuselage
  fb.poly([rot(-34,110),rot(-40,10),rot(-24,-66),rot(0,-96),rot(24,-66),rot(40,10),rot(34,110),rot(0,124)],body);
  fb.poly([rot(0,-96),rot(24,-66),rot(40,10),rot(34,110),rot(0,124)],shade);
  // canopy with lit instruments glow
  fb.poly([rot(-20,-52),rot(0,-78),rot(20,-52),rot(16,-8),rot(-16,-8)],C(30,60,96));
  fb.poly([rot(-14,-46),rot(0,-64),rot(8,-40),rot(-6,-16)],C(120,220,255));
  for(let i=0;i<7;i++){const p=rot(-12+i*4,-22+((i*7)%9));fb.blend(p[0],p[1],i%2?C(90,255,170):C(255,196,64),0.95);}
  // engine exhaust glow + propwash shimmer
  fb.circle(cx,cy+118*s,26*s,C(255,150,70),0.30,true);
  fb.circle(cx,cy+112*s,13*s,C(255,210,140),0.55,true);
  // wingtip contrails catching the dusk light
  for(const sx of[-1,1])for(let k=0;k<16;k++){const p=rot(sx*(330+k*7),40+k*2.6);
    fb.circle(p[0],p[1],(3+k*0.9)*s,C(255,214,190),clamp(0.30-k*0.018,0,0.3),true);}
  // fuselage cheatline + tail flash
  fb.poly([rot(-38,44),rot(38,44),rot(36,58),rot(-36,58)],accent);
  fb.poly([rot(-4,92),rot(2,34),rot(13,62),rot(12,94)],C(255,236,200));
  // nav lights
  const lp=rot(-330,40),rp=rot(330,40),tp=rot(0,120);
  fb.circle(lp[0],lp[1],7*s,C(255,60,60),0.9,true); fb.circle(rp[0],rp[1],7*s,C(60,255,120),0.9,true);
  if(Math.sin(g.t*6)>0.4)fb.circle(tp[0],tp[1],6*s,C(255,255,255),0.95,true);
}
function gauge(fb,cx,cy,r,label,val,min,max,unit){
  fb.circle(cx,cy,r,C(16,20,34),undefined,true);
  fb.circle(cx,cy,r,C(120,200,255),0.8); fb.circle(cx,cy,r-3,C(60,90,140),0.6);
  for(let i=0;i<=10;i++){const a=Math.PI*0.75+i/10*Math.PI*1.5;
    fb.line(cx+Math.cos(a)*(r-10),cy+Math.sin(a)*(r-10),cx+Math.cos(a)*(r-4),cy+Math.sin(a)*(r-4),C(200,230,255),0.9,2);}
  const a=Math.PI*0.75+clamp((val-min)/(max-min),0,1)*Math.PI*1.5;
  fb.line(cx,cy,cx+Math.cos(a)*(r-14),cy+Math.sin(a)*(r-14),C(255,160,60),undefined,3);
  fb.circle(cx,cy,4,C(255,200,120),undefined,true);
  fb.textC(label,cx,cy+r*0.42,2,C(160,220,255));
  fb.textC(Math.round(val)+unit,cx,cy+r*0.42+14,2,C(255,255,255));
}
function drawCockpit(fb,g,W,H){
  const panelY=H*0.68;
  fb.poly([[0,H],[0,panelY+40],[W*0.16,panelY],[W*0.84,panelY],[W,panelY+40],[W,H]],C(22,26,40));
  fb.poly([[0,panelY+40],[W*0.16,panelY],[W*0.84,panelY],[W,panelY+40],[W,panelY+52],[0,panelY+52]],C(44,52,76));
  // windshield pillars
  fb.poly([[0,0],[W*0.09,0],[W*0.16,panelY],[0,panelY+40]],C(18,22,36));
  fb.poly([[W,0],[W*0.91,0],[W*0.84,panelY],[W,panelY+40]],C(18,22,36));
  fb.rect(0,0,W,H*0.045,C(18,22,36));
  // glareshield strip lights
  for(let i=0;i<26;i++)fb.blend(W*0.2+i*(W*0.6/25),panelY+16,i%3?C(90,255,170):C(255,196,64),0.9);
  const gy=H*0.845, gr=H*0.105;
  gauge(fb,W*0.30,gy,gr,'SPD',g.speed*1.94,0,320,'KT');
  // artificial horizon
  const hx=W*0.5,hy=gy,hr=gr;
  fb.circle(hx,hy,hr,C(30,80,140),undefined,true);
  const horizonY=hy+g.pitch*hr*1.6, bank=g.roll;
  fb.poly([[hx-hr,horizonY+Math.tan(bank)*hr],[hx+hr,horizonY-Math.tan(bank)*hr],[hx+hr,hy+hr],[hx-hr,hy+hr]],C(120,74,44));
  fb.circle(hx,hy,hr,C(120,200,255),0.85);
  fb.line(hx-hr*0.55,hy,hx-hr*0.18,hy,C(255,210,80),undefined,4);
  fb.line(hx+hr*0.18,hy,hx+hr*0.55,hy,C(255,210,80),undefined,4);
  fb.circle(hx,hy,4,C(255,210,80),undefined,true);
  fb.rect(hx-hr-4,hy+hr-2,2*hr+8,H,C(22,26,40));fb.circle(hx,hy,hr,C(120,200,255),0.85);fb.textC('ATT',hx,hy+hr*0.55,2,C(200,235,255));
  gauge(fb,W*0.70,gy,gr,'ALT',(g.pos[1]-RUNWAY.h)*3.28,0,4500,'FT');
  gauge(fb,W*0.13,gy,gr*0.72,'THR',g.throttle*100,0,100,'%');
  gauge(fb,W*0.87,gy,gr*0.72,'HDG',((g.heading*180/Math.PI)%360+360)%360,0,360,'');
  // yoke
  fb.rect(W/2-70,H*0.955,140,16,C(34,40,58));
  fb.rect(W/2-10,H*0.90,20,H*0.07,C(34,40,58));
}
function drawHUD(fb,g,W,H){
  const green=C(120,255,190), amber=C(255,196,64), white=C(240,248,255);
  if(!g.cockpit){
    // compass strip
    const hdg=((g.heading*180/Math.PI)%360+360)%360;
    fb.rect(W/2-260,26,520,44,C(10,16,30),0.55);fb.line(W/2-260,26,W/2+260,26,green,0.5,2);fb.line(W/2-260,70,W/2+260,70,green,0.35,2);
    for(let d=-60;d<=60;d+=10){const v=((Math.round((hdg+d)/10)*10)%360+360)%360;
      const x=W/2+(v-hdg>180?v-hdg-360:v-hdg<-180?v-hdg+360:v-hdg)*4;
      if(x<W/2-250||x>W/2+250)continue;
      fb.line(x,58,x,66,green,0.9,2);
      const lbl=v===0?'N':v===90?'E':v===180?'S':v===270?'W':String(v/10);
      fb.textC(lbl,x,34,2,v%90===0?amber:green);}
    fb.poly([[W/2-8,72],[W/2+8,72],[W/2,84]],amber);
    // speed / altitude tapes
    tape(fb,54,H*0.30,g.speed*1.94,'KT',green);
    tape(fb,W-150,H*0.30,(g.pos[1]-RUNWAY.h)*3.28,'FT',green);
    // reticle
    fb.circle(W/2,H*0.54,26,green,0.85);
    fb.line(W/2-52,H*0.54,W/2-32,H*0.54,green,0.9,3);fb.line(W/2+32,H*0.54,W/2+52,H*0.54,green,0.9,3);
    fb.circle(W/2,H*0.54,3,amber,undefined,true);
  }
  // throttle + rings + score
  if(!g.cockpit){fb.rect(54,H-64,220,20,C(10,16,30),0.6);
  fb.rect(56,H-62,216*g.throttle,16,g.throttle>0.85?C(255,120,60):green);
  fb.text('THR '+Math.round(g.throttle*100)+'%',54,H-92,2,white);}
  const got=g.rings.filter(r=>r.got).length;
  fb.textC('RINGS '+got+'/'+g.rings.length,W/2,92,3,amber);
  fb.text('SCORE '+g.score,W-300,g.cockpit?40:H-92,3,white);
  if(g.msgT>0)fb.textC(g.msg,W/2,H*0.24,4,amber);
  if(g.state==='win'){overlay(fb,W,H,'MISSION COMPLETE','ALL RINGS CLEAR - PERFECT LANDING',green,g);}
  if(g.state==='landed'){overlay(fb,W,H,'LANDED','RINGS REMAIN - PRESS ENTER TO FLY AGAIN',amber,g);}
  if(g.state==='crash'){overlay(fb,W,H,'CRASHED','PRESS ENTER TO TRY AGAIN',C(255,90,80),g);}
}
function tape(fb,x,y,val,unit,col){
  fb.rect(x,y,96,190,C(10,16,30),0.55);
  fb.rect(x,y+82,96,26,C(255,196,64),0.85);
  fb.textC(Math.round(val)+'',x+48,y+88,3,C(20,20,30));
  fb.textC(unit,x+48,y+196,2,col);
  for(let i=-4;i<=4;i++){if(!i)continue;const yy=y+95-i*22;
    fb.line(x+8,yy,x+26,yy,col,0.7,2);
    fb.text(Math.round(val+i*(unit==='KT'?20:200))+'',x+32,yy-5,2,col,0.8);}
}
function overlay(fb,W,H,title,sub,col,g){
  fb.rect(0,H*0.30,W,H*0.34,C(8,8,22),0.72);
  fb.textC(title,W/2,H*0.36,9,col);
  fb.textC(sub,W/2,H*0.36+74,3,C(240,248,255));
  fb.textC('SCORE '+g.score,W/2,H*0.36+112,4,C(255,196,64));
}
function drawMenu(fb,g,W,H){
  fb.rect(0,H*0.16,W,H*0.30,C(8,8,26),0.45);
  fb.textC('DUSK RUNNER',W/2+4,H*0.20+4,13,C(255,122,46),0.85);
  fb.textC('DUSK RUNNER',W/2,H*0.20,13,C(255,236,200));
  fb.textC('THREAD THE RINGS - BEAT THE DARK - LAND ON RWY 36',W/2,H*0.20+92,3,C(160,230,255));
  if(Math.sin(g.t*3)>-0.2)fb.textC('PRESS ENTER TO FLY',W/2,H*0.62,5,C(120,255,190));
  fb.textC('WASD / ARROWS STEER - SHIFT CTRL THROTTLE - C COCKPIT',W/2,H*0.90,3,C(240,248,255),0.9);
  fb.textC('MOUSE STEERS TOO - 6 RINGS - 1000 PTS EACH',W/2,H*0.90+26,3,C(240,248,255),0.75);
}
root.DuskRunner={FB,newGame,reset,update,render,groundH,RUNWAY};
})(typeof module!=='undefined'&&module.exports?module.exports:window);
