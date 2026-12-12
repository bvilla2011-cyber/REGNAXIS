// Paneles Canvas del sistema presidencial: gobierno, gabinete, leyes, parlamento,
// elecciones, tarjeta de acontecimientos y elección de partido.
import {INDICATOR_LABELS,REGIME_LABELS,PORTFOLIOS,LAWS,parliamentSupport,partyById,lawVotes,proposeLaw,replaceMinister,proposePact,pactDemand,negotiate,declareEmergency,callSnapElection,censureMotion,requestBailout,setCampaignFocus,campaignRally,CAMPAIGN_FOCUS,canCommand,setupHuman,personName,TERM_DAYS} from '../sim/government.js?u7';
import {FAMILIES} from '../data/politicsData.js?u7';
import {rr,icon,alpha,ease} from './fx.js?u7';
import {resolveEvent,TEMPLATES} from '../sim/events.js?u7';

export function createPoliticsUI(api){
  const {ctx,text,panel,button,C,notify,hit}=api;const ui={tab:'summary',lawPage:0,party:null,cand:{},collapsed:false,eventIndex:0,result:null,resultUntil:0,setup:null};
  const pct=v=>`${(v*100).toFixed(1)} %`;
  function wrap(value,x,y,maxW,size=13,color=C.muted,lh=18,maxLines=6,weight=600){ctx.font=`${weight>=700?700:600} ${size}px "Space Grotesk",system-ui`;const words=String(value).split(/\s+/);let line='',lines=[];for(const w of words){const test=line?line+' '+w:w;if(ctx.measureText(test).width>maxW&&line){lines.push(line);line=w;}else line=test;}if(line)lines.push(line);if(lines.length>maxLines){lines=lines.slice(0,maxLines);lines[maxLines-1]=lines[maxLines-1].replace(/.{0,3}$/,'…');}lines.forEach((l,i)=>text(l,x,y+i*lh,size,color,weight));return lines.length*lh;}
  function bar(x,y,w,value,color,max=100){const f=Math.max(0,Math.min(1,value/max));ctx.fillStyle='#22304d';rr(ctx,x,y,w,6,3);ctx.fill();if(f>0){const g=ctx.createLinearGradient(x,0,x+w*f,0);g.addColorStop(0,color+'88');g.addColorStop(1,color);ctx.fillStyle=g;rr(ctx,x,y,Math.max(6,w*f),6,3);ctx.fill();}}
  const tone=(key,v)=>{const bad=['corr','unemp','infl','ineq','protest'].includes(key);const norm=key==='unemp'?v/0.2:key==='infl'?v/0.1:key==='growth'?.5+v/0.08:key==='parliament'?v:v/100;const good=bad?1-norm:norm;return good>.6?C.cyan:good>.4?C.gold:C.red;};
  function indicators(world,id){const c=world.countries[id],g=c.gov,i=g.ind;return [['popularity',i.popularity],['trust',i.trust],['stab',c.stability??0],['corr',i.corr],['parliament',parliamentSupport(g)],['unemp',c.unemployment??i.unemp],['infl',c.inflation??0],['growth',c.growth??0],['qol',i.qol],['sec',i.sec],['ineq',i.ineq],['unions',i.unions],['business',i.business],['protest',i.protest]];}
  const fmtInd=(k,v)=>['unemp','infl','growth'].includes(k)?pct(v):k==='parliament'?`${(v*100).toFixed(0)} %`:v.toFixed(0);
  const roleLabel=(g)=>!g.human?'—':g.human.role==='president'?(g.regime==='autocracy'?'LÍDER SUPREMO':'PRESIDENTE'):'LÍDER DE LA OPOSICIÓN';
  const act=(fn,ok)=>()=>{try{const r=fn();if(ok)notify(typeof ok==='function'?ok(r):ok);}catch(e){notify(e.message);}};

  function drawGovernment(world){
    const id=world.player;const c=world.countries[id],g=c?.gov;if(!g){text('Elige un país para gobernar.',867,200,13,C.muted);return;}
    const tabs=[['summary','RESUMEN'],['cabinet','GABINETE'],['laws','LEYES'],['parliament','CÁMARA'],['elections','URNAS']];
    tabs.forEach(([k,l],i)=>{const x=865+i*75,on=ui.tab===k;panel(x,166,71,30,on?C.gold:C.violet,.95);text(l,x+35.5,186,10,on?C.gold:C.white,700,'center');hit({x,y:166,w:71,h:30,fn:()=>{ui.tab=k;}});});
    if(ui.tab==='summary')summary(world,id,c,g);else if(ui.tab==='cabinet')cabinet(world,id,g);else if(ui.tab==='laws')laws(world,id,g);else if(ui.tab==='parliament')parliament(world,id,c,g);else elections(world,id,g);
  }
  function summary(world,id,c,g){
    const own=partyById(g,g.human?.party),leader=partyById(g,g.leaderParty);
    text(`${roleLabel(g)} · ${g.human?.name??g.leader?.name??''}`.slice(0,44),866,222,14,C.white,700);
    text(`${own?.name??leader?.name??''} · ${REGIME_LABELS[g.regime]}`.slice(0,56),866,241,11,C.muted);
    const next=g.nextElection!=null?`Elecciones en ${Math.max(0,g.nextElection-world.day)} días`:'Sin elecciones';text(`${g.human?.role==='president'?`Día ${world.day-g.since} de mandato · `:`Gobierna ${g.leader?.name??'—'} · `}${next}${g.emergency?' · EMERGENCIA':''}`.slice(0,62),866,259,11,g.emergency?C.red:C.gold,700);
    indicators(world,id).forEach(([k,v],n)=>{const x=866+(n%2)*188,y=276+Math.floor(n/2)*40;text((k==='parliament'?'Apoyo parlam.':INDICATOR_LABELS[k]).slice(0,19),x,y+12,10,C.muted,700);text(fmtInd(k,v),x+178,y+12,12,tone(k,v),700,'right');bar(x,y+19,178,k==='parliament'?v*100:['unemp'].includes(k)?v*500:k==='infl'?v*1000:k==='growth'?50+v*1250:v,tone(k,v));});
    const p=g.human?.personal;if(p)text(`Tu salud ${p.health.toFixed(0)} · Estrés ${p.stress.toFixed(0)} · Edad ${Math.floor(p.age)} · Fondos ${g.human.funds.toFixed(0)}`,866,575,11,C.muted,700);
    const promises=g.human?.promises??[];if(promises.length)text(`Promesa: ${promises.map(x=>`${x.text} ${x.kept?'✓':'✗'}`).join(' · ')}`.slice(0,64),866,597,10,C.gold,700);
  }
  function cabinet(world,id,g){
    const president=canCommand(world,id)&&g.human;text(president?'Competencia mejora su área · corrupción = escándalos':'Gabinete del gobierno actual.',866,220,10,C.muted);
    Object.entries(PORTFOLIOS).forEach(([key,info],i)=>{const y=232+i*61,m=g.ministers[key];if(!m)return;panel(865,y,374,56,C.violet,.9);const party=partyById(g,m.party);
      text(`${info.label.toUpperCase()} · ${m.name}`.slice(0,30),876,y+18,12,C.white,700);text(`${party?.short??''} · Compet. ${(m.competence*100).toFixed(0)} · Corrup. ${(m.corruption*100).toFixed(0)} %`,876,y+36,10,m.corruption>.45?C.red:C.muted);text(info.effect,876,y+50,9,C.muted);
      if(president&&g.candidates?.[key]?.length){const idx=(ui.cand[key]??0)%g.candidates[key].length,cand=g.candidates[key][idx];text(`${cand.name.split(' ')[0]} ★${(cand.competence*100).toFixed(0)} ⚠${(cand.corruption*100).toFixed(0)}`,1093,y+18,10,C.gold,700);button('⟳',1093,y+25,34,26,()=>{ui.cand[key]=idx+1;},C.violet);button('NOMBRAR',1131,y+25,102,26,act(()=>replaceMinister(world,id,key,idx),r=>`Nuevo ministro de ${info.label}: ${r.name}`),C.gold);}});
  }
  function laws(world,id,g){
    const entries=Object.entries(LAWS).filter(([,l])=>!l.regime||l.regime===g.regime||g.laws[l]),per=5,pages=Math.ceil(entries.length/per);ui.lawPage%=pages;const president=canCommand(world,id)&&g.human;
    text(g.regime==='autocracy'?'Las leyes se aprueban por decreto (cuesta confianza).':`Debate de 14 días y votación: necesitas más de ${Math.floor(g.seats/2)} de ${g.seats} escaños.`,866,220,10,C.muted);
    entries.slice(ui.lawPage*per,ui.lawPage*per+per).forEach(([lawId,law],i)=>{const y=232+i*66,active=!!g.laws[lawId],pending=g.pending.find(p=>p.law===lawId);panel(865,y,374,60,active?C.cyan:pending?C.gold:C.violet,.9);
      text(law.name.slice(0,34),876,y+18,12,C.white,700);text(`${law.cat} · ${law.desc}`.slice(0,54),876,y+35,9,C.muted);
      const v=g.regime==='autocracy'?null:lawVotes(world,id,lawId,active);text(active?'VIGENTE':pending?`VOTACIÓN DÍA ${pending.day}`:v?`Apoyo previsto ${v.yes}/${v.total}`:'DECRETO',876,y+52,10,active?C.cyan:pending?C.gold:v&&v.passes?C.cyan:C.red,700);
      if(president&&!pending)button(active?'DEROGAR':'PROPONER',1135,y+15,98,30,act(()=>proposeLaw(world,id,lawId,{repeal:active}),r=>r.decree?'Decreto firmado':`Votación el día ${r.day}`),active?C.red:C.gold);});
    button(`PÁGINA ${ui.lawPage+1}/${pages} →`,865,566,180,34,()=>{ui.lawPage=(ui.lawPage+1)%pages;},C.violet);
    const last=g.lastVotes?.at(-1);if(last)text(`Última votación: ${LAWS[last.law]?.name.slice(0,20)} ${last.passes?'APROBADA':'RECHAZADA'} (${last.yes})`,1053,588,9,last.passes?C.cyan:C.red,700);
  }
  function hemicycle(g,cx,cy,r1,r2){let a=Math.PI;const sorted=[...g.parties].sort((x,y)=>x.econ-y.econ);for(const p of sorted){const span=Math.PI*p.seats/Math.max(1,g.seats);ctx.beginPath();ctx.arc(cx,cy,r1,a,a+span);ctx.arc(cx,cy,r2,a+span,a,true);ctx.closePath();ctx.fillStyle=p.color+(g.coalition.includes(p.id)||g.pacts.some(x=>x.party===p.id)?'':'77');ctx.fill();ctx.strokeStyle=p.id===g.human?.party?C.white:'#0b1426';ctx.lineWidth=p.id===g.human?.party?2:1;ctx.stroke();a+=span;}ctx.strokeStyle=C.gold;ctx.beginPath();ctx.moveTo(cx,cy-r1-6);ctx.lineTo(cx,cy-r2+4);ctx.stroke();}
  function parliament(world,id,c,g){
    if(g.regime==='autocracy'){text('Sin parlamento libre: el partido del régimen controla la cámara.',866,224,11,C.muted);}
    hemicycle(g,1052,330,104,52);text(`${g.seats} ESCAÑOS · MAYORÍA ${Math.floor(g.seats/2)+1}`,1052,350,11,C.gold,700,'center');text(`Apoyo al gobierno ${(parliamentSupport(g)*100).toFixed(0)} %`,1052,366,11,C.white,700,'center');
    const parties=[...g.parties].sort((a,b)=>b.seats-a.seats).slice(0,7);ui.party=ui.party&&partyById(g,ui.party)?ui.party:parties.find(p=>!g.coalition.includes(p.id))?.id;
    parties.forEach((p,i)=>{const y=376+i*22,role=g.coalition.includes(p.id)?'GOB':g.pacts.some(x=>x.party===p.id)?'PACTO':'OPOS';ctx.fillStyle=p.id===ui.party?'#3b3260':'#111b31';ctx.fillRect(865,y,374,20);ctx.fillStyle=p.color;ctx.fillRect(868,y+4,12,12);text(`${p.short.padEnd(4)} ${p.name}`.slice(0,30),886,y+15,10,p.id===g.human?.party?C.gold:C.white,700);text(`${p.seats} · ${(p.support*100).toFixed(1)} % · ${role}`,1234,y+15,10,C.muted,700,'right');hit({x:865,y,w:374,h:20,fn:()=>{ui.party=p.id;}});});
    const sel=partyById(g,ui.party),pres=g.human?.role==='president',y0=532;
    if(pres&&g.regime!=='autocracy'){const demand=sel?pactDemand(world,id,sel.id):null;button(`PACTAR ${sel?.short??''}${demand?' · '+LAWS[demand].name.slice(0,12):''}`.slice(0,28),865,y0,184,32,act(()=>proposePact(world,id,ui.party),r=>r.accepted?`Pacto firmado${r.demand?': '+LAWS[r.demand].name:''}`:`Rechazado: ${r.reason}`),C.cyan);button('ELECCIONES ANTICIP.',1055,y0,184,32,act(()=>callSnapElection(world,id),d=>`Elecciones el día ${d}`),C.gold);}
    if(pres){button('SINDICATOS',865,y0+38,90,32,act(()=>negotiate(world,id,'unions'),r=>`Acuerdo con sindicatos (−${r.toFixed(0)} CR)`),C.violet);button('PATRONAL',959,y0+38,90,32,act(()=>negotiate(world,id,'business'),r=>`Acuerdo con la patronal (−${r.toFixed(0)} CR)`),C.violet);button(g.emergency?'LEVANTAR EMERG.':'EMERGENCIA',1055,y0+38,92,32,act(()=>declareEmergency(world,id,!!g.emergency),r=>r?'Estado de emergencia declarado':'Emergencia levantada'),C.red);button('RESCATE',1151,y0+38,88,32,act(()=>requestBailout(world,id),r=>`Rescate: +${r.toFixed(0)} CR con austeridad`),C.gold);}
    else if(g.human){button('MOCIÓN DE CENSURA',865,y0,184,32,act(()=>censureMotion(world,id),r=>r.passes?'¡Moción aprobada! Eres presidente':'La moción fracasa'),C.red);button('MITIN (5 FONDOS)',1055,y0,184,32,act(()=>campaignRally(world,id),'Mitin celebrado: sube tu impulso'),C.gold);text('En la oposición no controlas ejército ni presupuesto.',866,y0+56,10,C.muted);}
  }
  function elections(world,id,g){
    const x=870,y=214,w=362,h=150;ctx.strokeStyle='#7493b066';ctx.strokeRect(x,y,w,h);const polls=g.polls;
    if(polls.length>1)g.parties.forEach((p,pi)=>{ctx.strokeStyle=p.color;ctx.lineWidth=p.id===g.human?.party?2.5:1.4;ctx.beginPath();polls.forEach((row,i)=>{const v=row.s[pi]??0,px=x+i/(polls.length-1)*w,py=y+h-Math.min(1,v/.6)*h;if(i)ctx.lineTo(px,py);else ctx.moveTo(px,py);});ctx.stroke();});
    else text('Las encuestas se publican cada mes.',x+10,y+30,11,C.muted);
    text('ENCUESTAS · INTENCIÓN DE VOTO',x,y-6,10,C.gold,700);
    [...g.parties].sort((a,b)=>b.support-a.support).slice(0,6).forEach((p,i)=>{const lx=866+(i%3)*124,ly=382+Math.floor(i/3)*18;ctx.fillStyle=p.color;ctx.fillRect(lx,ly-9,10,10);text(`${p.short} ${(p.support*100).toFixed(1)} %`,lx+14,ly,10,p.id===g.human?.party?C.gold:C.white,700);});
    if(g.regime==='autocracy'){text('Este régimen no celebra elecciones.',866,430,13,C.muted);return;}
    text(g.campaign?`CAMPAÑA EN CURSO · votación en ${g.nextElection-world.day} días`:`Próximas elecciones: día ${g.nextElection} (en ${g.nextElection-world.day} días)`,866,428,12,g.campaign?C.red:C.white,700);
    if(g.campaign&&g.human){if(!g.campaign.focus)Object.entries(CAMPAIGN_FOCUS).slice(0,4).forEach(([k,f],i)=>button(f.label.slice(0,20),865+(i%2)*188,440+Math.floor(i/2)*36,184,32,act(()=>setCampaignFocus(world,id,k),`Eje de campaña: ${f.label}`),C.cyan));else text(`Eje: ${CAMPAIGN_FOCUS[g.campaign.focus].label} · Promesa: ${CAMPAIGN_FOCUS[g.campaign.focus].promise}`.slice(0,60),866,452,11,C.gold,700);button('MITIN (5 FONDOS)',865,514,184,32,act(()=>campaignRally(world,id),'Mitin: más impulso de campaña'),C.gold);}
    const r=g.lastElection;if(r?.results?.length){text(`ÚLTIMAS ELECCIONES (día ${r.day})`,866,568,10,C.gold,700);text(r.results.slice(0,5).map(x=>`${x.short} ${x.seats}`).join(' · ').slice(0,60),866,586,11,C.white,700);}
  }

  // ---- Tarjeta de acontecimientos: no modal, plegable, con plazo ----
  const CAT_ICON={Personal:'user','Economía':'coin','Política':'gov',Parlamento:'gov',Seguridad:'shield',Defensa:'shield',Guerra:'swords',Internacional:'globe',Social:'party',Sanidad:'heart',Desastre:'alert',Elecciones:'flag','Campaña':'flag',Partido:'party',Territorio:'flag'};
  function chips(hint,x,y,maxX){let cx=x;for(const raw of String(hint??'').split(/\s{2,}/).filter(Boolean)){const t=raw.trim(),col=t.startsWith('▲')?C.cyan:t.startsWith('▼')||t.startsWith('⚠')?C.red:C.gold;ctx.font='700 10px Oxanium,system-ui';const w=ctx.measureText(t).width+14;if(cx+w>maxX)break;rr(ctx,cx,y,w,17,8.5);ctx.fillStyle=alpha(col,.16);ctx.fill();ctx.strokeStyle=alpha(col,.5);ctx.lineWidth=1;ctx.stroke();text(t,cx+7,y+12.5,10,col,700);cx+=w+6;}}
  function drawEventCard(world,now){
    const g=world.player&&world.countries[world.player]?.gov;if(!g)return;const inbox=g.inbox??[];const X=14,Y=110,WD=470;
    if(ui.result&&now<ui.resultUntil){const r=ui.result,lines=r.results.slice(0,6),h=118+lines.length*22,k=Math.min(1,(ui.resultUntil-now)/8000);panel(X,Y,WD,h,C.cyan,.97);ctx.fillStyle=alpha(C.cyan,.18);ctx.beginPath();ctx.arc(X+34,Y+36,18,0,7);ctx.fill();icon(ctx,'check',X+34,Y+36,20,C.cyan,2.6);text('DECISIÓN TOMADA',X+62,Y+30,10,C.cyan,700);text(r.title.slice(0,40),X+62,Y+50,16,C.white,700);ctx.font='700 12px Oxanium,system-ui';const cw=Math.min(WD-40,ctx.measureText(r.choice).width+24);rr(ctx,X+20,Y+66,cw,24,12);ctx.fillStyle=alpha(C.gold,.16);ctx.fill();text(r.choice.slice(0,56),X+32,Y+82,12,C.gold,700);lines.forEach((l,i)=>{const bad=/-\d|baja|cae|pierde|▼/i.test(l),col=bad?C.red:C.cyan;ctx.fillStyle=col;ctx.beginPath();ctx.arc(X+28,Y+112+i*22,3,0,7);ctx.fill();text(String(l).slice(0,62),X+40,Y+116+i*22,12,C.muted);});ctx.fillStyle=alpha(C.cyan,.6);ctx.fillRect(X+10,Y+h-4,(WD-20)*k,2);button('✕',X+WD-46,Y+12,34,30,()=>{ui.result=null;},C.violet);return;}
    if(!inbox.length)return;ui.eventIndex%=inbox.length;const ev=inbox[ui.eventIndex],tpl=TEMPLATES.get(ev.tpl),crit=ev.severity==='critical',accent=crit?C.red:ev.severity==='minor'?C.cyan:C.gold,left=ev.deadline-world.day,total=Math.max(1,ev.deadline-(ev.created??world.day));
    if(ui.collapsed){const p=.5+.5*Math.sin(now/260);panel(X,Y,316,52,accent,.96);ctx.fillStyle=alpha(accent,.15+.15*p);ctx.beginPath();ctx.arc(X+30,Y+26,17,0,7);ctx.fill();ctx.save();ctx.translate(X+30,Y+26);ctx.rotate(Math.sin(now/90)*.18*p);icon(ctx,'bell',0,0,18,accent);ctx.restore();text(`${inbox.length} DECISIÓN${inbox.length>1?'ES':''} PENDIENTE${inbox.length>1?'S':''}`,X+56,Y+24,13,C.white,700);text(`Toca para abrir · quedan ${left} días`,X+56,Y+41,10.5,left<6?C.red:C.muted);hit({x:X,y:Y,w:316,h:52,fn:()=>{ui.collapsed=false;}});return;}
    const opts=ev.options;ctx.font='600 13px "Space Grotesk",system-ui';let lines=0,cur='';for(const w of String(ev.text).split(/\s+/)){const t=cur?cur+' '+w:w;if(ctx.measureText(t).width>WD-44&&cur){lines++;cur=w;}else cur=t;}if(cur)lines++;lines=Math.min(4,lines);const oy=Y+116+lines*18,h=oy-Y+opts.length*62+42;panel(X,Y,WD,h,accent,.97);
    ctx.fillStyle=alpha(accent,.18);ctx.beginPath();ctx.arc(X+36,Y+38,20,0,7);ctx.fill();icon(ctx,CAT_ICON[ev.cat]??'bell',X+36,Y+38,20,accent);text(ev.cat.toUpperCase(),X+64,Y+33,10,accent,700);if(crit){const p=.5+.5*Math.sin(now/180);rr(ctx,X+64+ev.cat.length*7.6+8,Y+20,74,19,9.5);ctx.fillStyle=alpha(C.red,.25+.3*p);ctx.fill();text('URGENTE',X+64+ev.cat.length*7.6+19,Y+34,10,C.white,700);}
    if(inbox.length>1){inbox.forEach((_,i)=>{ctx.fillStyle=i===ui.eventIndex?accent:'#ffffff30';rr(ctx,X+64+i*12,Y+44,i===ui.eventIndex?9:6,5,2.5);ctx.fill();});}
    const rx=X+WD-38,ry=Y+38,fr=Math.max(0,Math.min(1,left/total));ctx.strokeStyle='#ffffff1c';ctx.lineWidth=4;ctx.beginPath();ctx.arc(rx,ry,18,0,7);ctx.stroke();ctx.strokeStyle=left<6?C.red:accent;ctx.lineCap='round';ctx.beginPath();ctx.arc(rx,ry,18,-Math.PI/2,-Math.PI/2+Math.PI*2*fr);ctx.stroke();ctx.lineCap='butt';text(String(left),rx,ry+3,13,C.white,700,'center');text('DÍAS',rx,ry+33,8,C.muted,700,'center');
    button('—',X+WD-112,Y+22,30,28,()=>{ui.collapsed=true;},C.violet);if(inbox.length>1)button('▶',X+WD-148,Y+22,30,28,()=>{ui.eventIndex++;},C.violet);
    text(ev.title.slice(0,40),X+22,Y+92,19,C.white,700);wrap(ev.text,X+22,Y+114,WD-44,13,C.muted,18,4);
    opts.forEach((o,i)=>{const y=oy+i*62,letter='ABCDE'[i];if(o.available){const col=o.hint?.includes('⚠')?C.red:i%2?C.violet:C.cyan;button('',X+16,y,WD-32,54,()=>{try{ui.result=resolveEvent(world,world.player,ev.uid,i);ui.resultUntil=performance.now()+8000;}catch(e){notify(e.message);}},col,{icon:false});ctx.fillStyle=alpha(col,.2);ctx.beginPath();ctx.arc(X+40,y+27,14,0,7);ctx.fill();text(letter,X+40,y+32,14,col,700,'center');text(o.label.slice(0,46),X+64,y+23,13,C.white,700);chips(o.hint,X+64,y+31,X+WD-28);}else{panel(X+16,y,WD-32,54,'#56607a',.55);icon(ctx,'close',X+40,y+27,14,'#7d879c');text(o.label.slice(0,44),X+64,y+24,13,'#8590a6',700);text('No disponible ahora',X+64,y+42,10,'#7d879c',600);}});
    const fb=tpl.fallback>=0?tpl.options[tpl.fallback]?.label:'la última opción',fy=oy+opts.length*62+16;icon(ctx,'calendar',X+28,fy-4,13,left<6?C.red:C.muted);text(`Si no decides en ${left} días: ${fb}`.slice(0,66),X+42,fy,10.5,left<6?C.red:C.muted,700);
  }


  // ---- Elección de partido al empezar ----
  function startSetup(world,id){const g=world.countries[id].gov;ui.setup={id,party:g.leaderParty,found:false,family:'center',name:'',leader:personName(world),start:'power'};}
  function drawPartyScene(world,{backdrop,onStart,onBack}){
    const s=ui.setup,c=world.countries[s.id],g=c.gov;backdrop('NUEVA CAMPAÑA / TU PARTIDO Y TU LIDERAZGO');
    text(`${c.name.toUpperCase()}`.slice(0,30),44,150,26,C.white,700);text(`${REGIME_LABELS[g.regime]} · ${g.seats} escaños · Gobierna ${partyById(g,g.leaderParty)?.name??'—'}`.slice(0,80),45,176,12,C.muted);
    const parties=[...g.parties].sort((a,b)=>b.support-a.support).slice(0,6);
    parties.forEach((p,i)=>{const x=44+(i%2)*372,y=196+Math.floor(i/2)*92,on=!s.found&&s.party===p.id;panel(x,y,360,82,on?C.gold:C.violet,.95);ctx.fillStyle=p.color;ctx.fillRect(x+12,y+14,8,54);text(p.name.slice(0,28),x+30,y+30,15,C.white,700);text(`${FAMILIES[p.family].label} · ${(p.support*100).toFixed(1)} % · ${p.seats} escaños`,x+30,y+52,11,C.muted);text(g.coalition.includes(p.id)?'EN EL GOBIERNO':'OPOSICIÓN',x+30,y+70,10,g.coalition.includes(p.id)?C.cyan:C.gold,700);hit({x,y,w:360,h:82,fn:()=>{if(g.regime==='autocracy'&&p.id!==g.leaderParty){notify('En una autocracia solo puedes liderar el partido del régimen');return;}s.party=p.id;s.found=false;}});});
    const fy=196+Math.ceil(parties.length/2)*92;if(g.regime!=='autocracy'){panel(44,fy,732,70,s.found?C.gold:C.cyan,.95);text('FUNDAR UN PARTIDO NUEVO',60,fy+28,15,C.white,700);text(s.found?`${s.name||'Nombre automático'} · ${FAMILIES[s.family].label} · empieza con ~7 %`:'Empieza casi desde cero y crece con tus decisiones.',60,fy+52,11,C.muted);hit({x:44,y:fy,w:480,h:70,fn:()=>{s.found=true;}});button(`IDEOLOGÍA: ${FAMILIES[s.family].label.toUpperCase()}`,540,fy+16,224,38,()=>{const k=Object.keys(FAMILIES);s.family=k[(k.indexOf(s.family)+1)%k.length];s.found=true;s.name='';},C.violet);}
    panel(800,196,436,400,C.violet,.97);text('TU LIDERAZGO',822,232,17,C.gold,700);text(s.leader,822,266,20,C.white,700);button('⟳ OTRO NOMBRE',822,280,190,40,()=>{s.leader=personName(world);},C.violet);
    text('PUNTO DE PARTIDA',822,352,12,C.muted,700);const camp=g.regime!=='autocracy';
    button(`${s.start==='power'?'◉':'○'} EN EL PODER`,822,364,392,46,()=>{s.start='power';},s.start==='power'?C.gold:C.violet);if(camp)button(`${s.start==='campaign'?'◉':'○'} EN CAMPAÑA · ELECCIONES EN 90 DÍAS`,822,418,392,46,()=>{s.start='campaign';},s.start==='campaign'?C.gold:C.violet);
    wrap(s.start==='power'?'Tu partido acaba de ganar: gobiernas desde el primer día con su mayoría o coalición.':'Empiezas en la oposición. Si ganas, gobiernas; si pierdes, sigues en la oposición.',822,488,390,11,C.muted,16,3);
    button('EMPEZAR  →',1040,540,174,46,()=>{const opts={start:camp?s.start:'power',name:s.leader};if(s.found)opts.found={family:s.family,name:s.name||null};else opts.party=s.party;setupHuman(world,s.id,opts);onStart();},C.cyan);button('VOLVER',44,630,140,46,onBack,C.gold);
  }
  return {ui,drawGovernment,drawEventCard,drawPartyScene,startSetup,wrap};
}
