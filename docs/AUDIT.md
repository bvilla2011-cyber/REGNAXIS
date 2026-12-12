# Auditoría de la base de REGNAXIS

Estado inicial: commit `21c6d201`, respaldado por etiqueta git local `backup-before-dummynation-upgrade` y rama remota con el mismo nombre. Ningún archivo existente se elimina, renombra ni mueve.

| Sistema | Estado previo | Reutilización y brecha |
|---|---|---|
| Canvas y escenas | Menú, selección, partida, ajustes y paneles dibujados en Canvas | Conservar; ampliar HUD y escenas. |
| Mapa | Natural Earth 1:50m, 240 entidades, etiquetas y cámara | Conservar geometría; limitar cámara y añadir selección espacial. |
| Mundo | Una célula y punto sintético por país | Conservar formato; faltan puntos localizados y fronteras de ocupación internas. |
| Ejército | Cinco clases, reclutar, dividir, defender, atacar, anexar y deshacer | Añadir entrenamiento, mantenimiento, suministro, marina y órdenes tácticas. |
| Economía | PIB, población, inflación y presupuesto básico | Añadir comercio, migración, políticas y datos contrastados. |
| Diplomacia | Relaciones genéricas, diez tratados, guerra y paz | Inicializar afinidades regionales, defensa colectiva, caducidad, negociación. |
| Investigación | Cuatro proyectos instantáneos | Añadir árbol, costes y especializaciones configurables. |
| IA | Plan semanal basado en PIB de frontera | Inhibir guerras irracionales, explicar decisiones y respetar pactos/bloques. |
| Persistencia | Un guardado en localStorage | Instantáneas y repeticiones; faltan ranuras y sincronización. |
| Modos/editor/red | Dominación y observador básicos | Editor, escenarios, scripts, local y online no implementados. |
| Publicación | GitHub Pages desde archivos fuente; 9 tests | Conservar Pages; añadir PWA y workflows sin borrar configuración. |

Los archivos revisados incluyen todos los módulos en `src`, tests, scripts, assets, README, GDD, créditos, index y paquete. El objetivo completo requiere iteraciones posteriores: la auditoría no convierte propuestas del GDD en funcionalidades existentes.

## Auditoría de diciembre de 2026 (antes de la ampliación presidencial)

Base: commit `e2098e5`. Todos los módulos de `src`, los 25 tests, scripts, PWA y documentación revisados. Tests en verde antes de tocar nada.

| Hallazgo | Evidencia medida | Corrección |
|---|---|---|
| **Mundo inmóvil** | 10 años simulados sin una sola guerra; 240 ejércitos idénticos (uno por país). La IA solo atacaba con `fuerza > 1,35 × defensa` y ambos lados tenían 100. | Nueva IA estratégica con personalidad, reclutamiento según PIB, amenaza y presupuesto, reivindicaciones, oportunismo, paz, alianzas y sanciones. |
| La IA nunca firmaba la paz | `peace()` solo era accesible para el jugador: las guerras de IA eran eternas. | Cansancio de guerra, propuestas de paz entre IA y al jugador (acontecimiento). |
| Todas las partidas eran idénticas | Semilla fija `1` en `newWorld`. | Semilla aleatoria por partida y generador determinista guardado (`world.rng`). |
| Relaciones planas | Todas las fronteras bajaban a 28 y se quedaban ahí. | Afinidad por régimen, ideología, comercio, alianzas, ocupación y rivalidad histórica. |
| Elecciones decorativas | Cada 1.460 días solo se renombraba al líder. | Sistema electoral completo con partidos, D'Hondt, coaliciones y oposición. |
| Crecimiento ilimitado de memoria | `world.events` nunca se recortaba y el perfil filtraba todo el historial cada día. | Recorte a 400 eventos y contadores incrementales. |
| Coste por día cuadrático | Órdenes de ejército O(n²), economía filtraba todos los puntos por país, victoria filtraba ejércitos por país. | Agrupación por país y caché de índices de guerra; ~8 ms por día con todos los sistemas activos. |
| Arcas de la IA en quiebra | Con los sistemas nuevos el tesoro mediano caía a negativo en 7 años. | Mantenimiento cubierto por la partida de defensa, ejército sostenible según presupuesto e IA fiscal. |
| `peace()` fallaba con tesoro negativo | Comparaba reparaciones 0 con un tesoro < 0. | Solo se valida con reparaciones > 0. |
| Guardado único sin continuidad | Una ranura, sin autoguardado. | Ranuras con gzip, autoguardado cada 30 días y al cerrar, botón CONTINUAR y migración de partidas antiguas. |

Limitaciones que siguen abiertas tras esta iteración: cada país sigue siendo una única célula (no hay provincias internas), la economía sigue siendo sintética y la traducción inglesa no cubre los textos nuevos.
