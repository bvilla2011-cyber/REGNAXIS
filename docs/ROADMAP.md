# Hoja de ruta · Dummynation + simulador presidencial + decisiones narrativas

Estado al 12 de diciembre de 2026. Una fase solo figura como hecha si tiene pruebas.

| Fase | Estado | Qué hay | Qué falta |
|---|---|---|---|
| 1 · Auditoría | Hecha | `AUDIT.md` (diciembre), `REVIEWS_ANALYSIS.md` ampliado. | — |
| 2 · Simulación geopolítica | Parcial | Economía con 7 partidas, deuda e intereses, desempleo, inflación; relaciones vivas; sanciones; paz; rescates. | **Provincias** (cada país es aún una célula), datos macro reales, organizaciones internacionales más allá de UE y Fondo. |
| 3 · Sistema presidencial | Hecha (v1) | Partidos, fundar partido, D'Hondt, coaliciones, pactos, ministros, 25 leyes con votación, presupuestos anuales, emergencia, moción de censura (en ambos sentidos), elecciones anticipadas, sindicatos y patronal, campaña con promesas y debate. | Partidos que se dividen o fusionan, primarias reales, límites de mandato configurables. |
| 4 · Acontecimientos | Hecha (v1) | 61 plantillas modulares, más de 2.000 variantes, consecuencias diferidas, cadenas, plazos sin bloquear el tiempo, IA que también los vive. | Llegar a cientos de plantillas base; editor de acontecimientos. |
| 5 · IA | Parcial | Personalidad, reclutamiento sostenible, guerras con razones, paz, alianzas, sanciones, presupuestos, leyes, elecciones, golpes y revoluciones. | IA naval, coaliciones ofensivas, negociación territorial. |
| 6 · Integración | Hecha | Todo corre en el mismo `day()`; guerra ↔ popularidad ↔ estabilidad ↔ rebeliones; economía ↔ protestas ↔ elecciones. | Balance con partidas reales. |
| 7 · Interfaz | Parcial | Panel GOBIERNO (5 pestañas), tarjeta de decisiones plegable, elección de partido, economía, HUD con apoyo y parlamento, agrupación de ejércitos. | Gráficas de indicadores, traducción inglesa de lo nuevo, tutorial. |
| 8 · Pruebas | Hecha (v1) | 37 tests; partidas de 12, 15 y 100+ años sin errores; prueba en navegador de escritorio y móvil apaisado; guardar/cargar/continuar. | Pruebas en dispositivos reales. |

## Rediseño visual (diciembre 2026)
- Paneles y botones nuevos con esquinas redondeadas, iconos vectoriales propios (`src/ui/fx.js`), animaciones de hover, pulsación con onda, brillo y entrada escalonada.
- Transiciones entre pantallas, paneles laterales que se deslizan, tarjetas de decisión animadas y notificaciones con barra de tiempo.
- HUD con indicadores animados que parpadean en rojo cuando algo va mal; barra de herramientas con iconos y descripciones al pasar el ratón.
- Tutorial interactivo de 7 pasos en la primera partida (repetible desde el menú ☰) y ficha del país bajo el cursor.
- Menú principal animado: rutas entre capitales, partículas y título con brillo.
