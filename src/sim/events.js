// Motor de acontecimientos narrativos. No bloquea la simulación: las decisiones
// esperan en una bandeja con plazo en días de juego y, si vencen, se aplica la
// opción por defecto. Los países de la IA reciben los mismos acontecimientos y
// los resuelven solos, lo que mantiene vivo al resto del mundo.
import {clamp,rand,pick,hashId} from './rng.js?u7';
import {EVENT_TEMPLATES,COMPANY_A,COMPANY_B,LEVELS} from '../data/eventTemplates.js?u7';
import {INDICATOR_LABELS,PORTFOLIOS,LAWS,addMod,refreshFx,partyById,parliamentSupport,proposeLaw,enactLaw,pactDemand,proposePact,callSnapElection,setCampaignFocus,declareEmergency,requestBailout,censureMotion,resolveCensureAgainstHuman,censureThreat,formGovernment,personName} from './government.js?u7';
import {relation,peace,foesOf,peekRelation} from './diplomacy.js?u7';
import {openTradeRoute} from './trade.js?u7';
import {recalculate} from './world.js?u7';

export const TEMPLATES=new Map(EVENT_TEMPLATES.map(t=>[t.id,t]));
const IMMEDIATE_IND=new Set(['popularity','trust','corr','qol','sec','ineq','unions','business','protest']);
const SCALABLE=new Set([...IMMEDIATE_IND,'stab','treasury','gdp','population','growth','unemp','infl','standing','relation','morale','equipment','support']);

function neighborsOf(world,id){const set=new Set();for(const [cid,cell] of Object.entries(world.cells))if(cell.controller===id)for(const n of cell.neighbors){const o=world.cells[n].controller;if(o!==id)set.add(o);}return [...set];}
function candidates(world,id){const top=Object.entries(world.countries).filter(([cid,c])=>cid!==id&&c.territory>0).sort((a,b)=>b[1].gdp-a[1].gdp).slice(0,14).map(([cid])=>cid);return [...new Set([...neighborsOf(world,id),...top])].filter(cid=>world.countries[cid]?.territory>0);}
const warsOf=(world,id)=>foesOf(world,id);

export function eventContext(world,id){
  const c=world.countries[id],g=c.gov,i=g.ind,h=g.human,others=candidates(world,id),rel=o=>peekRelation(world,id,o);
  const foes=warsOf(world,id),neighbors=neighborsOf(world,id);
  const friends=others.filter(o=>!rel(o).atWar&&rel(o).value>=58),annexed=Object.entries(world.cells).filter(([cid,cell])=>cell.controller===id&&cell.native&&cell.native!==id);
  const partner=g.parties.filter(p=>g.coalition.includes(p.id)&&p.id!==g.leaderParty).sort((a,b)=>a.mood-b.mood)[0];
  const lastWar=[...world.events].reverse().find(e=>e.type==='war'&&e.a===id&&world.day-e.day<240);
  return {pop:i.popularity,trust:i.trust,corr:i.corr,qol:i.qol,sec:i.sec,ineq:i.ineq,unions:i.unions,business:i.business,protest:i.protest,stab:c.stability??60,
    growth:(c.growth??0)*100,unemp:(c.unemployment??i.unemp)*100,infl:(c.inflation??0)*100,debt:Math.max(0,-c.treasury)/Math.max(c.gdp,1),tax:c.budget.tax,social:c.budget.social+c.budget.health,
    wars:foes.length,warDays:g.warDays??0,regime:g.regime,ps:parliamentSupport(g),emergency:!!g.emergency,laws:g.laws,loan:!!(g.loan&&g.loan.until>world.day),role:h?.role??null,campaign:!!g.campaign,
    age:h?.personal?.age??55,stress:h?.personal?.stress??30,minCorr:Math.max(0,...Object.values(g.ministers).map(m=>m.corruption))-.35,partnerMood:partner?.mood??null,
    friend:friends.length>0,closeFriend:friends.some(o=>rel(o).value>=72&&!rel(o).treaties.some(t=>t.type==='defense')),weakFriend:friends.some(o=>world.countries[o].treasury<0||world.countries[o].stability<42),
    tenseNeighbor:neighbors.some(o=>!rel(o).atWar&&rel(o).value<38),rival:others.some(o=>rel(o).value<35),aggressor:!!lastWar,neighborWar:neighbors.some(o=>warsOf(world,o).length>0),
    annexed:annexed.length,maxResistance:Math.max(0,...annexed.map(([,cell])=>cell.resistance??0)),_lists:{others,foes,neighbors,friends,annexed,partner}};
}

function resolveVar(world,id,kind,s){
  const L=s._lists,c=world.countries[id],g=c.gov,rel=o=>peekRelation(world,id,o).value,name=o=>world.countries[o]?.name??'—';
  if(Array.isArray(kind)){const v=pick(world,kind);return typeof v==='object'?{value:v.k,name:v.n}:{value:v,name:v};}
  switch(kind){
    case 'company':{const n=`Grupo ${pick(world,COMPANY_A)} ${pick(world,COMPANY_B)}`;return {value:n,name:n};}
    case 'personName':{const n=personName(world);return {value:n,name:n};}
    case 'friend':case 'closeFriend':case 'weakFriend':{let list=L.friends;if(kind==='closeFriend')list=list.filter(o=>rel(o)>=72);if(kind==='weakFriend')list=list.filter(o=>world.countries[o].treasury<0||world.countries[o].stability<42);const o=list.length?pick(world,list):pick(world,L.others);return {value:o,name:name(o),target:o};}
    case 'neighbor':{const list=L.neighbors.filter(o=>warsOf(world,o).length);const o=list.length?pick(world,list):pick(world,L.neighbors.length?L.neighbors:L.others);return {value:o,name:name(o),target:o};}
    case 'tense':{const list=L.neighbors.filter(o=>rel(o)<38);const o=list.length?pick(world,list):pick(world,L.neighbors.length?L.neighbors:L.others);return {value:o,name:name(o),target:o};}
    case 'rival':case 'critic':{const o=[...L.others].sort((a,b)=>rel(a)-rel(b))[0];return {value:o,name:name(o),target:o};}
    case 'foe':{const o=L.foes[0]??L.others[0];return {value:o,name:name(o),target:o};}
    case 'minister':{const entries=Object.entries(g.ministers).sort((a,b)=>b[1].corruption-a[1].corruption);const [key,m]=entries[Math.floor(rand(world)*Math.min(2,entries.length))];return {value:key,name:m.name,extra:{portfolio:PORTFOLIOS[key].label,ministerKey:key}};}
    case 'partner':{const p=L.partner;return {value:p?.id,name:p?.name??'Tu socio'};}
    case 'annexed':{const [cid]=[...L.annexed].sort((a,b)=>(b[1].resistance??0)-(a[1].resistance??0))[0]??[];return {value:cid,name:name(cid),cell:cid};}
    case 'rivalLeader':{const human=g.human;let n;if(human?.role==='president'){const rival=g.parties.filter(p=>!g.coalition.includes(p.id)).sort((a,b)=>b.support-a.support)[0];n=rival?`la candidata de ${rival.name}`:'la oposición';}else n=g.leader?.name??'el presidente';return {value:n,name:n};}
  }
  return {value:kind,name:String(kind)};
}

function effectHint(effects){
  const marks=[];for(const [k,v] of Object.entries(effects??{})){if(typeof v!=='number'||!INDICATOR_LABELS[k]&&k!=='growth')continue;const good=['corr','ineq','protest','unemp','infl','stress'].includes(k)?v<0:v>0;marks.push({k,w:Math.abs(v)*(k==='treasury'||k==='growth'||k==='unemp'||k==='infl'||k==='support'?400:1),txt:`${good?'▲':'▼'}${(INDICATOR_LABELS[k]??'Crecimiento').split(' ')[0]}`});}
  for(const k of Object.keys(effects??{}))if(k==='law')marks.push({w:20,txt:'§ Ley'});else if(['snap','emergency','peace','peaceAll','treaty','loan','independence','censure','coup','retire'].includes(k))marks.push({w:15,txt:'◆ Decisión de Estado'});
  return marks.sort((a,b)=>b.w-a.w).slice(0,3).map(m=>m.txt).join('  ');
}

export function instantiate(world,id,tpl,extraVars={}){
  const c=world.countries[id],s=eventContext(world,id),v={...extraVars};
  if(tpl.scaled){const crisis=clamp((s.protest/100+(s.pop<35?.3:0)+s.wars*.2),0,1),r=rand(world);v.level=(r<.45-crisis*.3?LEVELS[0]:r<.88-crisis*.2?LEVELS[1]:LEVELS[2]);}
  const scale=v.level?.scale??1;if(v.level)v.level=v.level.label;
  const targets={};
  for(const [key,kind] of Object.entries(tpl.vars??{})){if(v[key]!==undefined)continue;const r=resolveVar(world,id,kind,s);v[key]=r.value;v[key+'Name']=r.name;if(r.target)targets.target??=r.target;if(r.cell)targets.cell=r.cell;if(r.extra)Object.assign(v,r.extra);}
  const uid=`ev-${world.day}-${hashId(tpl.id+world.seed)}-${Math.floor(rand(world)*1e6)}`;
  const options=tpl.options.map((o,index)=>({index,label:o.label,hint:effectHint(o.effects)+(o.risk?'  ⚠ Riesgo':''),available:!o.requires||!!o.requires(s)}));
  return {uid,tpl:tpl.id,cat:tpl.cat,title:tpl.title,text:tpl.text(v,s),severity:tpl.severity,scale,vars:v,target:targets.target??v.foe??v.friend??null,cell:targets.cell??null,options,created:world.day,deadline:world.day+tpl.timeout};
}

const fmt=(k,d,c)=>k==='treasury'?`${d>=0?'+':''}${d.toFixed(0)} CR`:['growth','unemp','infl'].includes(k)?`${d>=0?'+':''}${(d*100).toFixed(1)} pp`:k==='support'?`${d>=0?'+':''}${(d*100).toFixed(1)} pp`:['gdp','population'].includes(k)?`${d>=0?'+':''}${(d*100).toFixed(1)} %`:`${d>=0?'+':''}${d.toFixed(1)}`;

export function applyEffects(world,id,effects,ev={},{scale=1,dur=150}={}){
  const c=world.countries[id],g=c.gov,h=g.human,out=[],v=ev.vars??{},target=ev.target,note=(k,d,extra)=>out.push({key:k,label:INDICATOR_LABELS[k]??k,delta:d,text:extra??`${INDICATOR_LABELS[k]??k} ${fmt(k,d,c)}`});
  const msg=t=>out.push({key:'note',text:t});
  for(let [k,val] of Object.entries(effects??{})){
    if(typeof val==='number'&&SCALABLE.has(k))val*=scale;
    try{switch(k){
      case 'popularity':case 'trust':case 'corr':case 'qol':case 'sec':case 'ineq':case 'unions':case 'business':case 'protest':{const before=g.ind[k];g.ind[k]=clamp(before+val,0,100);g.mods.push({key:k,value:val*.5,until:world.day+dur});note(k,g.ind[k]-before);break;}
      case 'stab':{const before=c.stability;c.stability=clamp(before+val,0,100);g.mods.push({key:'stab',value:val*.5,until:world.day+dur});note('stab',c.stability-before);break;}
      case 'growth':g.mods.push({key:'growth',value:val,until:world.day+365});note('growth',val);break;
      case 'unemp':c.unemployment=clamp((c.unemployment??.07)+val,.01,.45);g.mods.push({key:'unemp',value:val*.5,until:world.day+365});note('unemp',val);break;
      case 'infl':c.inflation=clamp((c.inflation??.02)+val,-.05,1);g.mods.push({key:'infl',value:val*.5,until:world.day+365});note('infl',val);break;
      case 'treasury':{const d=val*c.gdp;c.treasury+=d;note('treasury',d);break;}
      case 'standing':c.standing=clamp((c.standing??100)+val,0,100);note('standing',val);break;
      case 'research':c.researchPoints=(c.researchPoints??0)+val;note('research',val);break;
      case 'morale':for(const a of world.armies)if(a.country===id)a.morale=clamp((a.morale??75)+val,0,100);note('morale',val);break;
      case 'equipment':for(const a of world.armies)if(a.country===id)a.equipment=clamp((a.equipment??1)+val,0,1);note('equipment',val*100);break;
      case 'gdp':case 'population':for(const p of world.points)if((p.controller??world.cells[p.cell].controller)===id)p[k]=Math.max(0,p[k]*(1+val));recalculate(world);note(k,val);break;
      case 'support':{const own=partyById(g,h?.party??g.leaderParty);if(own){own.support=clamp(own.support+val,.003,.95);own.base=clamp(own.base+val*.6,.003,.95);const sum=g.parties.reduce((s,p)=>s+p.support,0);for(const p of g.parties)p.support/=sum;}note('support',val);break;}
      case 'relation':{const o=target??v.foe;if(o&&o!==id){const pair=relation(world,id,o);pair.value=clamp(pair.value+val,0,100);note('relation',val,`Relación con ${world.countries[o].name} ${fmt('relation',val)}`);}break;}
      case 'momentum':if(h){h.momentum+=val;msg(`Impulso de campaña +${val}`);}break;
      case 'funds':if(h){h.funds=Math.max(0,h.funds+val);msg(`Fondos del partido ${val>=0?'+':''}${val}`);}break;
      case 'stress':case 'health':if(h){h.personal[k]=clamp(h.personal[k]+val,0,100);note(k,val);}break;
      case 'law':{const law=LAWS[val];if(law&&!g.laws[val]){const r=proposeLaw(world,id,val,{ai:true});msg(r.decree?`Decreto: ${law.name}`:`Ley enviada al parlamento: ${law.name} (votación en 14 días)`);}break;}
      case 'fireMinister':{const key=val==='$portfolio'?v.ministerKey:val;const old=g.ministers[key];if(old){g.ministers[key]=g.candidates[key]?.[0]??old;g.candidates[key]=g.candidates[key]?.slice(1)??[];refreshFx(world,id);msg(`${old.name} deja el ministerio de ${PORTFOLIOS[key].label}`);}break;}
      case 'partnerMood':{const p=partyById(g,v.partner);if(p)p.mood=clamp(p.mood+val,0,100);msg('Tu socio de coalición se calma');break;}
      case 'partnerLaw':{const demand=v.partner&&pactDemand(world,id,v.partner);if(demand){enactLaw(world,id,demand);msg(`Se aprueba ${LAWS[demand].name} para contentar a tu socio`);}break;}
      case 'partnerLeave':{g.coalition=g.coalition.filter(x=>x!==v.partner);g.ind.popularity=clamp(g.ind.popularity-2,0,100);msg(`El socio abandona el gobierno · apoyo parlamentario ${(parliamentSupport(g)*100).toFixed(0)} %`);break;}
      case 'snap':msg(`Elecciones anticipadas el día ${callSnapElection(world,id)}`);break;
      case 'focus':setCampaignFocus(world,id,val);msg(`Promesa de campaña: ${val}`);break;
      case 'debate':{const own=h.party,tone={attack:(rand(world)-.4)*.035,policy:.006+(g.ind.trust-50)/2500,calm:h.role==='president'?.009:.004}[val]??0;g.campaign??={start:world.day,bonus:{}};g.campaign.bonus[own]=(g.campaign.bonus[own]??0)+tone;msg(tone>=0?`Ganas el debate (+${(tone*100).toFixed(1)} pp)`:`Pierdes el debate (${(tone*100).toFixed(1)} pp)`);break;}
      case 'emergency':declareEmergency(world,id);msg('Estado de emergencia durante 90 días');break;
      case 'loan':msg(`Rescate recibido: +${requestBailout(world,id).toFixed(0)} CR con condiciones de austeridad`);break;
      case 'treaty':{const o=target;if(o){const pair=relation(world,id,o);if(!pair.treaties.some(t=>t.type===val))pair.treaties.push({type:val,day:world.day});if(val==='trade')try{pair.value=Math.max(pair.value,46);openTradeRoute(world,id,o);}catch{}msg(`Tratado firmado con ${world.countries[o].name}`);}break;}
      case 'sanction':{const o=target;if(o){const pair=relation(world,id,o);if(!pair.treaties.some(t=>t.type==='sanctions'))pair.treaties.push({type:'sanctions',day:world.day});msg(`Sanciones contra ${world.countries[o].name}`);}break;}
      case 'aid':{const o=target;if(o){const amount=val*c.gdp;c.treasury-=amount;world.countries[o].treasury+=amount;note('treasury',-amount);}break;}
      case 'peace':{const o=target;if(o&&relation(world,id,o).atWar){let rep=0;if(val==='reparations'){rep=Math.max(0,Math.min(world.countries[o].treasury*.2,c.gdp*.05));if(rand(world)<.45){msg(`${world.countries[o].name} rechaza pagar: la guerra continúa`);break;}}peace(world,id,o,{reparations:rep});msg(rep?`Paz con reparaciones de ${rep.toFixed(0)} CR`:`Paz firmada con ${world.countries[o].name}`);}break;}
      case 'peaceAll':for(const o of warsOf(world,id))if(world.countries[o].gov?.human==null)try{peace(world,id,o);msg(`Paz con ${world.countries[o].name}`);}catch{}break;
      case 'independence':{const cid=ev.cell,cell=world.cells[cid];if(cell&&cell.controller===id){if(rand(world)<.25+(cell.resistance??0)*.7){cell.controller=cell.native;for(const p of world.points)if(p.cell===cid)p.controller=cell.native;cell.resistance=.1;recalculate(world);world.events.push({day:world.day,type:'independence',country:cell.native,previous:id,target:cid});msg(`${world.countries[cell.native].name} vota la independencia`);}else{cell.resistance=clamp((cell.resistance??0)-.35,0,1);msg('El referéndum rechaza la independencia');}}break;}
      case 'autonomy':{const cell=world.cells[ev.cell];if(cell){cell.resistance=clamp((cell.resistance??0)-.3,0,1);msg('Estatuto de autonomía aprobado');}break;}
      case 'crackdown':case 'resistance':{const cell=world.cells[ev.cell];if(cell){cell.resistance=clamp((cell.resistance??0)+(k==='crackdown'?.1:val),0,1);msg(k==='crackdown'?'Represión: la resistencia se enquista':'La resistencia crece');}break;}
      case 'censure':{if(val==='resign'){formGovernment(world,id,{exclude:[h.party]});msg('Dimites. Pasas a la oposición');break;}if(val==='pact'){const hinge=g.parties.filter(p=>!g.coalition.includes(p.id)&&!g.pacts.some(x=>x.party===p.id)&&p.id!==h.party).sort((a,b)=>Math.abs(a.econ-partyById(g,g.leaderParty).econ)-Math.abs(b.econ-partyById(g,g.leaderParty).econ))[0];if(hinge){const r=proposePact(world,id,hinge.id);msg(r.accepted?`Pacto con ${hinge.name}`:`${hinge.name} rechaza el pacto`);}}const r=resolveCensureAgainstHuman(world,id,true);msg(r.passes?'La moción prospera: pierdes la presidencia':'La moción fracasa: sigues en el poder');if(!r.passes)g.ind.popularity=clamp(g.ind.popularity+3,0,100);break;}
      case 'censureByHuman':{const r=censureMotion(world,id);msg(r.passes?'¡Moción aprobada! Eres el nuevo presidente':'La moción fracasa por falta de votos');break;}
      case 'budgetPact':{const leader=partyById(g,g.leaderParty);const hinge=g.parties.filter(p=>!g.coalition.includes(p.id)&&!g.pacts.some(x=>x.party===p.id)&&p.id!==h?.party).sort((a,b)=>Math.abs(a.econ-leader.econ)-Math.abs(b.econ-leader.econ))[0];const r=hinge?proposePact(world,id,hinge.id):{accepted:false};if(r.accepted&&parliamentSupport(g)>.5){g.approvedBudget={...c.budget};msg(`Presupuestos aprobados con ${hinge.name}`);}else{msg('No hay acuerdo: se prorrogan los presupuestos');g.ind.popularity=clamp(g.ind.popularity-2,0,100);}break;}
      case 'budgetVote':{if(rand(world)<parliamentSupport(g)+.12){g.approvedBudget={...c.budget};msg('Los presupuestos salen adelante por sorpresa');}else{Object.assign(c.budget,g.approvedBudget??{});g.ind.popularity=clamp(g.ind.popularity-4,0,100);msg('El parlamento tumba los presupuestos');}break;}
      case 'coup':{const loyal=(world.armies.filter(a=>a.country===id).reduce((s,a)=>s+a.morale,0)/Math.max(1,world.armies.filter(a=>a.country===id).length))/100;if(val==='resist'&&rand(world)<.35+loyal*.3+g.ind.popularity/250){c.stability=clamp(c.stability+12,0,100);msg('El golpe fracasa: las tropas leales controlan la capital');}else if(val==='negotiate'){c.budget.military=clamp(c.budget.military+.02,0,.3);g.ind.trust=clamp(g.ind.trust-10,0,100);g.ind.corr=clamp(g.ind.corr+8,0,100);msg('Pactas con los militares: más gasto y menos democracia');}else{world.formerPlayer=id;g.human=null;if(world.player===id)world.player=null;world.events.push({day:world.day,type:'coup',country:id});msg('Pierdes el poder. La partida continúa en modo observador');}break;}
      case 'retire':{world.formerPlayer=id;g.human=null;if(world.player===id)world.player=null;msg('Te retiras. El mundo sigue su curso');break;}
    }}catch(e){msg(e.message);}
  }
  refreshFx(world,id);return out;
}

export function pushEvent(world,id,tplId,vars={},{target=null,cell=null}={}){
  const g=world.countries[id]?.gov,tpl=TEMPLATES.get(tplId);if(!g||!tpl)return null;
  if(!g.human){return autoResolve(world,id,tpl,vars,{target,cell});}
  g.inbox??=[];if(g.inbox.some(e=>e.tpl===tplId))return null;const ev=instantiate(world,id,tpl,vars);if(target)ev.target=target;if(cell)ev.cell=cell;g.inbox.push(ev);g.lastEvent=world.day;return ev;
}
function aiOption(world,id,tpl,s){const g=world.countries[id].gov,econ=partyById(g,g.leaderParty)?.econ??0;let best=0,score=-Infinity;tpl.options.forEach((o,i)=>{if(o.requires&&!o.requires(s))return;const e=o.effects??{};if(['censure','snap','retire','coup','independence','focus','debate','censureByHuman','budgetPact','budgetVote'].some(k=>k in e))return;const sc=-Math.abs((o.lean??0)-econ)+(e.popularity??0)*.06+(e.treasury??0)*(s.debt>.4?20:4)+rand(world)*.6;if(sc>score){score=sc;best=i;}});return best;}
function autoResolve(world,id,tpl,vars={},extra={}){if(tpl.ai===false)return null;const s=eventContext(world,id);const ev=instantiate(world,id,tpl,vars);Object.assign(ev,Object.fromEntries(Object.entries(extra).filter(([,x])=>x)));const index=aiOption(world,id,tpl,s);const option=tpl.options[index];applyEffects(world,id,option.effects,ev,{scale:ev.scale});if(tpl.severity!=='minor')world.events.push({day:world.day,type:'news',country:id,title:tpl.title,choice:option.label});return ev;}

export function resolveEvent(world,id,uid,index){
  const g=world.countries[id].gov,ev=g.inbox?.find(e=>e.uid===uid);if(!ev)throw Error('Acontecimiento no disponible');const tpl=TEMPLATES.get(ev.tpl),opt=tpl.options[index];
  if(!opt)throw Error('Opción inválida');if(!ev.options[index].available)throw Error('Opción no disponible ahora');
  g.inbox=g.inbox.filter(e=>e!==ev);const results=applyEffects(world,id,opt.effects,ev,{scale:ev.scale});
  if(opt.risk&&rand(world)<opt.risk.p){g.followUps??=[];g.followUps.push({day:world.day+(opt.risk.delay??30),tpl:opt.risk.event??null,effects:opt.risk.effects??null,title:ev.title,vars:ev.vars,target:ev.target,cell:ev.cell});}
  const entry={day:world.day,title:ev.title,choice:opt.label,results:results.map(r=>r.text)};g.eventLog=[...(g.eventLog??[]),entry].slice(-60);
  world.events.push({day:world.day,type:'decision',country:id,title:ev.title,choice:opt.label});return entry;
}

function pickTemplate(world,id,s,human){
  const g=world.countries[id].gov,role=s.role,list=[];let total=0;g.cooldowns??={};
  for(const tpl of EVENT_TEMPLATES){if(human&&!tpl.roles.includes(role))continue;if(!human&&tpl.ai===false)continue;if((g.cooldowns[tpl.id]??-1)>world.day)continue;const w=Math.max(0,tpl.weight(s,world,id)||0);if(w<=0)continue;list.push([tpl,w]);total+=w;}
  if(!total)return null;let r=rand(world)*total;for(const [tpl,w] of list){r-=w;if(r<=0)return tpl;}return list.at(-1)[0];
}

export function eventsDay(world){
  const today=[];for(let i=world.events.length-1;i>=0&&world.events[i].day===world.day;i--)today.push(world.events[i]);
  for(const [id,c] of Object.entries(world.countries)){
    const g=c.gov;if(!g||!(c.territory>0))continue;
    if(g.human){
      const h=g.human;g.inbox??=[];
      for(const ev of [...g.inbox])if(ev.deadline<=world.day){const tpl=TEMPLATES.get(ev.tpl);let index=tpl.fallback>=0?tpl.fallback:tpl.options.length-1;if(!ev.options[index]?.available)index=ev.options.findIndex(o=>o.available);if(index<0){g.inbox=g.inbox.filter(e=>e!==ev);continue;}const entry=resolveEvent(world,id,ev.uid,index);entry.auto=true;}
      for(const f of [...(g.followUps??[])])if(f.day<=world.day){g.followUps=g.followUps.filter(x=>x!==f);if(f.tpl)pushEvent(world,id,f.tpl,f.vars,{target:f.target,cell:f.cell});else if(f.effects){const results=applyEffects(world,id,f.effects,f);g.eventLog=[...(g.eventLog??[]),{day:world.day,title:`Consecuencia: ${f.title}`,choice:'Lo que salió mal',results:results.map(r=>r.text)}].slice(-60);g.notice={day:world.day,text:`Consecuencia de "${f.title}": ${results.map(r=>r.text).join(' · ')}`};}}
      // Disparadores del ciclo político (no aleatorios)
      for(const e of today){if(e.country!==id)continue;
        if(e.type==='election'){const r=g.lastElection,top=r.results.slice(0,4).map(x=>`${x.short} ${x.seats}`).join(' · ');const lost=e.human?.before==='president'&&e.human.after!=='president',won=e.human?.after==='president';const summary=`${won?(e.human.before==='president'?'Revalidas el mandato':'¡Ganas las elecciones y eres presidente!'):'No consigues gobernar.'} Escaños: ${top}. ${r.majority?'Gobierno con mayoría.':'Gobierno en minoría.'}`;pushEvent(world,id,lost?'election_lost':'election_result',{summary});}
      }
      if(g.campaign&&g.campaign.start===world.day&&h)pushEvent(world,id,'campaign_start');
      if(g.campaign&&!g.campaign.debate&&world.day-g.campaign.start>=22){g.campaign.debate=true;pushEvent(world,id,'tv_debate');}
      if(h.role==='president'&&g.regime!=='autocracy'&&world.day%365===300){if(parliamentSupport(g)>.5){g.approvedBudget={...c.budget};world.events.push({day:world.day,type:'budgetPassed',country:id});}else pushEvent(world,id,'budget_crisis');}
      if(world.day%30===hashId(id)%30&&censureThreat(world,id)&&rand(world)<.5){g.censureCooldown=world.day+40;pushEvent(world,id,'censure_motion');}
      // Acontecimientos aleatorios dependientes del estado real
      const crisis=1+s0(g)+warsOf(world,id).length*.3;
      if(g.inbox.length<3&&world.day-(g.lastEvent??-99)>=8&&rand(world)<.032*crisis){const s=eventContext(world,id),tpl=pickTemplate(world,id,s,true);if(tpl){g.cooldowns[tpl.id]=world.day+tpl.cooldown;pushEvent(world,id,tpl.id);}}
    }else if(world.day%30===(hashId(id)+11)%30&&rand(world)<.2){const s=eventContext(world,id),tpl=pickTemplate(world,id,s,false);if(tpl){g.cooldowns[tpl.id]=world.day+tpl.cooldown;autoResolve(world,id,tpl);}}
  }
}
const s0=g=>g.ind.protest/90+(g.ind.popularity<35?.35:0);
export function eventVariety(){let total=0;for(const t of EVENT_TEMPLATES){let n=t.scaled?3:1;for(const kind of Object.values(t.vars??{}))n*=Array.isArray(kind)?kind.length:kind==='company'?COMPANY_A.length*COMPANY_B.length:kind==='minister'?6:1;total+=n;}return {templates:EVENT_TEMPLATES.length,variants:total,options:EVENT_TEMPLATES.reduce((s,t)=>s+t.options.length,0)};}
