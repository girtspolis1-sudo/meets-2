import test from 'node:test';
import assert from 'node:assert/strict';
import {roundMapLibreSize} from '../lib/leaflet-runtime.js';

test('the GL overlay asks for whole pixels, so it is not resized on every pan step',()=>{
 const point=(x,y)=>({x,y,multiplyBy(k){return point(x*k,y*k);},round(){return point(Math.round(x),Math.round(y));}});
 function MaplibreGL(){}
 MaplibreGL.prototype.getSize=function(){return this._map.getSize().multiplyBy(1+this.options.padding*2);};
 const L={MaplibreGL};
 roundMapLibreSize(L);roundMapLibreSize(L);
 const layer=Object.assign(new MaplibreGL(),{_map:{getSize:()=>point(390,786)},options:{padding:0.1}});
 const size=layer.getSize();
 assert.equal(size.x,468);
 assert.equal(size.y,943);
});
