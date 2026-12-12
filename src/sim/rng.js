// Generador determinista guardado dentro del mundo: las partidas cargadas
// continúan con la misma secuencia y cada semilla produce una historia distinta.
export function rand(world){
  let t=(world.rng=((world.rng??(world.seed*2654435761))+0x6D2B79F5)>>>0);
  t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);
  return ((t^(t>>>14))>>>0)/4294967296;
}
export const pick=(world,list)=>list[Math.floor(rand(world)*list.length)%list.length];
export const chance=(world,p)=>rand(world)<p;
export function hashId(id){let h=2166136261;for(const ch of String(id)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
export const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
