import {clamp,recalculate} from './world.js?u7';
import {DEFAULT_BUDGET,BUDGET_KEYS} from '../data/politicsData.js?u7';
import {foesOf} from './diplomacy.js?u7';
import {upkeepPerK,qualityTarget} from './military.js?u7';

// Modelo macro diario: presupuesto por partidas, deuda con intereses, crecimiento,
// desempleo (Okun) e inflación. Las leyes, ministros y acontecimientos entran por gov.fx.
export function spendingShare(c){return BUDGET_KEYS.reduce((s,k)=>s+(c.budget[k]??0),0)+(c.gov?.fx?.upkeep??0);}
export function debtRate(c){const debt=Math.max(0,-(c.treasury??0))/Math.max(c.gdp,1);return .02+Math.max(0,debt-.6)*.05+Math.max(0,c.inflation??0)*.5;}
export function growthRate(world,id,c,deficitRatio){
  const fx=c.gov?.fx??{},ind=c.gov?.ind,b=c.budget,debt=Math.max(0,-(c.treasury??0))/Math.max(c.gdp,1);
  const atWar=foesOf(world,id).length>0;
  return clamp(world.rules.growthBase+(fx.growth??0)+(b.infrastructure-.02)*.45+(b.education-.04)*.25+(b.research-.02)*.3-(b.tax-.3)*.12
    -Math.max(0,(c.inflation??0)-.03)*.45-deficitRatio*.25-Math.max(0,debt-.9)*.03-(ind?ind.protest*.00025:0)+(ind?(ind.business-55)*.0003:0)-(atWar?.008:0),-.15,.12);
}
export function economyDay(world){recalculate(world);const pointsBy=new Map(),armiesBy=new Map();for(const p of world.points){const o=p.controller??world.cells[p.cell].controller;if(!pointsBy.has(o))pointsBy.set(o,[]);pointsBy.get(o).push(p);}for(const a of world.armies){if(!armiesBy.has(a.country))armiesBy.set(a.country,[]);armiesBy.get(a.country).push(a);}for(const [id,c] of Object.entries(world.countries)){
  if(!c.budget)c.budget={...DEFAULT_BUDGET};for(const k of Object.keys(DEFAULT_BUDGET))c.budget[k]??=DEFAULT_BUDGET[k];
  const b=c.budget,fx=c.gov?.fx??{},gdp=Math.max(c.gdp,0);
  const income=b.tax*gdp/365,interest=debtRate(c)*Math.max(0,-(c.treasury??0))/365,out=spendingShare(c)*gdp/365+interest,deficit=Math.max(0,out-income),deficitRatio=deficit*365/Math.max(gdp,1);
  const growth=growthRate(world,id,c,deficitRatio);c.growth=growth;c.debtInterest=interest*365;
  c.treasury=(c.treasury??0)+income-out;
  const inflTarget=.02+(fx.infl??0)+deficitRatio*.35+Math.max(0,growth-.04)*.5;c.inflation=clamp((c.inflation??.02)+(inflTarget-(c.inflation??.02))/180,-.05,1);
  const natural=clamp(.065+(fx.unemp??0),.015,.3);c.unemployment=clamp((c.unemployment??natural)+((natural-1.8*(growth-.02))-(c.unemployment??natural))/120,.01,.45);
  for(const point of pointsBy.get(id)??[]){point.gdp=Math.max(0,point.gdp*(1+growth/365));point.population=Math.max(0,point.population*(1+(.007+(b.social-.08)*.002)/365));if(c.treasury<-gdp*1.2)point.productivity=clamp((point.productivity??1)-.0001,.2,2);}
  const militaryDaily=b.military*gdp/365;let budgetLeft=militaryDaily;
  const mine=armiesBy.get(id)??[],total=mine.reduce((s,a)=>s+a.strength,0),upkeep=total*upkeepPerK(c)/365,over=Math.max(0,upkeep-budgetLeft);let paid=true;if(over){if(c.treasury>-gdp*1.5)c.treasury-=over;else paid=false;}c.militaryUpkeep=upkeep*365;
  const target=qualityTarget(world,id,total);c.quality=clamp((c.quality??target)+(target-(c.quality??target))/240,.3,2.5);
  for(const army of mine){army.equipment=c.quality;if(!paid){army.morale=clamp((army.morale??75)-.15,0,100);army.strength*=.9995;}else{army.morale=clamp((army.morale??75)+((fx.morale??0)*.002)+(78-(army.morale??75))*.01,0,100);}}
 }recalculate(world);}
