// Capa visual de REGNAXIS: iconos vectoriales propios, curvas de animación y
// utilidades de dibujo. Todo se dibuja con Canvas 2D; no usa recursos externos.

export const ease={
  out:t=>1-Math.pow(1-Math.max(0,Math.min(1,t)),3),
  inOut:t=>{t=Math.max(0,Math.min(1,t));return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;},
  back:t=>{t=Math.max(0,Math.min(1,t));const c=1.70158;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2);}
};

export function rr(ctx,x,y,w,h,r=8){r=Math.max(0,Math.min(r,w/2,h/2));ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}

// Mezcla un color hex (#rrggbb) con transparencia (0..1).
export function alpha(hex,a){const v=Math.round(Math.max(0,Math.min(1,a))*255).toString(16).padStart(2,'0');return hex.slice(0,7)+v;}

// Asociación de etiquetas de botón con iconos. Se compara la primera palabra.
const LABEL_ICONS=[
  [/^(GOBIERNO)/,'gov'],[/^(MILITAR|EJÉRCITO|MILITARY)/,'shield'],[/^(ECONOM)/,'coin'],[/^(DIPLOMA)/,'globe'],
  [/^(INVESTIGA|RESEARCH)/,'flask'],[/^(RANKING)/,'bars'],[/^(GUARDAR|SAVE)/,'save'],[/^(CARGAR|LOAD)/,'folder'],
  [/^(AJUSTES|SETTINGS)/,'gear'],[/^(DOMINACI|DOMINATION)/,'crown'],[/^(OBSERVAR|OBSERVER)/,'eye'],[/^(CRÉDITOS|CREDITS)/,'info'],
  [/^(EDITOR)/,'pen'],[/^(REPETICION|REPLAYS)/,'replay'],[/^(CONTINUAR)/,'play'],[/^(VOLVER|BACK)/,'back'],[/^(JUGAR|PLAY|EMPEZAR)/,'play'],
  [/^(MENÚ PRINCIPAL)/,'home'],[/^(RECLUTAR)/,'plus'],[/^(CONSTRUIR)/,'anchor'],[/^(ATACAR)/,'swords'],[/^(GRÁFICAS)/,'chart'],
  [/^(PERFIL)/,'user'],[/^(ELEGIR PAÍS)/,'flag'],[/^(PASAR TURNO)/,'replay'],[/^(◀|ANTERIOR)/,'left'],[/^(SIGUIENTE)/,'right'],[/^(DECIDIR|RESOLVER)/,'check']
];
const GLYPHS={'✕':'close','▶':'play','II':'pause','☰':'menu','⌖':'target','+':'plus','−':'minus','—':'minus','⟳':'refresh','✓':'check'};
export function iconFor(label){const s=String(label).trim();if(GLYPHS[s])return GLYPHS[s];for(const [re,name] of LABEL_ICONS)if(re.test(s))return name;return null;}

// Iconos dibujados en una caja de 24×24 centrada en (x,y).
export function icon(ctx,name,x,y,size=20,color='#fff',lw=2){
  const s=size/24;ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.translate(-12,-12);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=lw/s*.9;ctx.lineCap='round';ctx.lineJoin='round';
  const P=d=>ctx.stroke(new Path2D(d)),F=d=>ctx.fill(new Path2D(d));
  switch(name){
    case 'gov':P('M3 9 12 4l9 5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18');break;
    case 'shield':P('M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z');P('M12 8v8M8.5 11.5h7');break;
    case 'coin':ctx.beginPath();ctx.arc(12,12,8.5,0,7);ctx.stroke();P('M14.8 9.2c-.6-.9-1.6-1.3-2.8-1.3-1.6 0-2.8.8-2.8 2s1.1 1.7 2.8 2.1 2.8 1 2.8 2.2-1.2 2-2.8 2c-1.3 0-2.4-.5-3-1.4M12 6.2v1.7M12 16.2v1.6');break;
    case 'globe':ctx.beginPath();ctx.arc(12,12,8.5,0,7);ctx.stroke();P('M3.5 12h17M12 3.5c2.6 2.4 3.8 5.3 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.3-3.8-8.5S9.4 5.9 12 3.5');break;
    case 'flask':P('M9.5 3h5M10.5 3v6L5 18.5A1.8 1.8 0 0 0 6.6 21h10.8a1.8 1.8 0 0 0 1.6-2.5L13.5 9V3');P('M7.6 15h8.8');break;
    case 'bars':P('M5 20V12M10 20V6M15 20v-9M20 20V4M3 20.5h18');break;
    case 'save':P('M5 3h11l3 3v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z');P('M8 3v5h7V3M8 21v-6h8v6');break;
    case 'folder':P('M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z');P('M3 11h18');break;
    case 'gear':ctx.beginPath();ctx.arc(12,12,3.2,0,7);ctx.stroke();for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(12+Math.cos(a)*6,12+Math.sin(a)*6);ctx.lineTo(12+Math.cos(a)*9,12+Math.sin(a)*9);ctx.stroke();}ctx.beginPath();ctx.arc(12,12,6.4,0,7);ctx.stroke();break;
    case 'crown':P('M3.5 8l4.2 4L12 5l4.3 7 4.2-4-1.8 10H5.3z');P('M5.5 21h13');break;
    case 'eye':P('M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z');ctx.beginPath();ctx.arc(12,12,3,0,7);ctx.stroke();break;
    case 'info':ctx.beginPath();ctx.arc(12,12,8.5,0,7);ctx.stroke();P('M12 11v5.5');F('M12 6.6a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4');break;
    case 'pen':P('M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5zM13.5 7l3 3');break;
    case 'replay':P('M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5');P('M12 8v4.5l3 1.8');break;
    case 'play':F('M8 5.5v13a.8.8 0 0 0 1.2.7l10-6.5a.8.8 0 0 0 0-1.4l-10-6.5A.8.8 0 0 0 8 5.5');break;
    case 'pause':F('M7 5h3.4v14H7zM13.6 5H17v14h-3.4z');break;
    case 'back':P('M19 12H5M11 6l-6 6 6 6');break;
    case 'left':P('M15 5l-7 7 7 7');break;
    case 'right':P('M9 5l7 7-7 7');break;
    case 'arrow':P('M5 12h13M13 6l6 6-6 6');break;
    case 'home':P('M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5h4v5');break;
    case 'plus':P('M12 5v14M5 12h14');break;
    case 'minus':P('M5 12h14');break;
    case 'close':P('M6 6l12 12M18 6 6 18');break;
    case 'menu':P('M4 7h16M4 12h16M4 17h16');break;
    case 'target':ctx.beginPath();ctx.arc(12,12,7,0,7);ctx.stroke();P('M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4');F('M12 10.4a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2');break;
    case 'refresh':P('M20 12a8 8 0 1 1-2.4-5.7M20 4v4.5h-4.5');break;
    case 'check':P('M5 12.5l4.5 4.5L19 7.5');break;
    case 'anchor':ctx.beginPath();ctx.arc(12,5.5,2,0,7);ctx.stroke();P('M12 7.5V21M4.5 13c0 4.5 3.4 8 7.5 8s7.5-3.5 7.5-8M8 11h8');break;
    case 'swords':P('M4 4l9 9M4 4h4M4 4v4M20 4l-9 9M20 4h-4M20 4v4M7 15l-3 3 2 2 3-3M17 15l3 3-2 2-3-3');break;
    case 'chart':P('M3 20h18M4 16l5-5 4 3 7-8');break;
    case 'user':ctx.beginPath();ctx.arc(12,8,4,0,7);ctx.stroke();P('M4 21c.8-4 4-6.5 8-6.5s7.2 2.5 8 6.5');break;
    case 'flag':P('M5 21V4M5 4h11l-2 4 2 4H5');break;
    case 'heart':P('M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z');break;
    case 'calendar':P('M4 6.5a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5zM4 10h16M8 3v4M16 3v4');break;
    case 'bell':P('M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0');break;
    case 'party':P('M4 20h16M6 20V9h12v11M9 9V5h6v4');break;
    case 'speed':P('M4 6l7 6-7 6zM12 6l7 6-7 6z');break;
    case 'alert':P('M12 4 2.8 19.5h18.4z');P('M12 10v4.5');F('M12 16.3a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2');break;
    default:ctx.beginPath();ctx.arc(12,12,3,0,7);ctx.fill();
  }
  ctx.restore();
}

// Forma con esquinas cortadas (arriba-izquierda y abajo-derecha), estilo HUD de juego.
export function cham(ctx,x,y,w,h,c=10){c=Math.max(0,Math.min(c,w/3,h/3));ctx.beginPath();ctx.moveTo(x+c,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w,y+h-c);ctx.lineTo(x+w-c,y+h);ctx.lineTo(x,y+h);ctx.lineTo(x,y+c);ctx.closePath();}
