// IA estratégica de los países. Cada nación tiene una personalidad derivada de su
// ideología, régimen, líder y estabilidad; evalúa amenazas, oportunidades,
// reivindicaciones, alianzas, sanciones y paz. Todas las decisiones quedan en
// world.aiLog con sus razones principales.
import {relation,treaty,foesOf,peekRelation} from '../sim/diplomacy.js?u7';
import {order,recruit,queueRecruit,quote,march} from '../sim/army.js?u7';
import {troops,inTraining,manpowerCap,upkeepPerK,recruitCostPerK,recruitTroops,garrison,qualityTarget} from '../sim/military.js?u7';
import {sameBloc} from '../data/blocs.js?u7';
import {rand,hashId,clamp} from '../sim/rng.js?u7';
import {pushEvent} from '../sim/events.js?u7';
import {peace} from '../sim/diplomacy.js?u7';

const PACTS=['nonAggression','truce','alliance','defense','trade','militaryAccess'];
export function humanControlled(world,id){if(id!==world.player&&!world.humans?.includes(id))return false;const h=world.countries[id]?.gov?.human;return !h||h.role==='president';}
// Caché de un único pase de IA: evita recorrer ejércitos y tratados por cada opción.
let cache=null;
function buildCache(world){const powerBy=new Map(),cellBy=new Map(),allies=new Map();for(const a of world.armies){powerBy.set(a.country,(powerBy.get(a.country)??0)+a.strength*(a.equipment??1)*(.5+(a.morale??75)/150));const k=a.country+'|'+a.cell;cellBy.set(k,(cellBy.get(k)??0)+a.strength*(a.equipment??1));}
  for(const [key,pair] of Object.entries(world.diplomacy??{})){if(pair.atWar||!pair.treaties.some(t=>t.type==='defense'||t.type==='alliance'))continue;const [x,y]=key.split('|');if(!allies.has(x))allies.set(x,[]);if(!allies.has(y))allies.set(y,[]);allies.get(x).push(y);allies.get(y).push(x);}
  return {world,day:world.day,n:world.armies.length,powerBy,cellBy,allies};}
function getCache(world){if(!cache||cache.world!==world||cache.day!==world.day||cache.n!==world.armies.length)cache=buildCache(world);return cache;}
export function power(world,id){return getCache(world).powerBy.get(id)??0;}
const cellPower=(world,id,cell)=>getCache(world).cellBy.get(id+'|'+cell)??0;
export function personality(world,id){const c=world.countries[id],g=c.gov;let aggression=.22+(c.ideology==='authoritarian'?.25:0)+(c.leader?.trait==='hawk'?.15:0)+(g?.regime==='autocracy'?.12:g?.regime==='hybrid'?.05:0)+((c.stability??70)<35?.08:0)+(hashId(id)%13)/100;if(g?.ind&&g.ind.popularity<30)aggression+=.06;return {aggression:clamp(aggression,.05,.9),caution:clamp(.6-aggression*.4+((c.standing??100)-80)/200,.1,.9)};}
function warsOf(world,id){return foesOf(world,id).map(foe=>({foe,pair:relation(world,id,foe)}));}
function alliesPower(world,foe){return (getCache(world).allies.get(foe)??[]).reduce((s,o)=>s+power(world,o)*.35,0);}

export function planAI(world,id){
  const country=world.countries[id];if(!country)return null;const me=personality(world,id);
  const armies=world.armies.filter(a=>a.country===id),idle=armies.filter(a=>a.strength>.3&&!a.order);
  const owned=Object.entries(world.cells).filter(([,cell])=>cell.controller===id);
  if(!owned.length)return null;
  const wars=warsOf(world,id);
  if(!idle.length&&!wars.length)return {country:id,action:country.treasury>country.gdp*.01?'recruit':'rebuild',target:owned[0][0],reasons:['Defensa insuficiente',`Tesoro ${country.treasury.toFixed(0)}`]};
  // Guerra en curso: presionar el frente más débil o recuperar territorio propio.
  if(wars.length&&idle.length){let best=null;for(const army of idle)for(const target of world.cells[army.cell].neighbors){const owner=world.cells[target].controller;if(!wars.some(w=>w.foe===owner))continue;const defense=cellPower(world,owner,target),claim=world.cells[target].native===id?40:0;const score=army.strength*(army.equipment??1)-defense*1.1+claim;if(!best||score>best.score)best={army,target,score,owner,defense};}
    if(best&&best.score>-best.defense*.2)return {country:id,action:'expand',army:best.army.id,target:best.target,score:best.score,reasons:[`Guerra con ${world.countries[best.owner].name}`,`Defensa del frente ${best.defense.toFixed(0)}`,world.cells[best.target].native===id?'Recuperar territorio propio':'Ofensiva']};}
  // Expansión: requiere enemistad, superioridad clara y una personalidad dispuesta.
  const options=[];
  if(!wars.length&&country.treasury>country.gdp*.005)for(const army of idle)for(const target of world.cells[army.cell].neighbors){
    const foe=world.cells[target].controller;if(foe===id)continue;const pair=peekRelation(world,id,foe),claim=world.cells[target].native===id;
    const pacts=pair.treaties.some(t=>PACTS.includes(t.type));const limit=world.rules.aiMinRelationForWar+(claim?18:0);
    if(sameBloc(id,foe)||pacts||pair.value>=limit)continue;
    const field=idle.filter(a=>a.cell===army.cell).reduce((s,a)=>s+a.strength*(a.equipment??1),0),distracted=foesOf(world,foe).length?.6:1,defense=(cellPower(world,foe,target)+garrison(world,target)+alliesPower(world,foe))*distracted;
    if(field<=defense*(1.5-me.aggression*.6)+.5)continue;
    const prize=world.points.filter(p=>p.cell===target).reduce((sum,p)=>sum+p.gdp,0);
    const score=Math.min(12,prize/Math.max(country.gdp,1)*25)+(claim?25:0)+me.aggression*18+clamp((field-defense)/Math.max(defense,1),-2,4)*2.5-pair.value*.3-(foe===world.player?10:0)-(100-(country.standing??100))*.1;
    options.push({army,target,foe,prize,defense,score,relation:pair.value,claim});
  }
  options.sort((a,b)=>b.score-a.score);
  if(options[0]?.score>world.rules.aiWarThreshold){const best=options[0];return {country:id,action:'expand',army:best.army.id,target:best.target,score:best.score,reasons:[best.claim?`Reivindica ${world.countries[world.cells[best.target].native]?.name??'territorio'}`:`Disputa fronteriza: relación ${best.relation.toFixed(0)}`,`PIB ${best.prize.toFixed(0)} frente a defensa ${best.defense.toFixed(0)}`,`Agresividad ${(me.aggression*100).toFixed(0)} %`]};}
  const target=owned[0][0];const neighbors=[...new Set(owned.flatMap(([,cell])=>cell.neighbors.map(n=>world.cells[n].controller)))].filter(o=>o!==id);
  const friendly=neighbors.find(o=>{const p=peekRelation(world,id,o);return !p.atWar&&p.value>=55&&!p.treaties.some(t=>t.type==='trade')&&country.treasury>country.gdp*.003;});
  return {country:id,action:country.treasury<country.gdp*.005?'rebuild':'cooperate',target:friendly?owned.find(([,cell])=>cell.neighbors.some(n=>world.cells[n].controller===friendly))?.[0]??target:target,partner:friendly,reasons:[`Tesoro ${country.treasury.toFixed(0)}`,'Sin ataque justificado; priorizar estabilidad']};
}

function desiredPower(world,id){const c=world.countries[id],me=personality(world,id);let threat=0;for(const [,cell] of Object.entries(world.cells))if(cell.controller===id)for(const n of cell.neighbors){const o=world.cells[n].controller;if(o===id)continue;const p=peekRelation(world,id,o);if(p.atWar||p.value<40)threat=Math.max(threat,power(world,o));}const sustainable=c.budget.military*c.gdp/Math.max(world.rules.maintenanceRate*365,1e-6);return Math.min(100+c.gdp*.45*(.6+me.aggression)+threat*.4,Math.max(100,sustainable*1.15));}
function recruitPlan(world,id){const c=world.countries[id],me=personality(world,id),have=troops(world,id)+inTraining(c),wars=warsOf(world,id).length;let threat=0;for(const [,cell] of Object.entries(world.cells))if(cell.controller===id)for(const n of cell.neighbors){const o=world.cells[n].controller;if(o===id)continue;const p=peekRelation(world,id,o);if(p.atWar||p.value<35)threat=Math.max(threat,troops(world,o)*.35);}const sustain=(c.budget?.military??.02)*c.gdp*.45/Math.max(upkeepPerK(c),1e-9),base=Math.max(c.baseTroops??0,.5),target=Math.min(manpowerCap(c)*.9,sustain,Math.max(base*(1+me.aggression*.05+(wars?.3:0)),Math.min(threat,base*1.3)));if(have>=target||qualityTarget(world,id,have+1)<.55)return;const cell=Object.keys(world.cells).find(k=>world.cells[k].controller===id&&k===id)??Object.keys(world.cells).find(k=>world.cells[k].controller===id);if(!cell)return;const k=Math.max(.5,Math.min(target-have,have*.05+1)),cost=k*recruitCostPerK(world,id);if(c.treasury<cost*1.5+c.gdp*.005)return;try{recruitTroops(world,id,k,cell);}catch{}}

function considerPeace(world,id){for(const {foe,pair} of warsOf(world,id)){
  const days=world.day-(pair.warStart??world.day);if(days<60||world.day-(pair.lastOffer??-999)<120)continue;
  const mine=power(world,id),theirs=power(world,foe),lost=Object.values(world.cells).filter(c=>c.native===id&&c.controller===foe).length;
  const weary=mine<theirs*.7||lost>0&&mine<theirs||days>300||(world.countries[id].stability??60)<32;if(!weary)continue;pair.lastOffer=world.day;
  if(humanControlled(world,foe)){pushEvent(world,foe,'peace_proposal',{foe:id,foeName:world.countries[id].name},{target:id});world.aiLog.push({day:world.day,country:id,action:'peace',target:foe,reasons:['Propone la paz al jugador',`Guerra de ${days} días`]});continue;}
  const foeMine=power(world,foe),foeWeary=foeMine<mine*1.2||days>420||(world.countries[foe].stability??60)<35||rand(world)<.25;
  if(foeWeary){peace(world,foe,id);world.aiLog.push({day:world.day,country:id,action:'peace',target:foe,reasons:[`Paz tras ${days} días`,`Fuerzas ${mine.toFixed(0)} frente a ${foeMine.toFixed(0)}`]});}
}}

function considerAlliances(world,id){const c=world.countries[id];if((c.researchPoints??0)<30)return;const neighbors=new Set();for(const cell of Object.values(world.cells))if(cell.controller===id)for(const n of cell.neighbors)neighbors.add(world.cells[n].controller);neighbors.delete(id);
  const threat=[...neighbors].find(o=>{const p=peekRelation(world,id,o);return (p.atWar||p.value<35)&&power(world,o)>power(world,id)*1.3;});if(!threat)return;
  for(const o of neighbors){if(o===threat||humanControlled(world,o))continue;const p=peekRelation(world,id,o);if(p.atWar||p.value<70||p.treaties.some(t=>t.type==='defense'))continue;if(peekRelation(world,o,threat).value>45)continue;try{const r=treaty(world,id,o,'defense');if(r.accepted){world.aiLog.push({day:world.day,country:id,action:'ally',target:o,reasons:[`Amenaza común: ${world.countries[threat].name}`]});return;}}catch{}}}

function considerSanctions(world,id){const recent=world.events.slice(-120).filter(e=>e.type==='war'&&e.a!==id&&e.b!==id&&world.day-e.day<60&&e.reason!=='Defensa');for(const e of recent){const victim=peekRelation(world,id,e.b),aggressor=peekRelation(world,id,e.a);if(victim.value>65&&aggressor.value<45&&!aggressor.treaties.some(t=>t.type==='sanctions')&&rand(world)<.3){const real=relation(world,id,e.a);real.treaties.push({type:'sanctions',day:world.day});real.value=clamp(real.value-6,0,100);world.events.push({day:world.day,type:'sanctions',a:id,b:e.a});world.aiLog.push({day:world.day,country:id,action:'sanction',target:e.a,reasons:[`Condena la agresión contra ${world.countries[e.b].name}`]});return;}}}

// Relaciones vivas: tienden a una afinidad que depende de régimen, ideología,
// comercio, alianzas, fronteras, guerras y una rivalidad histórica fija por pareja.
export function diplomacyDrift(world){
  const occupiedPairs=new Set();for(const c of Object.values(world.cells))if(c.native&&c.native!==c.controller)occupiedPairs.add([c.native,c.controller].sort().join('|'));
  const pairs=new Set(Object.keys(world.diplomacy??{}));for(const [id,cell] of Object.entries(world.cells))for(const n of cell.neighbors){const a=cell.controller,b=world.cells[n].controller;if(a!==b)pairs.add([a,b].sort().join('|'));}
  for(const key of pairs){const [a,b]=key.split('|');const A=world.countries[a],B=world.countries[b];if(!A||!B||!(A.territory>0)||!(B.territory>0)){const p=world.diplomacy[key];if(p&&!p.atWar&&!p.treaties.length)delete world.diplomacy[key];continue;}const pair=relation(world,a,b);
    const ra=A.gov?.regime,rb=B.gov?.regime,rivalry=(hashId(key)%31)-15;
    let target=50+rivalry+(ra&&ra===rb?8:0)-((ra==='democracy'&&rb==='autocracy')||(rb==='democracy'&&ra==='autocracy')?12:0)+(A.ideology===B.ideology?5:0);
    for(const t of pair.treaties){if(t.type==='trade')target+=10;if(t.type==='alliance'||t.type==='defense')target+=14;if(t.type==='sanctions'||t.type==='embargo')target-=18;if(t.type==='truce')target-=5;}
    if(pair.atWar)target=Math.min(target,15);if(sameBloc(a,b))target=Math.max(target,80);
    if(occupiedPairs.has(key))target-=22;
    pair.value=clamp(pair.value+(target-pair.value)*.05+(rand(world)-.5)*1.6,0,100);
    pair.treaties=pair.treaties.filter(t=>!(t.type==='truce'&&world.day-t.day>1095)&&!(t.type==='sanctions'&&pair.value>55&&world.day-t.day>365));
  }
}

export function runAI(world){world.aiLog??=[];for(const id of Object.keys(world.countries)){
 if(humanControlled(world,id))continue;const c=world.countries[id];if(c.territory===0)continue;
 const plan=planAI(world,id);if(!plan)continue;const cadence=(hashId(id)>>>3)%4===(world.day/7)%4;
 if(plan.action==='expand'){const atWar=warsOf(world,id).length>0,eager=atWar||rand(world)<personality(world,id).aggression*.06;if(eager){world.aiLog.push({day:world.day,...plan});const army=world.armies.find(a=>a.id===plan.army);for(const a of world.armies.filter(x=>x.country===id&&x.cell===army.cell&&!x.order&&x.strength>.3))try{order(world,a.id,'attack',plan.target);}catch{}if(!atWar)world.events.push({day:world.day,type:'warning',a:id,b:world.cells[plan.target].controller,reasons:plan.reasons});}}
 else world.aiLog.push({day:world.day,...plan});
 if(cadence||plan.action==='recruit')recruitPlan(world,id);
 if(plan.action==='cooperate'&&plan.partner&&(c.researchPoints??0)>10&&!humanControlled(world,plan.partner)&&rand(world)<.3)try{treaty(world,id,plan.partner,'trade');}catch{}
 if(world.day%28===(hashId(id)%4)*7){considerPeace(world,id);considerAlliances(world,id);considerSanctions(world,id);}
 }world.aiLog=world.aiLog.slice(-120);}
