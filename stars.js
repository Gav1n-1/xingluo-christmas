'use strict';
const $=s=>document.querySelector(s),canvas=$('#scene'),sky=$('#night'),menu=$('dialog'),buttons=[...document.querySelectorAll('nav button')];
const {sin,cos,pow,sqrt,min,max,abs,PI}=Math,TAU=PI*2;
let seed=131005;
function R(){seed=seed*16807%2147483647;return seed/2147483647}
const noise=()=>R()+R()+R()-1.5,clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
function ease(a,b,x){x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
const colors=[[.59,.79,1],[1,.39,.62],[1,.57,.36],[1,.69,.23],[1,.79,.46],[1,.91,.75],[.92,.96,1],[.61,.52,1],[.41,.61,1],[1,.74,.8],[.57,1,.8]];
let w,h,X,Y,L,base,apex,unit,dpr,phone;
const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,premultipliedAlpha:true});
const data=new Float32Array(7*110000);
let used=0,flush;
if(gl){
 const pr=gl.createProgram();
 function shader(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(pr,s)
 }
 shader(gl.VERTEX_SHADER,`
 attribute vec3 xySize;
 attribute vec4 tint;
 uniform vec3 viewport;
 varying vec4 color;
 void main(){
  gl_Position=vec4(xySize.xy/viewport.xy*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  gl_PointSize=max(1.,xySize.z*viewport.z);
  color=tint;
 }`);
 shader(gl.FRAGMENT_SHADER,`
 precision mediump float;
 varying vec4 color;
 void main(){
  vec2 v=abs(gl_PointCoord*2.-1.);
  float d=dot(v,v);
  float f=1.-smoothstep(0.,1.,d);
  if(color.a<.5) f=f*(0.072/(.074+d)+.75*(1.-smoothstep(.005,.072,d)));
  else if(color.a<1.5)f=f*f*f;
  else f=pow(max(0.,1.-v.x),3.)*max(0.,1.-v.y*65.);
  gl_FragColor=vec4(color.rgb*f,0.);
 }`);
 gl.linkProgram(pr);gl.useProgram(pr);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
 for(const [key,n,offset] of [['xySize',3,0],['tint',4,12]]){
  const loc=gl.getAttribLocation(pr,key);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,28,offset)
 }
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
 const size=gl.getUniformLocation(pr,'viewport');
 flush=()=>{
  gl.uniform3f(size,w,h,dpr);gl.clear(gl.COLOR_BUFFER_BIT);gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,used));
  gl.drawArrays(gl.POINTS,0,used/7);used=0
 };
 canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
 canvas.addEventListener('webglcontextrestored',()=>location.reload());
}else{
 // Lightweight fallback for phones with WebGL disabled.
 const g=canvas.getContext('2d'),cache=new Map();
 flush=()=>{
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);g.globalCompositeOperation='lighter';
  for(let i=0;i<used;i+=7){
   let [x,y,s,r,b,c,k]=data.subarray(i,i+7),a=max(r,b,c);
   if(a<.075&&s<3)continue;
   let color='rgb('+[r,b,c].map(v=>Math.round(v/a*15)*17)+')',key=color+k;
   if(!cache.has(key)){
    const img=document.createElement('canvas');img.width=img.height=48;const q=img.getContext('2d');
    let f=q.createRadialGradient(24,24,0,24,24,24);f.addColorStop(0,color);
    f.addColorStop(k?.47:.16,color+'');f.addColorStop(1,'transparent');q.fillStyle=f;q.fillRect(0,0,48,48);cache.set(key,img)
   }
   g.globalAlpha=min(1,a*(k?.68:.79));g.drawImage(cache.get(key),x-s/2,y-(k===2?1:s/2),s,k===2?2:s)
  }used=0
 }
}
function dot(x,y,s,col,a,k=0){
 if(a<.006||x<-s||x>w+s||y<-s||y>h+s||used>=data.length)return;
 const c=colors[col];
 data[used++]=x;data[used++]=y;data[used++]=s;
 data[used++]=c[0]*a;data[used++]=c[1]*a;data[used++]=c[2]*a;data[used++]=k
}
function glow(x,y,r,c,a=1){
 dot(x,y,r*8,c,.066*a,1);dot(x,y,r*3.8,c,.21*a,1);
 dot(x,y,r*1.63,c,a);dot(x,y,r*.75,6,a*1.35);
 dot(x,y,r*7,c,a*.72,2)
}
let time=0,demo=0,film=-1,topped=false,manual=false,galaxy=false,amount=0,progress=0,spin=0,tilt=.217,speed=0,age=0,hand=null,pull=0,tx=0,ty=0;
let wakeUntil=-1,hintUntil=-1,sources=[],layers=[],trail=[],bursts=[],selfPlay=true,waiting=0;
function resize(){
 w=innerWidth;h=innerHeight;phone=w<=h;X=w/2;Y=h*.5;dpr=min(2.25,devicePixelRatio||1,sqrt(3900000/(w*h)));
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 if(gl)gl.viewport(0,0,canvas.width,canvas.height);
 base=h*(phone?.827:.858);L=min(h*.758,w*1.11);apex=base-L;unit=clamp(L/560,.69,1.88);
 sources=(phone?[[.135,.26],[.86,.216],[.21,.096],[.88,.454],[.112,.48]]:[[.174,.371],[.812,.219],[.202,.163],[.858,.461],[.14,.571]]).map(([x,y],i)=>{
  buttons[i].style.left=x*100+'%';buttons[i].style.top=y*100+'%';return [x*w,y*h]
 })
}
resize();addEventListener('resize',resize);
// A single set of stars carries a tree position, a spiral arm and a twinkle phase.
const count=gl?20500:5400,stars=[],floor=[],snow=[],ribbon=[];
for(let i=0;i<count;i++){
 const j=R(),v=pow(R(),.555),a=R()*TAU,b=R(),seed=R();
 const r=.354*pow(v,.936)*(.65+.345*sqrt(R()))*(.89+.11*sin(v*52+a*.27))*(b<.32?sqrt(R()):1);
 const d=pow(R(),.73),arm=(i%3)*TAU/3,phi=arm+8.7*d+noise()*(.38+.28*d)+.11*sin(28*d);
 stars.push({v:v+noise()*.018,r,a,j,b,seed,ph:R()*TAU,d,phi,z:noise()*.15*(1.05-d*.6),gcol:R()<.21?6:[9,0,7][i%3],col:R()<.35?6:R()<.58?5:4})
}
for(let i=0;i<(gl?8100:1750);i++){
 let v=R(),x=R()-.5;floor.push({x,y:v,a:R(),p:R()*TAU,f:R(),warm:i%3===0})
}
for(let i=0;i<260;i++)snow.push({x:R(),y:R(),z:R()**3,a:R()*TAU});
for(let i=0;i<(gl?4100:950);i++)ribbon.push({t:R(),n:noise(),m:noise(),a:R(),s:R()});
const destinations=[.61,.29,.47,.775];
function paint(col,v,at=time){
 if(layers.length>=16)layers.shift();
 layers.push({col,v,at});
}
function reset(auto){
 demo=0;film=-1;topped=false;galaxy=false;amount=progress=age=spin=pull=speed=0;tilt=.217;hand=null;
 selfPlay=auto;manual=!auto;layers=[];trail=[];bursts=[];hintUntil=-1;wakeUntil=-1;
 if(!auto)hint('拖动星屑为树上色，再放上顶星',4)
}
function begin(){film=0;bursts=[];topped=true;manual=false;hintUntil=-1;hand=null}
function hint(msg,duration=3){$('#tip').textContent=msg;hintUntil=time+duration}
function expand(){
 galaxy=!galaxy;age=0;speed=0;
 if(!selfPlay)hint(galaxy?'拖动旋转　长按牵起星光　轻点收回':'轻点星屑，或拖到树上',2.5)
}
function timeline(dt){
 if(selfPlay){
  demo+=dt;
  for(let i=0;i<4;i++)if(demo>=.82+.84*i&&layers.length===i)paint(i,destinations[i]);
  if(demo>=4.02&&!topped)begin();
  if(demo>15.43&&!galaxy)expand();
  if(demo>21.85){selfPlay=false;hint('拖动旋转　长按牵起星光　轻点收回',3.6);wakeUntil=time+4}
 }
 if(film>=0){film+=dt;if(film>11.21){film=-1;if(!selfPlay)hint('轻点树身，展开银河')}}
 if(galaxy){
  age+=dt;
  if(!hand){spin+=speed*dt;speed*=Math.exp(-dt*3.8)}
  spin+=dt*.169;
  if(hand?.type==='rotate'&&!hand.moved&&time-hand.at>.36)hand.type='pull';
  if(hand?.type==='pull'){tx=hand.x;ty=hand.y}
 }
 pull=mix(pull,hand?.type==='pull'?1:0,1-Math.exp(-dt*6));
 progress=clamp(progress+dt*(galaxy?.698:-.78));amount=ease(0,1,progress)
}

// The lens descends to the ice and travels up through the middle before pulling out.
let eye,depth,focus,pitch,cp,sp,center,immersed,still,yaw,build,head,leaving;
function camera(t){
 const walk=ease(0,2.99,t),up=ease(2.09,3.81,t),rise=ease(2.34,4.83,t),out=ease(4.16,5.2,t),wide=ease(5.77,8.61,t);
 immersed=ease(1.3,3,t)-ease(4.38,5.25,t);
 still=1-ease(.08,1.85,t)+ease(7.24,8.65,t);
 eye=.45-.404*walk+.836*rise-.432*wide;
 depth=2.75-2.745*walk+1.26*out+1.485*wide;
 focus=2.75-1.96*walk+1.17*out+.79*wide;
 pitch=1.532*(up-out);
 cp=cos(pitch);sp=sin(pitch);
 center=base-.45*L+L*(.2*walk-.2*out+.075*(ease(5,6.13,t)-wide));
 yaw=time*.113+walk*1.2+rise*1.7+wide*.6;
 head=t<0?(topped?1:0):clamp(.32*ease(.07,6.13,t)+.68*t/6.13);
 build=t<0?(topped?1:0):ease(3.71,6.26,t);
 leaving=amount;
 const z=1+.49*(walk-wide);
 sky.style.transform='translateY('+((walk-out)*-11+(out-wide)*29)+'%) scale('+z+')';
 sky.style.opacity=1-.978*immersed;
}
function ground(){
 const fade=still*(1-.6*amount);
 if(fade<.005)return;
 for(const p of floor){
  let v=p.y,y=h*(.79+.21*v)+sin(p.x*22+v*7)*h*.008;
  if(p.warm)y=base+h*(.014*sin(p.x*17)+.021*(v-.5));
  const tw=.61+.39*sin(time*2.1+p.p);
  let s=(1.65+p.a**7*5.5)*unit,x=X+w*p.x;
  dot(x,y,s,p.warm?5:0,fade*tw*(.26+1.43*p.f**3)*(p.warm?.84:1)*(.61+.41*v))
 }
 for(let i=0;i<17;i++){
  dot(X,base+sin(i*8.3)*L*.016,L*(.54+.31*cos(i*39)),4,fade*.235,2)
 }
 dot(X,base,L*.42,4,.087*fade,1);
}
function particles(){
 const sc=min(.494*w,.97*h),st=sin(tilt),ct=cos(tilt),gx=X,gy=h*(phone?.42:.368);
 const cYaw=cos(yaw),sYaw=sin(yaw),A=amount;
 if(A>0){
  for(let j=-16;j<=16;j++){
   dot(gx+j*sc*.012,gy-j*sc*.0021,sc*(.31-.013*abs(j)),j%3?2:5,A*(.037-.002*abs(j)),1)
  }
  dot(gx,gy,sc*.1,5,.48*A,1)
 }
 const skyMist=ease(.75,2.8,film)*(1-ease(4.1,5.3,film));
 const nLayers=layers.length,bright=build*(1-A);
 const basic=.41+.015*min(nLayers,5)+.265*build;
 const cur=unit*(gl?1:1.28);
 for(let i=0;i<count;i++){
  const p=stars[i],v=p.v;
  let color=p.col,energy=0;
  if(nLayers){
   const k=layers[i%nLayers],age=time-k.at,f=abs(v-k.v);
   energy=ease(f*.83,f*.83+.54,age)*clamp(1.36-f*1.86);
   if(energy>p.seed*1.27)color=k.col===3?4:k.col===2?2:k.col===1?9:0
  }
  const tw=.5+.5*sin(time*(1.5+3*p.b)+p.ph);
  let al=(.16+.84*tw*tw)*(.28+p.j*.8)*(.42+.6*p.seed);
  const glowFactor=(.58+basic*.7+energy*.12);
  let sz=(1.13+1.9*p.j*p.j+5.9*p.j**25)*cur;
  let sx=0,sy=0,k=1,fog=1;
  if(A<1){
   const ang=p.a+yaw,r=p.r*(1+.025*sin(p.ph+time));
   const x=r*cos(ang),z=r*sin(ang),dy=1-v-eye,dz=depth-z;
   const dist=cp*dz+sp*dy;
   if(dist<=.009)continue;
   k=focus/dist;fog=ease(.009,.066,dist);
   sx=X+L*x*k;sy=center-L*(cp*dy-sp*dz)*k;
   if(A===0&&(sx<-50||sx>w+50||sy<-60||sy>h+65))continue;
   // A broken, short specular reflection on the snow.
   if(still>.01&&sy>base-L*.32&&sy<base&&i%2===0){
    let f=(base-sy)/L;
    dot(sx+sin(i*27.6+time*2)*(1+f*19),base+L*f*.67,sz*1.36,color,al*still*(1-A)*(.81-f*1.9)*glowFactor)
   }
  }
  let alpha=al*(basic+.38*energy+.28*skyMist)*fog*(1-.18*build);
  let size=sz*glowFactor*min(6.5,sqrt(k));
  if(A>0){
   const ang=p.phi+spin,d=p.d,u=cos(ang)*d,vv=sin(ang)*d;
   let zoom=sc/(1-(vv*ct-p.z*st)*.23);
   const line=st*vv+p.z*ct;
   let dx=(u*.985+line*.173)*zoom,dy=(line*.985-u*.173)*zoom;
   let x=gx+dx,y=gy+dy;
   if(pull>.002){
    let f=pull*clamp(1.68-Math.hypot(x-tx,y-ty)/sc)*(.27+p.j*.715),s=sin(f*3.14)*.26;
    let a=x-tx,b=y-ty;x+=-a*f+b*s;y+=-b*f-a*s
   }
   sx=mix(sx,x,A)+sin(PI*A)*L*.08*cos(p.ph);sy=mix(sy,y,A)+sin(PI*A)*L*.12*sin(p.ph);
   if(A>p.seed)color=d<.19?5:p.gcol;
   alpha=mix(alpha,al*(.7+.35*p.j),A);size=mix(size,sz*(.85+.36*p.b)*(phone?.76:1),A)
  }
  dot(sx,sy,size,color,alpha*1.46);
  if(p.j>.978){
   dot(sx,sy,size*3.5,color,alpha*.14,1);
   if(p.j>.992)dot(sx,sy,size*.41,6,alpha*1.42)
  }else if(p.b<.036){
   dot(sx,sy,size*12,A>.5?color:5,alpha*.095,1)
  }
 }
}
// The gold comet crosses the feet, circles the cone and finally turns into the topper.
function path(v){
 const a=TAU*(3.75*v+.194)+time*.106,rad=.369*pow(1-v,.927),x=rad*cos(a),z=rad*sin(a);
 const dz=depth-z,dy=v-eye,d=cp*dz+sp*dy;
 if(d<.032)return;
 return [X+x*L*focus/d,center-L*(cp*dy-sp*dz)*focus/d,focus/d]
}
function pentagon(i,r){
 const a=PI*i/5;return [sin(a)*r*(i%2?.417:1),-cos(a)*r*(i%2?.417:1)]
}
function topper(){
 if(!topped||amount>=1)return;
 const start=ease(.02,.57,film),alpha=(1-amount)*(film<0?1:start);
 const q=path(head);
 for(const p of ribbon){
  if(p.t>head)continue;
  const xy=path(p.t);if(!xy)continue;
  const [x,y,k]=xy;
  if(x<0||x>w||y<-40||y>h+40)continue;
  const amp=unit*min(4,k),hot=film<0?0:ease(head-.19,head,p.t)*(1-ease(6.06,6.54,film));
  const fade=(.27+1.21*ease(-.65,.3,sin(TAU*(3.75*p.t+.194)+time*.106)))*(1-.43*build);
  let v=alpha*(.29+.71*p.a)*(.84+.16*sin(p.m*12+time*3))*(fade+hot*1.4);
  dot(x+amp*p.n*(1+6*p.s**3),y+amp*p.m*(1.3+6*p.s**4),amp*(3+4*p.s),p.a<.2?5:4,v);
 }
 if(!q)return;
 const [x,y,k]=q;
 if(film>=0&&film<6.52)glow(x,y,unit*min(70,31*k+26*ease(5.84,6.12,film)),5,alpha*1.35*(1-ease(6.12,6.52,film)));
 const show=alpha*(film<0?1:ease(5.91,6.24,film));
 if(show>0){
  let radius=unit*min(34,17*k);
  glow(x,y,radius*1.4,5,show*.7);
  for(let j=0;j<10;j++){
   let [a,b]=pentagon(j,radius),[c,d]=pentagon(j+1,radius);
   for(let l=0;l<28;l++){
    let f=l/28;
    for(let r=.22;r<=1;r+=.105)dot(x+mix(a,c,f)*r,y+mix(b,d,f)*r,unit*3.8,6,show*.67)
   }
  }
 }
}
const cues=[
 [2.86,.51,.45,1,.54],[3.56,.48,.53,0,.67],[4.17,.71,.31,4,.73],[4.37,.27,.38,6,.91],
 [5.07,.79,.27,4,1.13],[5.25,.247,.297,9,.91],[5.91,.426,.131,0,.57],
 [6.44,.69,.25,9,.68],[6.79,.182,.24,5,.78],[7.42,.772,.31,10,1.19],
 [7.66,.204,.283,0,1.15],[8.46,.894,.21,1,.65],[8.82,.095,.39,4,.65],[9.27,.73,.235,4,1.06],[9.63,.27,.32,9,1.1],[10.14,.83,.36,6,.85]];
function fireworks(){
 if(film<2.8)return;
 for(let j=0;j<cues.length;j++){
  const [at,u,v,col,r]=cues[j],dt=film-at;
  if(dt<0||dt>2.85)continue;
  const x=u*w,y=v*h,radius=min(.266*h,w*.215)*r;
  if(!bursts[j])bursts[j]=Array.from({length:gl?89:46},(_,k)=>[TAU*(k+noise()*.7)/(gl?89:46),.32+.68*sqrt(R()),1.56+R()*1.19,R(),R()]);
  const u0=1-ease(.03,.28,dt);
  if(u0>0)glow(x,y,(.46+.54*u0)*radius*.21,col,u0);
  dot(x,y,radius*1.92,col,.125*(1-ease(.02,1.58,dt)),1);
  for(const [a,d,duration,p,b] of bursts[j]){
   if(dt>duration)continue;
   const dx=cos(a)*d*radius,dy=sin(a)*d*radius;
   let lim=gl?31:10;
   for(let m=0;m<lim;m++){
    const l=m/lim,t=dt-l*(.29+.67*dt);if(t<0)break;
    const f=1-Math.exp(-t*2.18),s=sin((m*24+p)*21+time*5);
    const px=x+dx*f+s*t*1.65*unit,py=y+dy*f+radius*t*t*.178+cos(p*26+m*8)*t*1.35*unit;
    const energy=(1-ease(.39,duration,dt))*(1-.69*l)*(.59+b*.78);
    dot(px,py,unit*(m?3.6+2.2*p:6.3),m%6===0?6:col,energy*(1+s*.63));
   }
  }
 }
}
// Snow crystal and star made from luminous grains, with a dispersal between shapes.
const motifs=[[],[]];
function segment(list,x,y,u,v,n){
 for(let j=0;j<n;j++){
  const t=R();list.push([mix(x,u,t)+noise()*.046,mix(y,v,t)+noise()*.046,R(),R(),R()*TAU])
 }
}
for(let i=0;i<6;i++){
 const a=TAU*i/6,s=sin(a),c=cos(a);
 segment(motifs[0],0,0,s,c,144);
 for(let k of [-1,1])for(let d of [.34,.64]){
  segment(motifs[0],s*d,c*d,s*d+.29*sin(a+k*.83),c*d+.29*cos(a+k*.83),55)
 }
}
for(let i=0;i<10;i++)segment(motifs[1],...pentagon(i,1),...pentagon(i+1,1),188);
function shapes(){
 if(amount<.52)return;
 let t=(age-.97)%10.8;if(t<0)return;
 for(let j=0;j<2;j++){
  const at=t-j*2.19;if(at<0||at>3.25)continue;
  const gain=ease(0,.91,at)*(1-ease(2.14,3.25,at))*amount;
  const x=w*((j?.65:.32)+.023*sin(time+j)),y=h*(phone?(j?.36:.478):(j?.344:.454)),r=min(h*.15,w*.155);
  const c=j?4:0,b=.14*sin(time*1.6+j),sa=sin(b),ca=cos(b);
  for(const [u,v,a,s,th] of motifs[j]){
   const dis=(1-gain)*(.26+a*2.45);
   const dx=r*(u*ca-v*sa+sin(th+time)*dis),dy=r*(v*ca+u*sa+cos(th+time)*dis);
   const light=gain*(.37+.72*s)*(.93+.42*sin(th+time*4))*(phone?.52:1);
   dot(x+dx,y+dy,(1.5+a*4.5)*unit,c,light);
   if(s>.73)dot(x+dx,y+dy,unit*19,c,light*.24,1);
   if(s>.71)dot(x+dx*a,y+dy*a,unit*3.6,c,light*.8)
  }
 }
}
function tail(x,y,i){
 for(let j=0;j<11;j++)trail.push([x,y,i,time,noise(),noise(),R(),R()])
}
function comets(){
 const free=!galaxy&&film<0&&amount<.25;
 const show=free&&(selfPlay||manual||wakeUntil>time||!topped||hand);
 buttons.forEach((b,i)=>{
  b.disabled=!show;
  if(!show)return;
  let [x,y]=sources[i],auto=selfPlay&&i<4,now=demo-.84*i;
  let power=.76+.19*sin(time*3+i*1.37);
  if(auto&&now>.82){b.disabled=true;return}
  if(hand?.type==='paint'&&i===hand.i){x=hand.x;y=hand.y;power=1.3;tail(x,y,i)}
  else if(auto&&now>0){
   let f=ease(0,.82,now);x=mix(x,X,f);y=mix(y,apex+destinations[i]*L,f)-sin(f*PI)*L*.072;
   power=1.34;tail(x,y,i);tail(x,y,i)
  }else{
   for(let j=0;j<49;j++){
    let t=(j/49+time*.49)%1;
    dot(x+(x<X?-1:1)*(t*27+sin(j*41)*4)*unit,y+(-t*18+cos(j*15)*4)*unit,unit*(1.3+j%3),i,(1-t)*.58)
   }
  }
  glow(x,y,unit*(i===4?24:19),i,power);
  if(i===4)for(let n=0;n<10;n++){
   const [a,b]=pentagon(n,13*unit),[c,d]=pentagon(n+1,13*unit);
   for(let m=0;m<12;m++)dot(x+mix(a,c,m/12),y+mix(b,d,m/12),3.4*unit,5,.67)
  }
 });
 if(hand?.type==='pull')tail(hand.x,hand.y,5);
 if(pull>.02)glow(tx,ty,unit*20,5,pull);
 trail=trail.filter(([x,y,c,t,dx,dy,p,s])=>{
  let a=(time-t)/(.39+.51*s);
  if(a>1)return false;
  dot(x+dx*(2+42*a)*unit,y+dy*(3+28*a)*unit,unit*(2+5*p),c,(1-a)**2);return true
 });
 if(!galaxy)for(let k of layers){
  let a=time-k.at;
  if(a>1.56)continue;
  const y=apex+L*k.v;
  dot(X,y,L*(a*.3+.18),k.col,.32*(1-a/1.56),1);
  for(let j=0;j<255;j++){
   const r=unit*(1-Math.exp(-a*3))*(8+j%46);
   dot(X+cos(j*23)*r,y+sin(j*23)*r,unit*(2+j%5),k.col,(1-a/1.56)**2)
  }
 }
}
function flakes(){
 // Perspective stream fills the lens at the tip, then converges on the branches.
 if(immersed>0){
  const end=ease(4.32,5.56,film);
  for(let i=0;i<min(6750,count);i++){
   const p=stars[i],d=(p.b+5-film*.392)%1;
   const z=.029+d,angle=p.ph+film*.41;
   const radius=(.055+.42*p.seed)*h/z;
   let x=X+radius*cos(angle),y=Y+radius*sin(angle);
   if(end>0){
    x=mix(x,X+L*p.r*cos(p.a+yaw)*1.55,end);
    y=mix(y,h*.345+L*p.v*1.55,end);
   }
   const a=(.27+.72*p.j)*immersed*ease(.035,.2,z)*ease(1.025,.84,z);
   dot(x,y,unit*(1.13+p.j**4*4.3)/sqrt(z),p.gcol,a);
   if(p.j>.94)dot(x,y,24*unit,p.gcol,.075*a,1)
  }
 }
 for(let p of snow){
  let x=w*((p.x+time*.003+.016*sin(p.a+time*.31)+1)%1),y=h*((p.y+time*(.008+.031*p.z))%1);
  dot(x,y,(2+5*p.z)*unit,6,(.07+.28*p.z)*(1+.31*sin(time+p.a)))
 }
}
function onTree(x,y){
 const v=clamp((y-apex)/L);return y>apex-39&&y<base+28&&abs(x-X)<L*.38*v+32
}
function wake(){wakeUntil=time+3.6}
function takeOver(){
 selfPlay=false;manual=!galaxy&&film<0;wake()
}
function receive(i,y){
 takeOver();
 if(i===4){begin();return}
 paint(i,clamp((y-apex)/L,.08,.94));
 hint('继续叠加星屑，或点亮顶星')
}
function start(e,i){
 if(hand||menu.open||e.button!==0)return;
 const x=e.clientX,y=e.clientY;
 if(film>=0){wake();return}
 e.currentTarget.setPointerCapture(e.pointerId);
 hand={x,y,sx:x,sy:y,type:i!=null?'paint':galaxy?'rotate':'tree',at:time,id:e.pointerId,i,moved:false};
 if(i!=null||galaxy||onTree(x,y))takeOver();
 if(galaxy)speed=0
}
function move(e){
 if(!hand){
  if(!selfPlay||e.movementX||e.movementY)wake();
  canvas.style.cursor=galaxy?'grab':onTree(e.clientX,e.clientY)?'pointer':'default';
  return
 }
 if(e.pointerId!==hand.id)return;
 const x=e.clientX,y=e.clientY;
 if(Math.hypot(x-hand.sx,y-hand.sy)>6)hand.moved=true;
 if(hand.type==='rotate'&&hand.moved){
  const ds=(x-hand.x)/w*5;
  spin+=ds;speed=clamp(ds*24,-2.4,2.4);tilt=clamp(tilt+(y-hand.y)*4/h,-1.42,1.42)
 }
 if(hand.type==='paint'||hand.type==='pull'){
  for(let f=0;f<1;f+=.23)tail(mix(hand.x,x,f),mix(hand.y,y,f),hand.i??5)
 }
 hand.x=x;hand.y=y
}
function release(e){
 if(!hand||e.pointerId!==hand.id)return;
 const {type,moved,x,y,i}=hand;hand=null;
 if(type==='paint'){
  if(!moved||onTree(x,y))receive(i,moved?y:apex+L*destinations[i]);
  else hint('拖到树上松手，或轻点星屑')
 }else if(!moved&&type!=='pull'){
  if(galaxy||onTree(x,y)){takeOver();expand();manual=!galaxy}
  else {wake();if(!selfPlay){manual=true;hint('拖动星屑为树上色，轻点树身展开银河')}}
 }
}
buttons.forEach((b,i)=>{
 b.onpointerdown=e=>start(e,i);
 b.onclick=e=>{if(!e.detail)receive(i,apex+L*destinations[i])}
});
canvas.onpointerdown=e=>start(e,null);
canvas.oncontextmenu=e=>e.preventDefault();
window.addEventListener('pointermove',move);
window.addEventListener('pointerup',release);
window.addEventListener('pointercancel',()=>hand=null);
window.addEventListener('blur',()=>hand=null);
function options(){hand=null;menu.showModal()}
$('#menu').onclick=options;
$('#close').onclick=()=>{menu.close();wake()};
$('#again').onclick=()=>{menu.close();reset(true)};
$('#play').onclick=()=>{menu.close();reset(false);wake()};
document.addEventListener('keydown',e=>{
 if(menu.open)return;
 if(e.key==='?'||e.key==='h')options();
 if(e.key==='r')reset(true);
 if(e.key==='Escape'&&galaxy){takeOver();expand();manual=true}
 if(e.target===canvas||e.target===document.body){
  if((e.key==='Enter'||e.key===' ')&&film<0){e.preventDefault();takeOver();expand();manual=!galaxy}
  if(galaxy&&e.key.startsWith('Arrow')){
   spin+=e.key==='ArrowRight'?.2:e.key==='ArrowLeft'?-.2:0;tilt+=e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0
  }
 }
});
let last=performance.now();
function frame(now){
 const dt=clamp((now-last)*.001,0,.092);last=now;
 if(!menu.open&&!document.hidden){
  time+=dt;timeline(dt);camera(film);
  ground();particles();topper();fireworks();flakes();shapes();comets();flush();
  document.body.classList.toggle('manual',manual);
  document.body.classList.toggle('wake',wakeUntil>time);
  $('#tip').style.opacity=hintUntil>time?1:0
 }
 requestAnimationFrame(frame)
}
Promise.race([new Promise(resolve=>{
 const bg=new Image();bg.onload=bg.onerror=resolve;bg.src=phone?'phone.webp':'sky.webp'
}),new Promise(resolve=>setTimeout(resolve,1200))]).then(()=>{last=performance.now();requestAnimationFrame(frame)});
