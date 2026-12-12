# Fuentes, créditos y licencias

- Diseño, código, interfaz, SVG y sonidos de REGNAXIS: creación original de UniFormer Studio.
- Logotipo de UniFormer Studio de la pantalla de apertura: archivo aportado por el propietario del proyecto; `assets/uniformer-logo.png`.
- Emblema de REGNAXIS y favicon (`assets/regnaxis-emblem.svg`): vector original creado para este juego.
- [Oxanium](https://github.com/sevmeyer/oxanium), © 2019 The Oxanium Project Authors, SIL Open Font License 1.1: titulares y marca. Licencia íntegra en `assets/fonts/OXANIUM-LICENSE.txt`.
- [Space Grotesk](https://github.com/floriankarsten/space-grotesk), © 2020 The Space Grotesk Project Authors, SIL Open Font License 1.1: interfaz y datos. Licencia íntegra en `assets/fonts/SPACE-GROTESK-LICENSE.txt`.
- [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/): límites Admin 0 a escala 1:50m de dominio público, distribuidos en TopoJSON por `world-atlas` 2.0.2. `scripts/build-world.mjs` transforma los polígonos, nombres e identificadores al atlas local `src/data/world-countries.json`. El paquete `world-atlas` acredita a Michael Bostock (2013–2019); su aviso de licencia se incluye en `assets/data/WORLD-ATLAS-LICENSE.txt`. Las fronteras representan la convención cartográfica de esa fuente y pueden ser objeto de disputa.
- [Banco Mundial](https://data.worldbank.org/): indicadores económicos y demográficos; atribución al Banco Mundial y a cada fuente primaria indicada por el conjunto descargado. Registrar códigos de indicadores y año de observación por país.
- [ONU, World Population Prospects](https://population.un.org/wpp/): proyecciones demográficas sujetas a sus condiciones de reutilización y atribución, a verificar antes de incorporarlas.
- [FMI, WEO](https://www.imf.org/en/Publications/WEO/weo-database): estimaciones y proyecciones; verificar condiciones de reutilización de los datos concretos antes de empaquetarlos.
- [Guía oficial de Dummynation](https://dummynation.ahfgames.com/guide/) y fichas App Store: solo investigación de mecánicas y opiniones. No se reutiliza contenido expresivo.

Los escenarios históricos requieren fuentes verificables propias por fecha. Ningún dato de 2026 se etiquetará como observado si solo existe una proyección.

El PIB y la población jugables actuales se generan de forma sintética para probar el motor y se marcan como provisionales dentro del juego. No son indicadores oficiales ni estimaciones de 2026.

## Ampliación de noviembre de 2026

Los bloques, reglas de equilibrio, tratados, iconos de flota en Canvas, textos, simulación y sucesiones de esta versión son implementaciones originales. La lista UE es un dato de escenario basado en identificadores UN M49 y puede editarse; no se usa para inferir la postura real de gobiernos. El PIB, la población y los líderes que se muestran son sintéticos, no estadísticas Banco Mundial, FMI u ONU ni nombres de mandatarios reales. No se han incorporado recursos de terceros nuevos a los ya atribuidos arriba.

## Datos de países
- Población y PIB (USD corrientes, último año disponible hasta 2025): Banco Mundial, vía los conjuntos abiertos `datasets/population` y `datasets/gdp` (Open Data Commons PDDL).
- Personal de las fuerzas armadas (indicador MS.MIL.TOTL.P1, 2020): Banco Mundial a partir de IISS *The Military Balance*.
- Gasto militar en % del PIB (indicador MS.MIL.XPND.GD.ZS, 2023): Banco Mundial a partir de SIPRI.
- Taiwán: PIB de DGBAS y efectivos de IISS. Los huecos se rellenan con estimaciones marcadas en `src/data/realData.js`.
