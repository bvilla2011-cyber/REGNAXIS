// Política interior de cada país: partidos, parlamento, gobierno, leyes,
// indicadores sociales y elecciones. Funciona para el jugador (cada día) y para
// la IA (cada 30 días, con el mismo modelo) dentro de la misma línea temporal.
import {clamp,rand,pick,hashId} from './rng.js?u7';
import {foesOf} from './diplomacy.js?u7';
import {AUTOCRACIES,HYBRID,FAMILIES,PARTY_PREFIX,FIRST_NAMES,LAST_NAMES,PORTFOLIOS,LAWS,DEFAULT_BUDGET,BUDGET_KEYS} from '../data/politicsData.js?u7';

export const TERM_DAYS=1461,CAMPAIGN_DAYS=45,LAW_DEBATE_DAYS=14,CENSURE_DAYS=10;
const IND_KEYS=['popularity','trust','corr','qol','sec','ineq','unions','business','protest'];
export const INDICATOR_LABELS=Object.freeze({popularity:'Popularidad',trust:'Confianza ciudadana',stab:'Estabilidad política',corr:'Corrupción',parliament:'Apoyo parlamentario',unemp:'Desempleo',infl:'Inflación',growth:'Crecimiento',qol:'Calidad de vida',sec:'Seguridad',ineq:'Desigualdad',unions:'Sindicatos',business:'Patronal',protest:'Protestas',treasury:'Tesoro',standing:'Prestigio exterior',support:'Apoyo a tu partido',relation:'Relación',research:'Investigación',morale:'Moral militar',equipment:'Material militar',health:'Salud del presidente',stress:'Estrés',gdp:'PIB',population:'Población'});

export const personName=world=>`${pick(world,FIRST_NAMES)} ${pick(world,LAST_NAMES)}`;
const shortName=name=>name.split(/\s+/).filter(w=>/^[A-ZÁÉÍÓÚÑ]/.test(w)).map(w=>w[0]).join('').slice(0,4)||name.slice(0,3).toUpperCase();
export const regimeOf=id=>AUTOCRACIES.has(id)?'autocracy':HYBRID.has(id)?'hybrid':'democracy';
export const REGIME_LABELS=Object.freeze({democracy:'Democracia parlamentaria',hybrid:'Régimen híbrido',autocracy:'Autocracia'});

function makeParty(world,family,support,used){
  const fam=FAMILIES[family];let name='';
  for(let i=0;i<8&&(!name||used.has(name));i++)name=`${pick(world,PARTY_PREFIX)} ${pick(world,fam.words)}`;
  used.add(name);
  return {id:`pt-${world.seed++}`,name,short:shortName(name),family,econ:clamp(fam.econ+(rand(world)-.5)*.16,-1,1),color:fam.color,support,base:support,seats:0,mood:60};
}
export function seatTotal(population){return Math.round(clamp(120+Math.sqrt(Math.max(population,0)/1e6)*30,100,600));}

export function dhondt(parties,seats,threshold=.03){
  const eligible=parties.filter(p=>p.support>=threshold);const pool=eligible.length?eligible:parties;
  for(const p of parties)p.seats=0;
  for(let s=0;s<seats;s++){let best=null,score=-1;for(const p of pool){const q=p.support/(p.seats+1);if(q>score){score=q;best=p;}}best.seats++;}
  return parties;
}
const normalize=parties=>{const sum=parties.reduce((s,p)=>s+Math.max(.001,p.support),0);for(const p of parties)p.support=Math.max(.001,p.support)/sum;};

export function partyById(gov,id){return gov.parties.find(p=>p.id===id);}
export function rulingSeats(gov){return gov.parties.filter(p=>gov.coalition.includes(p.id)||gov.pacts.some(x=>x.party===p.id)).reduce((s,p)=>s+p.seats,0);}
export function parliamentSupport(gov){return gov.regime==='autocracy'?1:rulingSeats(gov)/Math.max(1,gov.seats);}

function bestCoalition(gov,leader,exclude=[]){
  const team=[leader];let seats=leader.seats;const half=gov.seats/2;
  const others=gov.parties.filter(p=>p!==leader&&!exclude.includes(p.id)).sort((a,b)=>Math.abs(a.econ-leader.econ)-Math.abs(b.econ-leader.econ));
  for(const p of others){if(seats>half||team.length>=3)break;if(Math.abs(p.econ-leader.econ)>1.05||!p.seats)continue;team.push(p);seats+=p.seats;}
  return {team,seats,majority:seats>half};
}

export function formGovernment(world,id,{exclude=[]}={}){
  const c=world.countries[id],g=c.gov,human=g.human;
  const ranked=[...g.parties].sort((a,b)=>b.seats-a.seats);let chosen=null;
  for(const p of ranked){if(exclude.includes(p.id))continue;const option=bestCoalition(g,p,[...exclude,...(human&&p.id!==human.party?[human.party]:[])]);if(option.majority){chosen=option;break;}}
  chosen??=bestCoalition(g,ranked.find(p=>!exclude.includes(p.id))??ranked[0],[...exclude,...(human?[human.party]:[])]);
  const leader=chosen.team[0],continuing=g.leaderParty===leader.id;
  g.coalition=chosen.team.map(p=>p.id);g.leaderParty=leader.id;g.pacts=[];
  for(const p of g.parties)p.mood=g.coalition.includes(p.id)?65:50;
  if(human&&leader.id===human.party){if(human.role!=='president')g.since=world.day;human.role='president';g.leader={name:human.name,party:leader.id,since:continuing?g.leader.since:world.day,terms:continuing?(g.leader.terms??1)+1:1};}
  else{if(human)human.role='opposition';g.leader=continuing&&g.leader?{...g.leader,terms:(g.leader.terms??1)+1}:{name:personName(world),party:leader.id,since:world.day,terms:1};}
  if(!continuing)g.since=world.day;
  appointCabinet(world,id);
  c.leader={name:g.leader.name,type:g.regime==='autocracy'?'appointed':'elected',trait:c.leader?.trait??'pragmatic',since:g.leader.since};
  g.approvedBudget={...c.budget};
  return {leader:leader.id,coalition:[...g.coalition],majority:chosen.majority};
}

function makeMinister(world,g,party){const auto=g.regime==='autocracy'?.18:0;return {name:personName(world),party:party.id,competence:+(0.3+rand(world)*.65).toFixed(2),loyalty:+(0.35+rand(world)*.6).toFixed(2),corruption:+clamp(rand(world)*.5+auto,0,1).toFixed(2)};}
export function appointCabinet(world,id){
  const g=world.countries[id].gov,members=g.parties.filter(p=>g.coalition.includes(p.id));g.ministers={};g.candidates={};
  const keys=Object.keys(PORTFOLIOS);keys.forEach((key,i)=>{const party=i<2||members.length===1?members[0]:members[i%members.length];g.ministers[key]=makeMinister(world,g,party);if(g.human)g.candidates[key]=[0,1,2].map(n=>makeMinister(world,g,members[(i+n)%members.length]));});
  refreshFx(world,id);
}
export function replaceMinister(world,id,portfolio,index=0){
  const g=world.countries[id].gov;if(!PORTFOLIOS[portfolio])throw Error('Ministerio inválido');requirePresident(world,id);
  const candidate=g.candidates[portfolio]?.[index];if(!candidate)throw Error('Sin candidatos');
  const old=g.ministers[portfolio];g.ministers[portfolio]=candidate;
  const members=g.parties.filter(p=>g.coalition.includes(p.id));g.candidates[portfolio][index]=makeMinister(world,g,pick(world,members));
  if(old&&old.party!==candidate.party){const loser=partyById(g,old.party);if(loser)loser.mood=clamp(loser.mood-12,0,100);const winner=partyById(g,candidate.party);if(winner)winner.mood=clamp(winner.mood+6,0,100);}
  g.ind.popularity=clamp(g.ind.popularity-.6,0,100);refreshFx(world,id);
  world.events.push({day:world.day,type:'cabinet',country:id,portfolio,name:candidate.name});return candidate;
}

export function initGovernment(world,id){
  const c=world.countries[id];if(c.gov)return c.gov;
  const regime=regimeOf(id),seed=hashId(id);c.budget={...DEFAULT_BUDGET,...(c.budget??{})};for(const k of Object.keys(DEFAULT_BUDGET))c.budget[k]??=DEFAULT_BUDGET[k];
  const used=new Set();let families;
  if(regime==='autocracy')families=[seed%2?'right':'left','center','centerLeft'];
  else if(regime==='hybrid')families=['centerRight','centerLeft','center','right'];
  else{families=['left','centerLeft','center','centerRight','right'];if(seed%3===0)families.push('green');if(seed%4===1)families.push('regional');}
  const weights=families.map((f,i)=>regime==='autocracy'?(i?.12:.76):.4+rand(world)*(f==='centerLeft'||f==='centerRight'?1.3:.7));
  const parties=families.map((f,i)=>makeParty(world,f,weights[i],used));normalize(parties);for(const p of parties)p.base=p.support;
  const pop=c.population||1e6;
  c.gov={regime,seats:seatTotal(pop),parties,coalition:[],pacts:[],leaderParty:null,leader:null,ministers:{},candidates:{},laws:{},pending:[],mods:[],fx:{},since:0,
    nextElection:regime==='autocracy'?null:Math.floor(rand(world)*TERM_DAYS)+120,lastElection:null,campaign:null,emergency:null,polls:[],history:[],censureCooldown:0,negotiated:0,
    ind:{popularity:46+rand(world)*14,trust:48+rand(world)*12,corr:(regime==='democracy'?22:regime==='hybrid'?42:58)+rand(world)*12,unemp:.05+rand(world)*.07,growth:.024,qol:52+rand(world)*10,sec:58+rand(world)*10,ineq:34+rand(world)*14,unions:55,business:55,protest:8},
    approvedBudget:{...c.budget}};
  c.unemployment=c.gov.ind.unemp;c.inflation=c.inflation||.022+rand(world)*.015;
  dhondt(parties,c.gov.seats,regime==='autocracy'?0:.03);formGovernment(world,id);
  if(regime==='autocracy')c.ideology='authoritarian';else if(c.ideology==='authoritarian')c.ideology=['democratic','social','liberal'][seed%3];
  return c.gov;
}
export function initAllGovernments(world){for(const id of Object.keys(world.countries))initGovernment(world,id);return world;}

// Configura al jugador: partido existente o nuevo, empezar en el poder o en campaña.
export function setupHuman(world,id,{party=null,found=null,start='power',name=null}={}){
  const c=world.countries[id],g=initGovernment(world,id);let own;
  if(found){const fam=FAMILIES[found.family]?found.family:'center';own=makeParty(world,fam,.07,new Set(g.parties.map(p=>p.name)));if(found.name)own.name=String(found.name).slice(0,40);own.short=shortName(own.name);g.parties.push(own);normalize(g.parties);}
  else own=partyById(g,party)??partyById(g,g.leaderParty);
  g.human={party:own.id,role:'opposition',name:name??personName(world),funds:20,momentum:0,promises:[],broken:0,kept:0,personal:{age:Math.round(46+rand(world)*14),health:86,stress:28}};
  if(start==='power'||g.regime==='autocracy'){
    const top=Math.max(...g.parties.filter(p=>p!==own).map(p=>p.support));if(own.support<=top)own.support=top+.06;normalize(g.parties);for(const p of g.parties)p.base=p.support;
    dhondt(g.parties,g.seats,g.regime==='autocracy'?0:.03);g.leaderParty=null;formGovernment(world,id);g.ind.popularity=Math.max(g.ind.popularity,52);
    if(g.regime!=='autocracy')g.nextElection=world.day+TERM_DAYS;
  }else{for(const p of g.parties)p.base=p.support;dhondt(g.parties,g.seats,.03);formGovernment(world,id);g.nextElection=world.day+90;}
  appointCabinet(world,id);return g.human;
}
export const humanRole=(world,id)=>world.countries[id]?.gov?.human?.role??null;
export function canCommand(world,id){const g=world.countries[id]?.gov;return !g?.human||g.human.role==='president';}
function requirePresident(world,id){if(!canCommand(world,id))throw Error('Solo el gobierno puede hacerlo: estás en la oposición');}

// ---- Efectos agregados (leyes + modificadores temporales + gabinete) ----
export function refreshFx(world,id){
  const g=world.countries[id].gov,fx={};const add=(k,v)=>{fx[k]=(fx[k]??0)+v;};
  for(const lawId of Object.keys(g.laws)){const law=LAWS[lawId];if(law)for(const [k,v] of Object.entries(law.effects))add(k,v);}
  for(const m of g.mods)if(m.until>world.day)add(m.key,m.value);
  const mi=g.ministers??{},comp=k=>(mi[k]?.competence??.5)-.5;
  add('growth',comp('economy')*.012);add('infl',-comp('economy')*.006);add('sec',comp('interior')*10);add('protest',-comp('interior')*8);add('qol',comp('health')*8+comp('education')*3);add('research',comp('education')*.3);add('morale',comp('defense')*10);add('standing',comp('foreign')*6);
  add('corr',Object.values(mi).reduce((s,m)=>s+(m.corruption??0),0)/Math.max(1,Object.keys(mi).length)*24-6);
  if(g.emergency&&g.emergency.until>world.day){add('sec',10);add('protest',-18);add('trust',-6);add('corr',4);}
  g.fx=fx;return fx;
}
export function addMod(world,id,key,value,days){const g=world.countries[id].gov;g.mods.push({key,value,until:world.day+days});refreshFx(world,id);}

function warState(world,id){return foesOf(world,id).length;}
export function publicMood(c){const g=c.gov,i=g.ind;return clamp(((c.inflation??.02)-.03)*6+((c.budget?.tax??.3)-.3)*4-(i.ineq-40)/30-(i.unemp-.08)*4+(i.sec<45?(45-i.sec)/30:0),-1,1);}

function stepIndicators(world,id,days){
  const c=world.countries[id],g=c.gov,i=g.ind,fx=g.fx,b=c.budget;const k=r=>1-Math.pow(1-r,days);
  const wars=warState(world,id);g.warDays=wars?(g.warDays??0)+days:0;
  const growthPct=(c.growth??.024)*100,unempPct=i.unemp*100,inflPct=(c.inflation??.02)*100,social=b.social+b.health+b.education;
  const honeymoon=Math.max(0,1-(world.day-g.since)/180)*9,fatigue=Math.min(14,(world.day-g.since)/365*2.2),rally=wars?(g.warDays<75?7:-Math.min(18,(g.warDays-75)/25)):0;
  const targets={
    qol:clamp(28+150*social+2*(growthPct-2)-.6*Math.max(0,unempPct-7)-.5*Math.max(0,inflPct-3)-(wars?7:0)-(i.ineq-40)*.25+(fx.qol??0),5,98),
    sec:clamp(48+180*(b.military-.03)-i.protest*.25-Math.max(0,unempPct-9)*.8-(wars?6:0)+(fx.sec??0),5,98),
    ineq:clamp(44-70*(b.social-.08)-35*(b.tax-.3)+(fx.ineq??0),18,70),
    corr:clamp((g.regime==='democracy'?20:g.regime==='hybrid'?40:56)+(fx.corr??0),2,98),
    unions:clamp(52+120*(b.social-.08)-1.4*Math.max(0,unempPct-7)+(fx.unions??0),2,98),
    business:clamp(56-90*(b.tax-.3)+1.8*(growthPct-2)-.4*i.protest+(fx.business??0),2,98),
  };
  targets.trust=clamp(52+(40-i.corr)*.45-(g.human?.broken??0)*4+(g.human?.kept??0)*2+(fx.trust??0),3,97);
  targets.protest=clamp(Math.max(0,48-i.popularity)*1.3+Math.max(0,inflPct-4)*3+Math.max(0,unempPct-10)*2+Math.max(0,i.ineq-46)*.8+(i.unions<32?14:0)+(wars&&g.warDays>200?10:0)+(fx.protest??0),0,100);
  targets.popularity=clamp(50+3*(growthPct-1.5)-1.6*Math.max(0,unempPct-7)-2.2*Math.max(0,inflPct-3)+.3*(i.qol-50)+.2*(i.sec-50)-.35*Math.max(0,i.corr-30)-.22*i.protest+.2*(i.trust-50)-45*(b.tax-.3)+honeymoon-fatigue+rally+(fx.popularity??0),2,96);
  const rate={qol:.012,sec:.02,ineq:.004,corr:.008,unions:.03,business:.03,trust:.01,protest:.05,popularity:.03};
  for(const key of Object.keys(targets))i[key]+=(targets[key]-i[key])*k(rate[key]);
  for(const key of IND_KEYS)i[key]=clamp(i[key],0,100);
  i.unemp=c.unemployment??i.unemp;i.growth=c.growth??.024;
  const ps=parliamentSupport(g);
  const stabTarget=clamp(.3*i.popularity+.22*i.trust+.18*(g.regime==='autocracy'?i.sec:ps*100)+.2*i.sec-.28*i.protest+10+(fx.stab??0)-(wars?4:0),0,100);
  c.stability=clamp((c.stability??70)+(stabTarget-(c.stability??70))*k(.02),0,100);
  c.standing=clamp((c.standing??100)+((90+(fx.standing??0))-(c.standing??100))*k(.002),0,100);
}

function driftSupport(world,id,days){
  const c=world.countries[id],g=c.gov,i=g.ind,mood=publicMood(c),k=1-Math.pow(.985,days);
  const ruling=g.parties.filter(p=>g.coalition.includes(p.id)),opp=g.parties.filter(p=>!g.coalition.includes(p.id));
  const rulingBase=ruling.reduce((s,p)=>s+p.base,0),factor=.5+i.popularity/100*.95;const rulingTarget=clamp(rulingBase*factor,.05,.92);
  const oppWeight=opp.reduce((s,p)=>s+p.base*(1+.7*mood*p.econ)+(p.id===g.human?.party?g.human.momentum*.01:0),0);
  for(const p of ruling)p.support+=((rulingBase?p.base/rulingBase:1/ruling.length)*rulingTarget-p.support)*k;
  for(const p of opp){const w=p.base*(1+.7*mood*p.econ)+(p.id===g.human?.party?g.human.momentum*.01:0);p.support+=(Math.max(.005,w/Math.max(oppWeight,.001)*(1-rulingTarget))-p.support)*k;}
  normalize(g.parties);if(g.human)g.human.momentum*=Math.pow(.97,days/30);
}

// ---- Elecciones ----
export function pollFor(world,id){const g=world.countries[id].gov;return g.parties.map(p=>({id:p.id,name:p.name,short:p.short,color:p.color,support:p.support})).sort((a,b)=>b.support-a.support);}
export function runElection(world,id){
  const c=world.countries[id],g=c.gov;if(g.regime==='autocracy')throw Error('Este régimen no celebra elecciones');
  const before={leader:g.leaderParty,human:g.human?.role};
  for(const p of g.parties){p.support=Math.max(.004,p.support+(rand(world)-.5)*.04+(g.campaign?.bonus?.[p.id]??0)+(g.regime==='hybrid'&&p.id===g.leaderParty?.08:0));}
  normalize(g.parties);dhondt(g.parties,g.seats,.03);for(const p of g.parties)p.base=p.support;
  const result=formGovernment(world,id);
  g.lastElection={day:world.day,results:!g.human?[]:g.parties.map(p=>({id:p.id,short:p.short,name:p.name,color:p.color,support:p.support,seats:p.seats})).sort((a,b)=>b.seats-a.seats),leader:result.leader,coalition:result.coalition,majority:result.majority};
  g.nextElection=world.day+TERM_DAYS;g.campaign=null;g.censureCooldown=world.day+180;
  if(g.human&&before.human==='president'){const kept=g.human.promises.filter(p=>p.kept).length,broken=g.human.promises.length-kept;g.human.kept+=kept;g.human.broken+=broken;g.human.promises=[];}
  world.events.push({day:world.day,type:'election',country:id,winner:result.leader,changed:before.leader!==result.leader,human:g.human?{before:before.human,after:g.human.role}:null});
  return g.lastElection;
}
export function callSnapElection(world,id){const g=world.countries[id].gov;requirePresident(world,id);if(g.regime==='autocracy')throw Error('Sin elecciones en una autocracia');if(g.lastElection&&world.day-g.lastElection.day<180)throw Error('Han pasado menos de 6 meses de las últimas elecciones');if(g.campaign)throw Error('Ya hay campaña en curso');g.nextElection=world.day+CAMPAIGN_DAYS;startCampaign(world,id);g.ind.popularity=clamp(g.ind.popularity-2,0,100);world.events.push({day:world.day,type:'snapElection',country:id});return g.nextElection;}
export function startCampaign(world,id){const g=world.countries[id].gov;g.campaign={start:world.day,focus:null,bonus:{},debate:false};}
export const CAMPAIGN_FOCUS=Object.freeze({economy:{label:'Economía y empleo',promise:'Bajar el desempleo',check:(c)=>c.gov.ind.unemp<c.gov.startUnemp},security:{label:'Seguridad',promise:'Más seguridad',check:c=>c.gov.ind.sec>60},social:{label:'Servicios sociales',promise:'Mejorar la calidad de vida',check:c=>c.gov.ind.qol>60},integrity:{label:'Regeneración',promise:'Reducir la corrupción',check:c=>c.gov.ind.corr<30},taxes:{label:'Bajar impuestos',promise:'Impuestos por debajo del 28 %',check:c=>c.budget.tax<.28}});
export function setCampaignFocus(world,id,focus){const c=world.countries[id],g=c.gov;if(!g.campaign||!g.human)throw Error('No hay campaña');if(!CAMPAIGN_FOCUS[focus])throw Error('Enfoque inválido');if(g.campaign.focus)throw Error('Ya elegiste el eje de campaña');g.campaign.focus=focus;const own=partyById(g,g.human.party),mood=publicMood(c);const fit={economy:(c.gov.ind.unemp-.07)*3,security:(55-g.ind.sec)/40,social:(55-g.ind.qol)/40,integrity:(g.ind.corr-35)/40,taxes:mood};g.campaign.bonus[own.id]=(g.campaign.bonus[own.id]??0)+clamp(.015+.03*fit[focus],-.01,.05);g.human.promises.push({focus,text:CAMPAIGN_FOCUS[focus].promise,kept:false});g.startUnemp=g.ind.unemp;return g.campaign;}
export function campaignRally(world,id){const c=world.countries[id],g=c.gov;if(!g.human)throw Error('Sin jugador');if(g.human.funds<5)throw Error('Fondos del partido insuficientes');g.human.funds-=5;g.human.momentum+=3;if(g.campaign){const own=g.human.party;g.campaign.bonus[own]=(g.campaign.bonus[own]??0)+.006;}g.human.personal.stress=clamp(g.human.personal.stress+3,0,100);return g.human.momentum;}

// ---- Leyes y parlamento ----
export function lawVotes(world,id,lawId,repeal=false){
  const g=world.countries[id].gov,law=LAWS[lawId];if(!law)throw Error('Ley desconocida');const econ=repeal?-law.econ:law.econ;let yes=0;const byParty=[];
  for(const p of g.parties){const d=Math.abs(p.econ-econ),inGov=g.coalition.includes(p.id),pact=g.pacts.some(x=>x.party===p.id);const vote=inGov?d<=1.35&&p.mood>20:pact?d<=1.2:d<=.55;if(vote)yes+=p.seats;byParty.push({id:p.id,short:p.short,seats:p.seats,yes:vote});}
  return {yes,total:g.seats,passes:yes>g.seats/2,byParty};
}
export function proposeLaw(world,id,lawId,{repeal=false,ai=false}={}){
  const c=world.countries[id],g=c.gov,law=LAWS[lawId];if(!law)throw Error('Ley desconocida');if(!ai)requirePresident(world,id);
  if(!repeal&&g.laws[lawId])throw Error('La ley ya está vigente');if(repeal&&!g.laws[lawId])throw Error('La ley no está vigente');
  if(law.regime&&law.regime!==g.regime)throw Error('No aplicable a este régimen');if(g.pending.some(p=>p.law===lawId))throw Error('Ya está en trámite');
  if(g.regime==='autocracy'){enactLaw(world,id,lawId,repeal);g.ind.trust=clamp(g.ind.trust-2,0,100);return {decree:true};}
  g.pending.push({law:lawId,repeal,day:world.day+LAW_DEBATE_DAYS});world.events.push({day:world.day,type:'lawProposed',country:id,law:lawId,repeal});return {day:world.day+LAW_DEBATE_DAYS};
}
export function enactLaw(world,id,lawId,repeal=false){
  const c=world.countries[id],g=c.gov,law=LAWS[lawId];
  if(repeal){delete g.laws[lawId];}else{g.laws[lawId]=world.day;for(const [k,v] of Object.entries(law.once??{}))if(k==='treasury')c.treasury+=v*c.gdp;}
  const align=(1-Math.abs((repeal?-law.econ:law.econ)-publicMood(c)))*2.5;g.ind.popularity=clamp(g.ind.popularity+(repeal?0:(law.pop??0))+align-1,0,100);
  for(const p of g.parties){const d=Math.abs(p.econ-(repeal?-law.econ:law.econ));if(g.coalition.includes(p.id))p.mood=clamp(p.mood+(d<.5?4:d>1?-8:0),0,100);}
  if(lawId==='democraticTransition'&&!repeal){g.regime='hybrid';g.nextElection=world.day+365;const used=new Set(g.parties.map(p=>p.name));for(const fam of ['centerRight','green'])if(!g.parties.some(p=>p.family===fam)){const p=makeParty(world,fam,.08,used);g.parties.push(p);}normalize(g.parties);for(const p of g.parties)p.base=p.support;c.stability=clamp(c.stability-10,0,100);c.ideology='democratic';}
  refreshFx(world,id);world.events.push({day:world.day,type:repeal?'lawRepealed':'lawPassed',country:id,law:lawId});
}
function resolvePending(world,id){
  const g=world.countries[id].gov;const due=g.pending.filter(p=>p.day<=world.day);g.pending=g.pending.filter(p=>p.day>world.day);const results=[];
  for(const item of due){const vote=lawVotes(world,id,item.law,item.repeal);if(vote.passes)enactLaw(world,id,item.law,item.repeal);else{world.events.push({day:world.day,type:'lawRejected',country:id,law:item.law});if(g.human?.role==='president')g.ind.popularity=clamp(g.ind.popularity-2,0,100);}results.push({...item,...vote});}
  if(due.length&&g.human)g.lastVotes=[...(g.lastVotes??[]),...results].slice(-8);return results;
}
const PACT_DEMANDS={left:['minWage','universalHealth','wealthTax'],centerLeft:['universalHealth','housingPlan','educationPlan'],green:['carbonTax','greenTransition'],center:['antiCorruption','judicialIndependence','freeTrade'],centerRight:['securityPlan','corporateTaxCut','freeTrade'],right:['borderControl','conscription','securityPlan'],regional:['decentralization']};
export function pactDemand(world,id,partyId){const g=world.countries[id].gov,p=partyById(g,partyId);if(!p)throw Error('Partido inválido');return (PACT_DEMANDS[p.family]??[]).find(l=>!g.laws[l])??null;}
export function proposePact(world,id,partyId){
  const c=world.countries[id],g=c.gov,p=partyById(g,partyId);requirePresident(world,id);if(!p||g.coalition.includes(partyId))throw Error('Ese partido ya está en el gobierno');if(g.pacts.some(x=>x.party===partyId))throw Error('Ya existe un pacto');if(g.regime==='autocracy')throw Error('No hay parlamento libre');
  const leader=partyById(g,g.leaderParty),d=Math.abs(p.econ-leader.econ);if(d>1.25)return {accepted:false,reason:'Distancia ideológica excesiva'};
  const demand=pactDemand(world,id,partyId);if(demand)enactLaw(world,id,demand);
  g.pacts.push({party:partyId,day:world.day,demand});for(const q of g.parties)if(g.coalition.includes(q.id)&&Math.abs(q.econ-p.econ)>1.2)q.mood=clamp(q.mood-15,0,100);
  world.events.push({day:world.day,type:'pact',country:id,party:partyId,demand});return {accepted:true,demand};
}
export function negotiate(world,id,side){const c=world.countries[id],g=c.gov;requirePresident(world,id);if(world.day<g.negotiated)throw Error('Mesa de negociación reciente: espera unos días');const cost=c.gdp*.015;if(c.treasury<cost)throw Error('Tesoro insuficiente');c.treasury-=cost;g.negotiated=world.day+45;if(side==='unions'){g.ind.unions=clamp(g.ind.unions+12,0,100);g.ind.business=clamp(g.ind.business-4,0,100);addMod(world,id,'unions',5,180);}else{g.ind.business=clamp(g.ind.business+12,0,100);g.ind.unions=clamp(g.ind.unions-4,0,100);addMod(world,id,'business',5,180);}g.ind.protest=clamp(g.ind.protest-6,0,100);return cost;}
export function declareEmergency(world,id,lift=false){const c=world.countries[id],g=c.gov;requirePresident(world,id);if(lift){g.emergency=null;refreshFx(world,id);return null;}if(g.emergency)throw Error('El estado de emergencia ya está activo');const crisis=g.ind.protest>45||warState(world,id)>0||c.stability<40;if(g.regime!=='autocracy'&&parliamentSupport(g)<=.5){g.ind.trust=clamp(g.ind.trust-8,0,100);g.ind.popularity=clamp(g.ind.popularity-4,0,100);}g.emergency={since:world.day,until:world.day+90};g.ind.popularity=clamp(g.ind.popularity+(crisis?3:-6),0,100);refreshFx(world,id);world.events.push({day:world.day,type:'emergency',country:id});return g.emergency;}
export function setBudget(world,id,key,value){const c=world.countries[id],g=c.gov;if(!(key in c.budget))throw Error('Partida inválida');if(g){requirePresident(world,id);if(g.regime!=='autocracy'&&parliamentSupport(g)<=.5&&!g.emergency){const base=g.approvedBudget?.[key]??c.budget[key];if(Math.abs(value-base)>.0201)throw Error('Gobierno en minoría: máximo ±2 puntos sobre el presupuesto aprobado');}if(g.loan&&g.loan.until>world.day&&key==='social'&&value>c.budget.social)throw Error('El rescate exige austeridad social');}c.budget[key]=clamp(Math.round(value*100)/100,0,key==='tax'?.65:.3);return c.budget[key];}

export function censureMotion(world,id){
  const c=world.countries[id],g=c.gov,h=g.human;if(!h||h.role!=='opposition')throw Error('Solo la oposición puede presentarla');if(g.regime==='autocracy')throw Error('No hay parlamento libre');if(world.day<g.censureCooldown)throw Error('Debe pasar más tiempo desde la última moción');
  const own=partyById(g,h.party);const option=bestCoalition(g,own,g.coalition);g.censureCooldown=world.day+180;
  const passes=option.majority&&g.ind.popularity<48;
  if(passes){const exclude=g.parties.filter(p=>!option.team.includes(p)).map(p=>p.id);g.leaderParty=null;formGovernment(world,id,{exclude});g.ind.popularity=55;}
  world.events.push({day:world.day,type:'censure',country:id,passes,byHuman:true});return {passes,seats:option.seats};
}
export function resolveCensureAgainstHuman(world,id,defended){
  const g=world.countries[id].gov,human=partyById(g,g.human.party);const rivals=g.parties.filter(p=>!g.coalition.includes(p.id)&&!g.pacts.some(x=>x.party===p.id)).sort((a,b)=>b.seats-a.seats);
  if(!rivals.length)return {passes:false};const alt=bestCoalition(g,rivals[0],[...g.coalition,...g.pacts.map(x=>x.party),human.id]);
  const passes=alt.majority&&(!defended||rand(world)>g.ind.popularity/70);
  if(passes){const exclude=g.parties.filter(p=>!alt.team.includes(p)).map(p=>p.id);g.leaderParty=null;formGovernment(world,id,{exclude});}
  world.events.push({day:world.day,type:'censure',country:id,passes,byHuman:false});g.censureCooldown=world.day+240;return {passes,seats:alt.seats};
}
export function censureThreat(world,id){const g=world.countries[id].gov;if(!g.human||g.human.role!=='president'||g.regime==='autocracy'||world.day<g.censureCooldown)return false;if(parliamentSupport(g)>.5||g.ind.popularity>38)return false;const human=partyById(g,g.human.party);const rivals=g.parties.filter(p=>!g.coalition.includes(p.id)&&!g.pacts.some(x=>x.party===p.id)).sort((a,b)=>b.seats-a.seats);if(!rivals.length)return false;return bestCoalition(g,rivals[0],[...g.coalition,...g.pacts.map(x=>x.party),human.id]).majority;}

export function requestBailout(world,id){const c=world.countries[id],g=c.gov;if(g?.human)requirePresident(world,id);if(g.loan&&g.loan.until>world.day)throw Error('Ya hay un rescate en vigor');const amount=c.gdp*.06;c.treasury+=amount;g.loan={amount,since:world.day,until:world.day+730};if(c.budget.social>.06)c.budget.social=.06;addMod(world,id,'popularity',-4,240);addMod(world,id,'business',6,365);c.standing=clamp((c.standing??100)-4,0,100);world.events.push({day:world.day,type:'bailout',country:id});return amount;}

// ---- Gobierno de la IA (misma simulación, decisiones automáticas) ----
function aiDomestic(world,id){
  const c=world.countries[id],g=c.gov,leader=partyById(g,g.leaderParty),i=g.ind,b=c.budget,ratio=c.treasury/Math.max(c.gdp,1);
  const balance=b.tax-BUDGET_KEYS.reduce((s,k)=>s+b[k],0)-(g.fx.upkeep??0);if((ratio<0||balance<-.03)&&b.tax<.45)b.tax=+(b.tax+.01).toFixed(2);else if(ratio>.15&&balance>-.01&&b.tax>.15)b.tax=+(b.tax-.01).toFixed(2);if(ratio<-.2&&b.social>.05)b.social=+(b.social-.01).toFixed(2);
  if(warState(world,id)&&b.military<.09)b.military=+(b.military+.01).toFixed(2);else if(!warState(world,id)&&b.military>.05&&leader&&leader.econ<.3)b.military=+(b.military-.01).toFixed(2);
  if(i.qol<45&&ratio>0&&b.health<.08)b.health=+(b.health+.01).toFixed(2);
  if(i.protest>55&&!g.emergency&&rand(world)<.3){g.emergency={since:world.day,until:world.day+90};refreshFx(world,id);}
  if(leader&&rand(world)<.06){const misfit=Object.keys(g.laws).find(l=>LAWS[l]&&!LAWS[l].regime&&Math.abs(LAWS[l].econ-leader.econ)>1.1);if(misfit&&rand(world)<.5){try{proposeLaw(world,id,misfit,{repeal:true,ai:true});}catch{}}else{const options=Object.entries(LAWS).filter(([lid,l])=>!g.laws[lid]&&!l.regime&&Math.abs(l.econ-leader.econ)<.45);if(options.length){const [lawId]=pick(world,options);try{proposeLaw(world,id,lawId,{ai:true});}catch{}}}}
  if(ratio<-.6&&!(g.loan&&g.loan.until>world.day)&&rand(world)<.4)requestBailout(world,id);
}
function revolutionCheck(world,id){
  const c=world.countries[id],g=c.gov;if(g.human)return;
  if(g.regime==='autocracy'&&g.ind.protest>72&&c.stability<32&&rand(world)<.25){g.regime='hybrid';g.nextElection=world.day+365;const used=new Set(g.parties.map(p=>p.name));g.parties.push(makeParty(world,'centerLeft',.2,used),makeParty(world,'center',.15,used));normalize(g.parties);dhondt(g.parties,g.seats,.03);g.leaderParty=null;formGovernment(world,id);c.stability=40;g.ind.protest=30;world.events.push({day:world.day,type:'revolution',country:id});}
}

export function governmentDay(world){
  for(const id of [world.player,...(world.humans??[])])if(id&&world.countries[id]?.gov&&!world.countries[id].gov.human&&world.formerPlayer!==id)setupHuman(world,id,{start:'power'});
  for(const [id,c] of Object.entries(world.countries)){
    if(!c.gov){if(world.day%30===0)initGovernment(world,id);continue;}
    if(!(c.territory>0))continue;const g=c.gov,human=!!g.human,offset=hashId(id)%30;
    if(g.pending.length)resolvePending(world,id);
    if(g.emergency&&g.emergency.until<=world.day){g.emergency=null;refreshFx(world,id);if(human)world.events.push({day:world.day,type:'emergencyEnd',country:id});}
    if(g.mods.length&&g.mods.some(m=>m.until<=world.day)){g.mods=g.mods.filter(m=>m.until>world.day);refreshFx(world,id);}
    if(human){stepIndicators(world,id,1);if(world.day%30===offset)driftSupport(world,id,30);const p=g.human.personal;p.age+=1/365;p.stress=clamp(p.stress+((22+g.ind.protest*.3+(warState(world,id)?14:0)+(parliamentSupport(g)<.5?8:0))-p.stress)*.01,0,100);p.health=clamp(p.health+((p.stress>70?-.04:.012)-(p.age>70?.01:0)),0,100);if(world.day%7===0)g.human.funds+=Math.max(0,(partyById(g,g.human.party)?.support??0)*2.5);}
    else if(world.day%30===offset){stepIndicators(world,id,30);driftSupport(world,id,30);aiDomestic(world,id);revolutionCheck(world,id);}
    if(g.regime!=='autocracy'&&g.nextElection!=null){if(!g.campaign&&world.day>=g.nextElection-CAMPAIGN_DAYS&&world.day<g.nextElection)startCampaign(world,id);if(world.day>=g.nextElection)runElection(world,id);}
    if(world.day%30===offset){g.polls.push({day:world.day,s:g.parties.map(p=>+p.support.toFixed(4))});if(g.polls.length>(human?160:6))g.polls.shift();
      if(human){const i=g.ind;g.history.push({day:world.day,pop:+i.popularity.toFixed(1),growth:+(c.growth??0).toFixed(4),unemp:+i.unemp.toFixed(4),infl:+(c.inflation??0).toFixed(4),stab:+(c.stability??0).toFixed(1)});if(g.history.length>480)g.history.shift();
        for(const pr of g.human.promises)pr.kept=!!CAMPAIGN_FOCUS[pr.focus]?.check(c);}}
  }
}
export function ensureGovernments(world){for(const id of Object.keys(world.countries))initGovernment(world,id);for(const id of [world.player,...(world.humans??[])].filter(Boolean))if(!world.countries[id].gov.human)setupHuman(world,id,{start:'power'});return world;}
export {BUDGET_KEYS,PORTFOLIOS,LAWS};
