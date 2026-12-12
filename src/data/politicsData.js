// Datos originales del sistema presidencial. Nombres de partidos y personas son
// combinaciones ficticias; no representan formaciones ni políticos reales.

// Clasificación aproximada de régimen inspirada en índices públicos de democracia
// (categorías amplias, no una valoración oficial). Identificadores UN M49.
export const AUTOCRACIES=new Set('004 012 024 031 048 096 104 108 112 116 120 140 148 156 178 180 192 226 231 232 262 266 324 364 368 398 408 414 418 434 466 512 558 562 634 643 646 682 704 728 729 748 760 762 784 795 818 854 860 862 887'.split(' '));
export const HYBRID=new Set('050 051 068 222 268 320 332 340 400 404 417 422 504 508 566 586 716 764 788 792 800 804 834 070 688 807 499'.split(' '));

export const FAMILIES=Object.freeze({
  left:{econ:-.85,label:'Izquierda',color:'#e0566b',words:['Obrero','Socialista','de Izquierda','Popular Unitario']},
  centerLeft:{econ:-.42,label:'Centroizquierda',color:'#f08aa8',words:['Progresista','Socialdemócrata','Laborista','del Trabajo']},
  green:{econ:-.3,label:'Ecologista',color:'#62c98a',words:['Verde','Ecologista','por el Clima','Ecosocial']},
  center:{econ:0,label:'Centro',color:'#f0c060',words:['Liberal','Reformista','Cívico','de Centro']},
  centerRight:{econ:.45,label:'Centroderecha',color:'#5f9cf0',words:['Conservador','Demócrata Cristiano','Republicano','del Orden']},
  right:{econ:.85,label:'Derecha',color:'#7f7ad8',words:['Patriótico','Soberanista','Nacional','de la Patria']},
  regional:{econ:.1,label:'Regionalista',color:'#c38be0',words:['Regionalista','Territorial','Federal','de las Regiones']}
});
export const PARTY_PREFIX=Object.freeze(['Partido','Unión','Alianza','Movimiento','Frente','Bloque','Convergencia','Pacto','Renovación','Acción']);
export const FIRST_NAMES=Object.freeze(['Elena','Marco','Amara','Tomás','Lucía','Idris','Sofía','Andrei','Nadia','Kenji','Mateo','Leila','Hugo','Ingrid','Rafael','Zainab','Pablo','Yara','Iván','Clara','Omar','Aiko','Diego','Mira','Samuel','Noor','Teresa','Lars','Inés','Kofi','Valeria','Emil','Irene','Tariq','Julia','Bruno','Sana','Aurelio','Maya','Ravi']);
export const LAST_NAMES=Object.freeze(['Varela','Okafor','Lindqvist','Moreau','Castell','Haddad','Novak','Tanaka','Ferreira','Kowalski','Arroyo','Mensah','Ibarra','Petrov','Solís','Brandt','Navarro','Rahman','Duarte','Kaya','Esteban','Quiroga','Halvorsen','Amaral','Okoye','Marín','Bernat','Sato','Delacroix','Vidal','Montes','Aguirre','Nyberg','Farah','Lozano','Real','Prado','Barros','Cortés','Ilunga']);

export const PORTFOLIOS=Object.freeze({
  economy:{label:'Economía',effect:'Crecimiento e inflación'},
  interior:{label:'Interior',effect:'Seguridad y protestas'},
  defense:{label:'Defensa',effect:'Moral y material del ejército'},
  foreign:{label:'Exteriores',effect:'Relaciones y coste diplomático'},
  health:{label:'Sanidad',effect:'Calidad de vida'},
  education:{label:'Educación',effect:'Investigación y calidad de vida'}
});

export const BUDGET_KEYS=Object.freeze(['social','health','education','infrastructure','military','research']);
export const DEFAULT_BUDGET=Object.freeze({tax:.30,social:.08,health:.05,education:.04,infrastructure:.02,military:.04,research:.02});

// Efectos permanentes mientras la ley está vigente. growth/unemp/infl en fracción anual,
// upkeep en fracción del PIB anual (negativo = ingreso), resto en puntos 0-100.
export const LAWS=Object.freeze({
  laborReform:{name:'Reforma laboral flexible',cat:'Economía',econ:.6,effects:{unemp:-.012,unions:-15,business:12,ineq:2,growth:.003},desc:'Abarata el despido y facilita la contratación.'},
  minWage:{name:'Subida del salario mínimo',cat:'Social',econ:-.6,effects:{unions:12,business:-8,ineq:-3,unemp:.004,qol:3},desc:'Mejora rentas bajas; encarece el empleo.'},
  universalHealth:{name:'Sanidad pública reforzada',cat:'Social',econ:-.5,effects:{qol:6,unions:4,upkeep:.015},desc:'Más hospitales y personal sanitario.'},
  pensionReform:{name:'Reforma de las pensiones',cat:'Economía',econ:.5,effects:{unions:-10,growth:.002,upkeep:-.01},pop:-4,desc:'Retrasa la jubilación y reduce el gasto.'},
  antiCorruption:{name:'Agencia anticorrupción',cat:'Instituciones',econ:0,effects:{corr:-15,trust:6,upkeep:.002},desc:'Fiscalía independiente contra la corrupción.'},
  judicialIndependence:{name:'Independencia judicial',cat:'Instituciones',econ:-.1,effects:{corr:-8,trust:5},desc:'Blinda a jueces frente al gobierno.'},
  pressControl:{name:'Control de medios',cat:'Instituciones',econ:.8,effects:{trust:-10,protest:-10,corr:8,standing:-5},desc:'Censura informativa: menos protestas, menos confianza.'},
  conscription:{name:'Servicio militar obligatorio',cat:'Defensa',econ:.5,effects:{sec:4,unions:-3,upkeep:.004,morale:8},pop:-5,desc:'Más reservas y moral; impopular entre jóvenes.'},
  carbonTax:{name:'Impuesto al carbono',cat:'Economía',econ:-.4,effects:{growth:-.002,qol:3,business:-6,standing:5,upkeep:-.004},desc:'Grava las emisiones y recauda.'},
  privatization:{name:'Privatización de empresas públicas',cat:'Economía',econ:.8,effects:{business:10,unions:-12,ineq:3,growth:.003},once:{treasury:.04},desc:'Ingreso inmediato; pérdida de control público.'},
  nationalization:{name:'Nacionalización estratégica',cat:'Economía',econ:-.8,effects:{business:-15,unions:10,growth:-.004,ineq:-2},once:{treasury:-.03},desc:'El Estado toma energía y banca.'},
  securityPlan:{name:'Plan de seguridad ciudadana',cat:'Interior',econ:.4,effects:{sec:8,trust:-1,upkeep:.004},desc:'Más policía y juzgados rápidos.'},
  wealthTax:{name:'Impuesto a grandes fortunas',cat:'Economía',econ:-.7,effects:{ineq:-4,business:-8,upkeep:-.006},desc:'Recauda de los patrimonios más altos.'},
  corporateTaxCut:{name:'Rebaja del impuesto de sociedades',cat:'Economía',econ:.7,effects:{business:12,growth:.004,ineq:3,upkeep:.006},desc:'Atrae inversión; reduce ingresos.'},
  housingPlan:{name:'Plan nacional de vivienda',cat:'Social',econ:-.4,effects:{qol:4,ineq:-2,growth:.001,upkeep:.008},desc:'Vivienda pública asequible.'},
  openMigration:{name:'Apertura migratoria',cat:'Interior',econ:-.3,effects:{growth:.003,unemp:.003,sec:-2,protest:3},desc:'Más mano de obra; tensión social.'},
  borderControl:{name:'Control fronterizo estricto',cat:'Interior',econ:.6,effects:{sec:3,growth:-.002,standing:-3},desc:'Cierra rutas migratorias.'},
  freeTrade:{name:'Apertura al libre comercio',cat:'Economía',econ:.5,effects:{growth:.004,unions:-5,business:6},desc:'Reduce aranceles; impulsa exportaciones.'},
  protectionism:{name:'Aranceles proteccionistas',cat:'Economía',econ:-.2,effects:{growth:-.003,unions:5,infl:.004,standing:-4},desc:'Protege la industria local; encarece precios.'},
  educationPlan:{name:'Plan educativo nacional',cat:'Social',econ:-.3,effects:{qol:3,research:.25,upkeep:.008},desc:'Más becas y universidades.'},
  digitalSurveillance:{name:'Vigilancia digital masiva',cat:'Interior',econ:.6,effects:{sec:6,trust:-8,corr:3},desc:'Monitoriza comunicaciones.'},
  decentralization:{name:'Descentralización territorial',cat:'Instituciones',econ:0,effects:{stab:3,corr:2,separatism:-.25},desc:'Autonomía para las regiones y territorios.'},
  greenTransition:{name:'Transición energética',cat:'Economía',econ:-.3,effects:{growth:.001,standing:4,business:2,upkeep:.006},desc:'Renovables y eficiencia.'},
  bankRegulation:{name:'Regulación financiera',cat:'Economía',econ:-.3,effects:{growth:-.001,crisis:-.5},desc:'Reduce el riesgo de crisis bancarias.'},
  democraticTransition:{name:'Transición democrática',cat:'Instituciones',econ:0,regime:'autocracy',effects:{trust:15,standing:10},desc:'Elecciones libres en un año. Riesgo de inestabilidad.'}
});
