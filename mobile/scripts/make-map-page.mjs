// Puts MapLibre and scripts/map-page.html into one string, src/map-page.generated.js, so the
// app's map needs only the map tiles from the network. Run after changing the page or MapLibre.
import {readFileSync,writeFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8'),lib='../node_modules/maplibre-gl/dist/';
const js=read(lib+'maplibre-gl.js').replace(/\/\/# sourceMappingURL.*$/m,'').replace(/<\/script/gi,'<\\/script');
const page=read('map-page.html').replace('/*MAPLIBRE_CSS*/',()=>read(lib+'maplibre-gl.css')).replace('/*MAPLIBRE_JS*/',()=>js);
writeFileSync(new URL('../src/map-page.generated.js',import.meta.url),'// Made by scripts/make-map-page.mjs. MapLibre GL JS: BSD-3-Clause, maplibre.org.\nexport default '+JSON.stringify(page)+';\n');
