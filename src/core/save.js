// Guardado local por ranuras. Redondea decimales y comprime con gzip cuando el
// navegador lo permite, para que varias partidas largas quepan en localStorage.
import {saveSnapshot} from './timeline.js?u4';
import {validate} from '../sim/world.js?u2';
import {ensureGovernments} from '../sim/government.js?u5';

export const SLOTS=Object.freeze({auto:'Autoguardado',manual:'Partida guardada',quick:'Guardado rápido'});
const KEY=slot=>`regnaxis-slot-${slot}`;
const round=(key,value)=>typeof value==='number'&&!Number.isInteger(value)?Math.round(value*1e5)/1e5:value;
export function serialize(world){return JSON.stringify(saveSnapshot(world),round);}
async function gzip(text){if(typeof CompressionStream==='undefined')return null;const stream=new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));const bytes=new Uint8Array(await new Response(stream).arrayBuffer());let bin='';for(let i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(bin);}
async function gunzip(b64){const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));return await new Response(stream).text();}
export async function saveToSlot(world,slot='manual',meta={}){
  const text=serialize(world),packed=await gzip(text).catch(()=>null);
  const record={v:2,format:packed?'gzip':'json',data:packed??text,meta:{day:world.day,player:world.player,name:world.countries[world.player]?.name??'Observador',saved:Date.now(),...meta}};
  try{localStorage.setItem(KEY(slot),JSON.stringify(record));}catch(e){throw Error('Sin espacio para guardar en este dispositivo');}
  return record.meta;
}
export function slotInfo(slot){try{const raw=localStorage.getItem(KEY(slot));if(raw)return JSON.parse(raw).meta;if(slot==='manual'&&localStorage.getItem('regnaxis-save'))return {legacy:true,name:'Partida antigua'};}catch{}return null;}
export function migrate(world){validate(world);world.version=Math.max(2,world.version??1);ensureGovernments(world);world.events??=[];return world;}
export async function loadFromSlot(slot='manual'){
  const raw=localStorage.getItem(KEY(slot));let text;
  if(raw){const record=JSON.parse(raw);text=record.format==='gzip'?await gunzip(record.data):record.data;}
  else if(slot==='manual'&&localStorage.getItem('regnaxis-save'))text=localStorage.getItem('regnaxis-save');
  else throw Error('No hay partida en esa ranura');
  const world=JSON.parse(text);if(!world.dataStatus)throw Error('Partida incompatible');return migrate(world);
}
