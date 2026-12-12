// Capa de ejércitos y efectos de batalla sobre el mapa.
// Cada grupo de tropas de un país en un lugar se dibuja como una ficha redonda
// con su bandera; el tamaño crece con la fuerza total. Incluye la vista previa
// de rutas al arrastrar, los efectos de conquista y los avisos de guerra.
import {atlasById,mapToScreen,withCountry} from './worldMap.js?u7';
import {stance,findPath} from '../sim/army.js?u7';
import {ISO2} from '../data/iso2.js?u7';
import {ease,rr,alpha,icon} from './fx.js?u7';
import {fmtK} from '../sim/military.js?u7';

const STANCE_COLOR={own:'#5fe3ea',ally:'#7aa8ff',war:'#ff5d7e',neutral:'#e3bc82'};
export const stanceColor=s=>STANCE_COLOR[s]??'#e3bc82';
const flags=new Map();let emojiOK=null;
function hash(id){let v=0;for(const ch of id)v=(v*31+ch.charCodeAt(0))>>>0;return v;}
function makeCanvas(w,h){const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');c.width=w;c.height=h;return c;}
const EMOJI_FONT='"Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji","Twemoji Mozilla",sans-serif';
function emojiFlag(a2){return String.fromCodePoint(...[...a2].map(c=>0x1F1E6+c.charCodeAt(0)-65));}
function supportsFlags(){if(emojiOK!==null)return emojiOK;try{const c=makeCanvas(40,40),x=c.getContext('2d');x.font=`32px ${EMOJI_FONT}`;x.textAlign='center';x.textBaseline='middle';x.fillText(emojiFlag('ES'),20,20);const d=x.getImageData(0,0,40,40).data;let colorful=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>100&&Math.abs(d[i]-d[i+1])>70)colorful++;emojiOK=colorful>30;}catch{emojiOK=false;}return emojiOK;}
// Imagen de bandera de 96×96 lista para recortar en círculo.
export function flagImage(id,name=''){if(flags.has(id))return flags.get(id);const S=96,c=makeCanvas(S,S),x=c.getContext('2d'),a2=ISO2[id];const h=hash(id)%360;x.fillStyle=`hsl(${h} 45% 34%)`;x.fillRect(0,0,S,S);
  if(a2&&supportsFlags()){x.font=`${S*1.5}px ${EMOJI_FONT}`;x.textAlign='center';x.textBaseline='middle';x.fillText(emojiFlag(a2),S/2,S/2+S*.06);}
  else{const g=x.createLinearGradient(0,0,S,S);g.addColorStop(0,`hsl(${h} 55% 46%)`);g.addColorStop(1,`hsl(${(h+40)%360} 50% 26%)`);x.fillStyle=g;x.fillRect(0,0,S,S);x.fillStyle=`hsl(${(h+180)%360} 60% 70% / .35)`;x.beginPath();x.moveTo(0,S*.62);x.lineTo(S,S*.38);x.lineTo(S,S*.58);x.lineTo(0,S*.82);x.fill();x.fillStyle='#f6f2e8';x.font=`700 ${S*.36}px Oxanium,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText((a2??name.slice(0,2)).toUpperCase(),S/2,S/2+2);}
  flags.set(id,c);return c;}

const fmt=fmtK;

// Agrupa los ejércitos visibles en fichas con posición en el mapa.
export function computeBalls(world,{view,zoom,pan,selected}){const groups=new Map(),me=world.player;
  for(const a of world.armies){const moving=a.order?.kind==='march'&&a.order.path?.length,next=moving?a.order.path[0]:null,key=moving?`${a.country}|${a.cell}>${next}`:`${a.country}|${a.cell}`;let g=groups.get(key);if(!g){g={key,country:a.country,cell:a.cell,next,travel:0,units:[],strength:0,path:moving?a.order.path:null,target:moving?a.order.target:null};groups.set(key,g);}g.units.push(a);g.strength+=a.strength;g.travel=Math.max(g.travel,a.travel??0);}
  const out=[],perCell=new Map();
  for(const g of groups.values()){const st=me?stance(world,me,g.country):'neutral';const sel=world.cells[selected]?.controller;const visible=g.country===me||st==='war'||(st==='ally'&&zoom>=1.6)||zoom>=2.6||g.country===sel;if(!visible)continue;const a=atlasById.get(g.cell)?.anchor;if(!a)continue;let mx=a[0],my=a[1];if(g.next){const b=atlasById.get(g.next)?.anchor;if(b){const t=Math.min(1,g.travel);mx=a[0]+(b[0]-a[0])*t;my=a[1]+(b[1]-a[1])*t;}}
    const p=mapToScreen(mx,my,view,zoom,pan);if(p.x<view.x-60||p.x>view.x+view.w+60||p.y<view.y-60||p.y>view.y+view.h+60)continue;const n=perCell.get(g.cell)??0;perCell.set(g.cell,n+1);const zs=Math.max(.9,Math.min(1.45,.82+zoom*.05));const r=Math.max(10,Math.min(40,8+2.3*Math.pow(Math.max(g.strength,.05),.35)))*zs*(g.country===me||st==='war'?1:.82);if(!g.next&&n){const ang=n*2.3;p.x+=Math.cos(ang)*r*1.5;p.y+=Math.sin(ang)*r*1.5;}
    const nextCtrl=g.next?world.cells[g.next]?.controller:null,combat=!!g.next&&me&&stance(world,g.country,nextCtrl)==='war'||(world.cells[g.cell]?.controller!==g.country&&stance(world,g.country,world.cells[g.cell]?.controller)==='war');
    let dir=null;if(g.next){const b=atlasById.get(g.next)?.anchor;if(b){const q=mapToScreen(b[0],b[1],view,zoom,pan),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1;dir={x:dx/d,y:dy/d};}}
    out.push({...g,dir,x:p.x,y:p.y-r*.2,r,stance:g.country===me?'own':st,combat,intruding:me&&g.country===me&&stance(world,me,world.cells[g.cell]?.controller)==='neutral'});}
  // Recolocación: separa las fichas que se solapan para que todas se vean.
  for(let it=0;it<4;it++)for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++){const a=out[i],b=out[j],dx=b.x-a.x,dy=b.y-a.y,min=a.r+b.r+5;if(Math.abs(dx)>min||Math.abs(dy)>min)continue;const d=Math.hypot(dx,dy)||.01;if(d>=min)continue;const wa=a.next?.15:a.country===me?.35:1,wb=b.next?.15:b.country===me?.35:1,push=(min-d)/(wa+wb),ux=dx/d,uy=dy/d;a.x-=ux*push*wa;a.y-=uy*push*wa;b.x+=ux*push*wb;b.y+=uy*push*wb;}
  return out.sort((a,b)=>(a.country===me)-(b.country===me)||a.r-b.r);}

// Posición suavizada por ficha para que el movimiento sea fluido entre días.
const smooth=new Map();
export function smoothBalls(balls,now){const seen=new Set();for(const b of balls){const id=b.units[0].id;seen.add(id);const s=smooth.get(id);if(!s||Math.hypot(s.x-b.x,s.y-b.y)>220){smooth.set(id,{x:b.x,y:b.y,str:b.strength,pop:0,t:now});continue;}const dt=Math.min(.25,(now-s.t)/1000*6);s.t=now;s.x+=(b.x-s.x)*dt;s.y+=(b.y-s.y)*dt;if(b.strength>s.str+1)s.pop=now;s.str=b.strength;b.x=s.x;b.y=s.y;b.pop=s.pop;}for(const k of smooth.keys())if(!seen.has(k))smooth.delete(k);return balls;}

const sprites=new Map();
function ballSprite(country,r,col,name,label='',count=1){const R=Math.round(r*2)/2,key=`${country}|${R}|${col}|${label}|${count}`;let c=sprites.get(key);if(c)return c;const k=2,S=Math.ceil((R+6)*2*k),cv=makeCanvas(S,Math.ceil((R+6)*2*k+12*k)),x=cv.getContext('2d');x.scale(k,k);const cx=R+6,cy=R+6;x.fillStyle='#00000066';x.beginPath();x.ellipse(cx,cy+R*.92,R*.85,R*.28,0,0,7);x.fill();x.fillStyle='#0a1222';x.beginPath();x.arc(cx,cy,R+3,0,7);x.fill();x.save();x.beginPath();x.arc(cx,cy,R,0,7);x.clip();x.drawImage(flagImage(country,name),cx-R,cy-R,R*2,R*2);const gl=x.createRadialGradient(cx-R*.4,cy-R*.5,0,cx-R*.2,cy-R*.3,R*1.4);gl.addColorStop(0,'#ffffff70');gl.addColorStop(.45,'#ffffff12');gl.addColorStop(1,'#00000055');x.fillStyle=gl;x.fillRect(cx-R,cy-R,R*2,R*2);x.restore();x.strokeStyle=col;x.lineWidth=2.6;x.beginPath();x.arc(cx,cy,R+1.3,0,7);x.stroke();if(label){x.font='700 11px Oxanium,sans-serif';const lw=x.measureText(label).width+14;rr(x,cx-lw/2,cy+R-2,lw,17,8.5);x.fillStyle='#0a1222ee';x.fill();x.strokeStyle=alpha(col,.8);x.lineWidth=1;x.stroke();x.fillStyle='#f0f2ff';x.textAlign='center';x.fillText(label,cx,cy+R+10.5);}if(count>1){x.fillStyle=col;x.beginPath();x.arc(cx+R*.78,cy-R*.78,8,0,7);x.fill();x.fillStyle='#0a1222';x.font='700 9px Oxanium,sans-serif';x.textAlign='center';x.fillText(String(count),cx+R*.78,cy-R*.78+3.2);}if(sprites.size>800)sprites.clear();sprites.set(key,cv);return cv;}
export function drawBall(ctx,b,now,{highlight=false,ghost=false,fancy=true,name=''}={}){if(!highlight&&!b.combat&&!ghost){const col=stanceColor(b.stance),pop=b.pop?1+.22*Math.max(0,1-(now-b.pop)/450)*Math.sin(Math.min(1,(now-b.pop)/450)*Math.PI):1,bob=b.next?Math.sin(now/160+b.x)*1.6:0,R=Math.round(b.r*2)/2,sp=ballSprite(b.country,b.r,col,name,fmt(b.strength),b.units.length),sc=pop;ctx.drawImage(sp,b.x-(R+6)*sc,b.y+bob-(R+6)*sc,sp.width/2*sc,sp.height/2*sc);if(b.next||b.intruding)ballExtras(ctx,b,now,col,b.r*pop,b.x,b.y+bob,true);return;}const col=stanceColor(b.stance),pop=b.pop?1+.22*Math.max(0,1-(now-b.pop)/450)*Math.sin(Math.min(1,(now-b.pop)/450)*Math.PI):1,bob=b.next?Math.sin(now/160+b.x)*1.6:0,r=b.r*pop,x=b.x,y=b.y+bob;
  ctx.save();if(ghost)ctx.globalAlpha*=.55;
  ctx.fillStyle='#00000066';ctx.beginPath();ctx.ellipse(x,b.y+b.r*.92,r*.85,r*.28,0,0,7);ctx.fill();
  if(fancy&&(highlight||b.combat)){ctx.shadowColor=b.combat?'#ff4d6d':col;ctx.shadowBlur=highlight?26:16+6*Math.sin(now/120);}
  ctx.fillStyle='#0a1222';ctx.beginPath();ctx.arc(x,y,r+3,0,7);ctx.fill();ctx.shadowBlur=0;ctx.shadowColor='transparent';
  ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.clip();ctx.drawImage(flagImage(b.country,name),x-r,y-r,r*2,r*2);const gl=ctx.createRadialGradient(x-r*.4,y-r*.5,0,x-r*.2,y-r*.3,r*1.4);gl.addColorStop(0,'#ffffff70');gl.addColorStop(.45,'#ffffff12');gl.addColorStop(1,'#00000055');ctx.fillStyle=gl;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
  ctx.strokeStyle=col;ctx.lineWidth=highlight?3.5:2.6;ctx.beginPath();ctx.arc(x,y,r+1.3,0,7);ctx.stroke();
  ballExtras(ctx,b,now,col,r,x,y);ctx.restore();}
function ballExtras(ctx,b,now,col,r,x,y,spriteDone=false){ctx.save();
  if(b.next&&b.dir){for(let i=0;i<5;i++){const t=((now/240)+i/5)%1,dd=r+6+t*26;ctx.fillStyle=alpha(col,.55*(1-t));ctx.beginPath();ctx.arc(x-b.dir.x*dd,y-b.dir.y*dd,2.6*(1-t)+.8,0,7);ctx.fill();}}
  if(b.next){ctx.strokeStyle=alpha(col,.5);ctx.lineWidth=1.5;ctx.setLineDash([3,4]);ctx.lineDashOffset=-now/40;ctx.beginPath();ctx.arc(x,y,r+6,0,7);ctx.stroke();ctx.setLineDash([]);}
  if(!spriteDone){const label=fmt(b.strength);ctx.font='700 11px Oxanium,sans-serif';const lw=ctx.measureText(label).width+14;rr(ctx,x-lw/2,y+r-2,lw,17,8.5);ctx.fillStyle='#0a1222ee';ctx.fill();ctx.strokeStyle=alpha(col,.8);ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#f0f2ff';ctx.textAlign='center';ctx.fillText(label,x,y+r+10.5);ctx.textAlign='left';
  if(b.units.length>1){ctx.fillStyle=col;ctx.beginPath();ctx.arc(x+r*.78,y-r*.78,8,0,7);ctx.fill();ctx.fillStyle='#0a1222';ctx.font='700 9px Oxanium,sans-serif';ctx.textAlign='center';ctx.fillText(String(b.units.length),x+r*.78,y-r*.78+3.2);ctx.textAlign='left';}}
  if(b.combat){const k=Math.sin(now/90)*.18;ctx.save();ctx.translate(x-r*.8,y-r*.85);ctx.rotate(k);ctx.fillStyle='#ff4d6d';ctx.beginPath();ctx.arc(0,0,9,0,7);ctx.fill();icon(ctx,'swords',0,0,12,'#fff',2.4);ctx.restore();for(let i=0;i<4;i++){const t=((now/380)+i/4)%1,a=i*1.7+Math.floor(now/380)*2.1;ctx.fillStyle=`rgba(255,${180-120*t|0},90,${1-t})`;ctx.beginPath();ctx.arc(x+Math.cos(a)*(r+4+t*14),y+Math.sin(a)*(r+4+t*14),2.2*(1-t)+.5,0,7);ctx.fill();}}
  if(b.intruding){ctx.save();ctx.translate(x+r*.82,y+r*.15);ctx.fillStyle='#e3bc82';ctx.beginPath();ctx.arc(0,0,8,0,7);ctx.fill();icon(ctx,'alert',0,0,11,'#0a1222',2.4);ctx.restore();}
  ctx.restore();}

// Ruta en pantalla con tramos coloreados según quién controla cada país.
export function drawRoute(ctx,world,from,path,{view,zoom,pan},now,strong=false){if(!path?.length)return;let prev=atlasById.get(from)?.anchor;if(!prev)return;const me=world.player;ctx.save();ctx.lineCap='round';
  for(const id of path){const a=atlasById.get(id)?.anchor;if(!a)continue;const p0=mapToScreen(prev[0],prev[1],view,zoom,pan),p1=mapToScreen(a[0],a[1],view,zoom,pan),st=stance(world,me,world.cells[id]?.controller),col=stanceColor(st);ctx.strokeStyle='#0a1222aa';ctx.lineWidth=strong?7:5;ctx.beginPath();ctx.moveTo(p0.x,p0.y);ctx.lineTo(p1.x,p1.y);ctx.stroke();ctx.strokeStyle=alpha(col,strong?.95:.55);ctx.lineWidth=strong?3.4:2;ctx.setLineDash(strong?[10,7]:[5,7]);ctx.lineDashOffset=-now/(strong?28:45);ctx.beginPath();ctx.moveTo(p0.x,p0.y);ctx.lineTo(p1.x,p1.y);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=col;ctx.beginPath();ctx.arc(p1.x,p1.y,strong?4:2.6,0,7);ctx.fill();prev=a;}
  const last=atlasById.get(path[path.length-1])?.anchor;if(last&&strong){const p=mapToScreen(last[0],last[1],view,zoom,pan),dx=p.x-mapToScreen(prev[0],prev[1],view,zoom,pan).x;void dx;}
  ctx.restore();}

// Información de la acción al soltar las tropas sobre un país.
export function dropInfo(world,from,target){const me=world.player,ctrl=world.cells[target]?.controller,st=stance(world,me,ctrl),path=findPath(world,from,target);if(!path)return {ok:false,st,path:null,title:'SIN RUTA',sub:'No se puede llegar a ese país',icon:'close'};
  const crosses=path.slice(0,-1).map(id=>stance(world,me,world.cells[id]?.controller));const risky=crosses.includes('neutral'),fights=crosses.includes('war');
  if(st==='own')return {ok:true,st,path,title:path.length?'MOVER Y DEFENDER':'QUEDARSE AQUÍ',sub:risky?'La ruta cruza países neutrales: sufrirás bajas':fights?'La ruta atraviesa territorio enemigo':`${path.length} ${path.length===1?'etapa':'etapas'} · territorio propio`,icon:'shield'};
  if(st==='ally')return {ok:true,st,path,title:'DESPLEGAR EN ALIADO',sub:risky?'La ruta cruza países neutrales':'Paso libre por acuerdo militar',icon:'globe'};
  if(st==='war')return {ok:true,st,path,title:'¡ATACAR!',sub:`Conquistar ${world.countries[ctrl]?.name??''}`,icon:'swords'};
  return {ok:true,st,path,title:'ENTRAR SIN PERMISO',sub:'Neutral: tus tropas sufrirán bajas y puede estallar la guerra. Declárala en Diplomacia para atacar.',icon:'alert'};}

// ── Efectos de batalla ──────────────────────────────────────────────────────
export const fxList=[];
export function pushFx(fx){fxList.push({t:performance.now(),...fx});if(fxList.length>40)fxList.shift();}
export function drawMapFx(ctx,world,{view,zoom,pan},now){for(let i=fxList.length-1;i>=0;i--){const f=fxList[i],age=(now-f.t)/1000;if(age>(f.life??2.6)){fxList.splice(i,1);continue;}
  if(f.type==='conquest'){const a=atlasById.get(f.cell)?.anchor;if(!a)continue;const p=mapToScreen(a[0],a[1],view,zoom,pan),col=f.color;
    withCountry(ctx,f.cell,view,zoom,pan,(path,sx)=>{const k=Math.max(0,1-age/1.6);ctx.fillStyle=alpha(col,.55*k*(0.6+.4*Math.sin(age*18)));ctx.fill(path,'evenodd');ctx.strokeStyle=alpha('#ffffff',.9*k);ctx.lineWidth=2.5/sx;ctx.stroke(path);});
    for(let k=0;k<3;k++){const t=age-k*.18;if(t<0||t>1.2)continue;const e=ease.out(t/1.2);ctx.strokeStyle=alpha(col,.8*(1-t/1.2));ctx.lineWidth=3*(1-t/1.2)+.5;ctx.beginPath();ctx.arc(p.x,p.y,8+e*70,0,7);ctx.stroke();}
    for(let k=0;k<14;k++){const t=Math.min(1,age/1.1),ang=k/14*Math.PI*2+f.seed,d=ease.out(t)*(40+(k%3)*16);ctx.fillStyle=alpha(k%2?col:'#ffe9a8',1-t);ctx.beginPath();ctx.arc(p.x+Math.cos(ang)*d,p.y+Math.sin(ang)*d-t*10,3*(1-t)+.6,0,7);ctx.fill();}
    if(f.text){const t=Math.min(1,age/2.4),y=p.y-30-ease.out(t)*34,a=age<.25?age/.25:1-Math.max(0,(age-1.8)/.8);ctx.save();ctx.globalAlpha*=Math.max(0,a);ctx.font='700 20px Oxanium,sans-serif';ctx.textAlign='center';ctx.lineWidth=5;ctx.strokeStyle='#0a1222';ctx.strokeText(f.text,p.x,y);ctx.fillStyle=col;ctx.fillText(f.text,p.x,y);if(f.sub){ctx.font='700 12px Oxanium,sans-serif';ctx.lineWidth=4;ctx.strokeText(f.sub,p.x,y+18);ctx.fillStyle='#f0f2ff';ctx.fillText(f.sub,p.x,y+18);}ctx.restore();}}
  else if(f.type==='lost'){const a=atlasById.get(f.cell)?.anchor;if(!a)continue;const p=mapToScreen(a[0],a[1],view,zoom,pan);for(let k=0;k<9;k++){const t=Math.min(1,age/1.6),ang=k*.7+f.seed;ctx.fillStyle=`rgba(120,120,135,${.5*(1-t)})`;ctx.beginPath();ctx.arc(p.x+Math.cos(ang)*t*26,p.y+Math.sin(ang)*t*14-t*26,6+t*12,0,7);ctx.fill();}ctx.save();ctx.globalAlpha*=Math.max(0,1-age/1.8);ctx.font='700 14px Oxanium,sans-serif';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#0a1222';ctx.strokeText(f.text??'TROPAS PERDIDAS',p.x,p.y-30-age*12);ctx.fillStyle='#ff7a93';ctx.fillText(f.text??'TROPAS PERDIDAS',p.x,p.y-30-age*12);ctx.restore();}
  else if(f.type==='drop'){const a=atlasById.get(f.cell)?.anchor;if(!a)continue;const p=mapToScreen(a[0],a[1],view,zoom,pan),t=age/.7;if(t>1)continue;ctx.strokeStyle=alpha(f.color,1-t);ctx.lineWidth=3;ctx.beginPath();ctx.arc(p.x,p.y,10+ease.out(t)*34,0,7);ctx.stroke();}}}

// Pancarta central para guerra, paz y grandes momentos (en coordenadas 1280×720).
export function drawBanners(ctx,now,W,H){for(let i=fxList.length-1;i>=0;i--){const f=fxList[i];if(f.type!=='banner')continue;const age=(now-f.t)/1000,life=f.life??3;if(age>life){fxList.splice(i,1);continue;}const ein=ease.back(Math.min(1,age/.45)),out=Math.min(1,(life-age)/.5),col=f.color;
  ctx.save();ctx.globalAlpha*=out;const vg=ctx.createRadialGradient(W/2,H/2,H*.25,W/2,H/2,H*.9);vg.addColorStop(0,'#00000000');vg.addColorStop(1,alpha(col,.28*Math.max(0,1-age/1.2)));ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
  const bw=W*ein,y=H*.36;const g=ctx.createLinearGradient(W/2-bw/2,0,W/2+bw/2,0);g.addColorStop(0,alpha('#0a1222',0));g.addColorStop(.2,'#0a1222ee');g.addColorStop(.8,'#0a1222ee');g.addColorStop(1,alpha('#0a1222',0));ctx.fillStyle=g;ctx.fillRect(W/2-bw/2,y-58,bw,116);const lg=ctx.createLinearGradient(W/2-bw/2,0,W/2+bw/2,0);lg.addColorStop(0,alpha(col,0));lg.addColorStop(.5,col);lg.addColorStop(1,alpha(col,0));ctx.fillStyle=lg;ctx.fillRect(W/2-bw/2,y-58,bw,2);ctx.fillRect(W/2-bw/2,y+56,bw,2);
  const s=1+.25*Math.max(0,1-age/.35);ctx.translate(W/2,y);ctx.scale(s,s);ctx.textAlign='center';ctx.shadowColor=col;ctx.shadowBlur=24;ctx.fillStyle=col;ctx.font='700 54px Oxanium,sans-serif';ctx.fillText(f.title,0,6);ctx.shadowBlur=0;ctx.fillStyle='#f0f2ff';ctx.font='700 16px Oxanium,sans-serif';ctx.fillText(f.sub??'',0,38);ctx.restore();}}
export function shakeOffset(now){let m=0;for(const f of fxList)if(f.shake){const age=(now-f.t)/1000;if(age<f.shake)m=Math.max(m,(1-age/f.shake)*f.amp);}return m?{x:(Math.random()-.5)*m*2,y:(Math.random()-.5)*m*2}:{x:0,y:0};}
