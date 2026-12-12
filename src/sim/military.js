// Modelo militar con cifras reales.
// - La fuerza de un ejército se mide en miles de soldados (strength 199 = 199.000).
// - Mantener un soldado cuesta al año 1,5 veces el PIB por habitante del país;
//   lo que sobra del presupuesto de defensa se invierte en equipo y eleva la calidad.
// - Reclutar cuesta 0,6 veces el PIB por habitante por soldado y se encarece a medida
//   que el ejército se acerca al límite movilizable (1,5 % de la población).
import {clamp} from './world.js?u7';

export const MILITARY=Object.freeze({upkeepPerCapita:1.5,recruitPerCapita:.6,mobilizable:.015,trainingDays:20,qualityRef:60000,militiaPerMillion:.4});
export const gdpPerCapita=c=>Math.max(300,(c.gdp??0)*1e9/Math.max(c.population??1,1));
export const troops=(world,id)=>world.armies.reduce((s,a)=>a.country===id?s+a.strength:s,0);
export const inTraining=c=>(c.training??[]).reduce((s,t)=>s+(t.k??0),0);
export const manpowerCap=c=>(c.population??0)*MILITARY.mobilizable/1000;
// Miles de millones de USD al año por cada 1.000 soldados.
export const upkeepPerK=c=>1000*gdpPerCapita(c)*MILITARY.upkeepPerCapita/1e9;
export function recruitCostPerK(world,id){const c=world.countries[id],t=troops(world,id)+inTraining(c),cap=Math.max(1,manpowerCap(c));return 1000*gdpPerCapita(c)*MILITARY.recruitPerCapita/1e9*(1+3*Math.min(1.5,t/cap)**2);}
export function qualityTarget(world,id,t=troops(world,id)){const c=world.countries[id];if(t<=0)return 1;const budget=(c.budget?.military??0)*c.gdp,equip=Math.max(0,budget-upkeepPerK(c)*t),perSoldier=equip*1e9/(t*1000);return clamp(Math.pow(Math.max(perSoldier,1)/MILITARY.qualityRef,.35),.3,2.5);}
// Milicia y reservas locales que defienden un país aunque no haya ejército (miles).
export function garrison(world,cellId){const cell=world.cells[cellId];if(!cell)return 0;const pop=world.points.reduce((s,p)=>p.cell===cellId?s+p.population:s,0),c=world.countries[cell.controller];return (pop/1e6)*MILITARY.militiaPerMillion*(c?.quality??1)*(cell.controller===cell.native?1:.5);}

export function recruitTroops(world,id,k,cell){const c=world.countries[id];if(!c)throw Error('País inválido');k=Math.round(k*10)/10;if(!(k>0))throw Error('Cantidad inválida');if(world.cells[cell]?.controller!==id)throw Error('Elige un país propio para reclutar');const cap=manpowerCap(c),t=troops(world,id)+inTraining(c);if(t+k>cap+1e-9)throw Error(`Sin reclutas disponibles: límite ${fmtK(cap)} soldados`);const cost=k*recruitCostPerK(world,id);if(c.treasury<cost)throw Error(`Fondos insuficientes: hacen falta ${money(cost)}`);c.treasury-=cost;c.training??=[];const item={id:`training-${world.seed++}`,k,cell,days:MILITARY.trainingDays,price:cost};c.training.push(item);world.events.push({day:world.day,type:'training',country:id,k});return item;}
export function demobilize(world,id,armyId,k){const a=world.armies.find(x=>x.id===armyId&&x.country===id);if(!a)throw Error('Sin ejército seleccionado');k=Math.min(k,a.strength);a.strength-=k;if(a.strength<.05)world.armies=world.armies.filter(x=>x!==a);return k;}
export function addTroops(world,id,cell,k){const idle=world.armies.find(a=>a.country===id&&a.cell===cell&&!a.order);if(idle){idle.strength+=k;return idle;}const c=world.countries[id],a={id:`unit-${world.seed++}`,country:id,type:'infantry',cell,strength:k,morale:75,equipment:c?.quality??1,order:null};world.armies.push(a);return a;}
// Une las tropas propias quietas en un mismo país en una sola ficha.
export function mergeIdle(world){const seen=new Map(),drop=new Set();for(const a of world.armies){if(a.order)continue;const key=a.country+'|'+a.cell,first=seen.get(key);if(first){first.strength+=a.strength;first.morale=(first.morale+a.morale)/2;drop.add(a);}else seen.set(key,a);}if(drop.size)world.armies=world.armies.filter(a=>!drop.has(a));}

export const fmtK=k=>k>=1000?`${(k/1000).toFixed(k>=1e4?0:2)} M`:k>=1?`${Math.round(k)}k`:`${Math.round(k*1000)}`;
export const money=b=>b>=1000?`${(b/1000).toFixed(2)} bill. $`:b>=1?`${b.toFixed(1)} mil M$`:`${Math.round(b*1000)} M$`;
