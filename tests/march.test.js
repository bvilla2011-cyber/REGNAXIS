import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorld} from '../src/data/worldScenario.js';
import {march,findPath,stance,marchDay} from '../src/sim/army.js';
import {war,peekRelation} from '../src/sim/diplomacy.js';
import {advance} from '../src/sim/engine.js';

const unit=(w,country,cell,strength=400)=>{const a={id:`t-${w.seed++}`,country,type:'infantry',cell,strength,morale:80,equipment:1,order:null};w.armies.push(a);return a;};

test('findPath recorre fronteras terrestres', () => {
  const w=newWorld('724',{seed:3});const path=findPath(w,'724','276');
  assert.ok(path&&path.length>=2);assert.equal(path.at(-1),'276');
  for(let i=0,prev='724';i<path.length;prev=path[i++])assert.ok(w.cells[prev].neighbors.includes(path[i])||w.cells[prev].seaRoutes.includes(path[i]));
});

test('marchar por territorio propio no causa bajas', () => {
  const w=newWorld('724',{seed:3});w.armies=[];const a=unit(w,'724','724');march(w,[a.id],'724');
  assert.equal(a.order,null);
  w.cells['620'].controller='724';march(w,[a.id],'620');for(let i=0;i<4;i++)marchDay(w);
  assert.equal(a.cell,'620');assert.equal(a.strength,400);
});

test('entrar sin permiso en un país neutral causa bajas y acaba en guerra', () => {
  const w=newWorld('724',{seed:3});w.armies=[];const a=unit(w,'724','724',300);
  const cell=w.cells['724'],target=[...cell.neighbors,...cell.seaRoutes].find(id=>stance(w,'724',w.cells[id].controller)==='neutral');
  assert.ok(target,'hay un vecino neutral');march(w,[a.id],target);
  for(let i=0;i<6;i++)marchDay(w);
  assert.equal(a.cell,target);
  for(let i=0;i<12&&w.armies.includes(a);i++)marchDay(w);
  assert.ok(!w.armies.includes(a)||a.strength<300,'el intruso pierde fuerza');
  assert.ok(w.events.some(e=>e.type==='intrusion'&&e.a==='724'&&e.b===w.cells[target].controller));
  assert.ok(peekRelation(w,'724',w.cells[target].controller).atWar||!w.armies.includes(a),'el país invadido responde');
});

test('con la guerra declarada las tropas conquistan el destino', () => {
  const w=newWorld('724',{seed:3});w.armies=[];war(w,'724','620');const a=unit(w,'724','724',2500);
  march(w,[a.id],'620');
  for(let i=0;i<220&&w.cells['620'].controller!=='724';i++)advance(w,1);
  assert.equal(w.cells['620'].controller,'724');
});

test('las fuerzas iniciales usan datos reales: España supera a Libia', async () => {
  const {troops,qualityTarget}=await import('../src/sim/military.js');
  const w=newWorld('724',{seed:3});
  assert.ok(troops(w,'724')>troops(w,'434'),'España tiene más soldados que Libia');
  assert.ok(Math.abs(troops(w,'724')-199)<1,'España ≈ 199.000 efectivos (IISS)');
  assert.ok(troops(w,'840')>troops(w,'724')*5,'EE. UU. muy por encima de España');
  assert.ok(w.countries['840'].gdp>w.countries['724'].gdp*10,'PIB real de EE. UU.');
  assert.ok(qualityTarget(w,'840')>qualityTarget(w,'356'),'EE. UU. mejor equipado por soldado que India');
});

test('reclutar cuesta dinero, tarda y se suma a la ficha del país', async () => {
  const {recruitTroops,recruitCostPerK,troops}=await import('../src/sim/military.js');
  const w=newWorld('724',{seed:3}),c=w.countries['724'],before=troops(w,'724'),cost=10*recruitCostPerK(w,'724'),money=c.treasury;
  recruitTroops(w,'724',10,'724');assert.ok(Math.abs(c.treasury-(money-cost))<1e-6);
  assert.equal(troops(w,'724'),before);advance(w,21);
  assert.ok(troops(w,'724')>before+9,'los reclutas se incorporan');
  assert.equal(w.armies.filter(a=>a.country==='724'&&a.cell==='724'&&!a.order).length,1,'una sola ficha');
});
