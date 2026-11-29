import test from 'node:test';
import assert from 'node:assert/strict';
import {
 WHOLE_COUNTRY,parseLocationChoice,serializeLocationChoice,isWholeCountry,isPointChoice,choiceForMunicipality,choiceAround,
 choiceKey,pushRecent,choiceLabel,choiceShortLabel,matchesChoice,eventDistanceKm,formatDistance,locativeOf,resultPhrase,placeGroups,
 searchPlaces,nearbyMunicipalities,municipalityAt,locationFromUrl,plainText
} from '../lib/location-choice.js';

const ogre={lat:56.8162,lon:24.614,label:'Ogre',source:'place'};

test('older stored choices still read: a point without a radius gets 30 km',()=>{
 assert.deepEqual(parseLocationChoice(JSON.stringify(ogre)),{...ogre,radiusKm:30});
 assert.deepEqual(parseLocationChoice({...ogre,radiusKm:10}),{...ogre,radiusKm:10});
 assert.equal(parseLocationChoice({...WHOLE_COUNTRY,radiusKm:undefined}).source,'fallback');
 assert.equal(parseLocationChoice('not json'),null);
 assert.equal(parseLocationChoice({lat:10,lon:10}),null,'outside the Baltics');
 assert.equal(parseLocationChoice(null),null);
});

test('a choice survives being stored',()=>{
 for(const choice of [{...ogre,radiusKm:5},choiceForMunicipality('Ogres novads'),{...WHOLE_COUNTRY}])
  assert.deepEqual(parseLocationChoice(serializeLocationChoice(choice)),choice);
});

test('whole country, point and local government',()=>{
 assert.equal(isWholeCountry(null),true);
 assert.equal(isWholeCountry(WHOLE_COUNTRY),true);
 assert.equal(isWholeCountry({...ogre,radiusKm:0}),true);
 assert.equal(isWholeCountry({...ogre,radiusKm:30}),false);
 assert.equal(isWholeCountry(choiceForMunicipality('Ogres novads')),false);
 assert.equal(isPointChoice(choiceForMunicipality('Ogres novads')),false);
});

test('a local government is centred on its town; unknown names have no centre',()=>{
 const novads=choiceForMunicipality('Ogres novads');
 assert.equal(novads.lat,56.8162);assert.equal(novads.lon,24.614);
 const other=choiceForMunicipality('Ārpus Latvijas (Igaunija)');
 assert.equal(other.lat,null);assert.equal(other.label,'Ārpus Latvijas (Igaunija)');
 const around=choiceAround(novads,10);
 assert.equal(around.label,'Ogre');assert.equal(around.radiusKm,10);assert.equal(isPointChoice(around),true);
 assert.deepEqual(choiceAround(around,0).radiusKm,0);
 assert.equal(choiceAround(novads,0).source,'novads');
});

test('recent places: newest first, three at most, each once, not the browser position',()=>{
 let list=[];
 for(const name of ['Ogres novads','Cēsu novads','Ogres novads','Siguldas novads','Bauskas novads'])list=pushRecent(list,choiceForMunicipality(name));
 assert.deepEqual(list.map(choiceKey),['novads:Bauskas novads','novads:Siguldas novads','novads:Ogres novads']);
 assert.equal(pushRecent(list,{lat:56.9,lon:24.1,label:'Mana atrašanās vieta',source:'browser'}).length,3);
 assert.equal(pushRecent(list,{lat:56.9,lon:24.1,label:'Mana atrašanās vieta',source:'browser'})[0].source,'novads');
});

test('labels for the place button',()=>{
 assert.equal(choiceLabel(null),'Visa Latvija');
 assert.equal(choiceLabel({...ogre,radiusKm:30}),'Ogre · 30 km');
 assert.equal(choiceLabel({...ogre,source:'browser',radiusKm:10}),'Mana vieta · 10 km');
 assert.equal(choiceLabel(choiceForMunicipality('Ogres novads')),'Ogres novads');
 assert.equal(choiceShortLabel({...ogre,source:'browser',radiusKm:30}),'Tuvumā 30 km');
 assert.equal(choiceShortLabel({...ogre,radiusKm:10}),'Ogre 10 km');
 assert.equal(choiceShortLabel(null),'Visa Latvija');
});

test('events within the chosen place',()=>{
 const near={latitude:56.82,longitude:24.6,municipality:'Ogres novads'};
 const far={latitude:54.9,longitude:23.9,municipality:'Kaunas',country_code:'LT'};
 const noPoint={municipality:'Ogres novads'};
 const choice={...ogre,radiusKm:30};
 assert.equal(matchesChoice(near,choice),true);
 assert.equal(matchesChoice(far,choice),false);
 assert.equal(matchesChoice(noPoint,choice),false);
 assert.equal(matchesChoice(noPoint,choiceForMunicipality('Ogres novads')),true);
 assert.equal(matchesChoice(far,null),true);
 assert.ok(eventDistanceKm(near,choice)<2);
 assert.equal(eventDistanceKm(near,choiceForMunicipality('Ogres novads')),null);
});

test('distances read the Latvian way',()=>{
 assert.equal(formatDistance(0.04),'100 m');
 assert.equal(formatDistance(0.84),'800 m');
 assert.equal(formatDistance(1.24),'1,2 km');
 assert.equal(formatDistance(3.02),'3 km');
 assert.equal(formatDistance(14.4),'14 km');
 assert.equal(formatDistance(NaN),'');
});

test('the result line repeats the choice',()=>{
 assert.equal(locativeOf('Ogres novads'),'Ogres novadā');
 assert.equal(locativeOf('Rīgas valstspilsēta'),'Rīgas valstspilsētā');
 assert.equal(resultPhrase(438,{...ogre,source:'browser',radiusKm:30}),'438 pasākumi līdz 30 km no tevis');
 assert.equal(resultPhrase(32,choiceForMunicipality('Ogres novads'),'7days'),'32 pasākumi Ogres novadā 7 dienās');
 assert.equal(resultPhrase(21,{...ogre,radiusKm:15},'today'),'21 pasākums līdz 15 km no: Ogre šodien');
 assert.equal(resultPhrase(1937,null),'1937 pasākumi visā Latvijā');
});

test('every local government once: no "Rīga" next to "Rīgas valstspilsēta"',()=>{
 const events=[{municipality:'Rīgas valstspilsēta'},{municipality:'Rīgas valstspilsēta'},{municipality:'Ogres novads'},
  {municipality:'Ārpus Latvijas (Igaunija)'},{municipality:'Vairākas pašvaldības'}];
 const groups=placeGroups(events);
 assert.equal(groups.cities.length,7);
 assert.equal(groups.novadi.length,36);
 assert.equal(groups.cities.find(r=>r.name==='Rīgas valstspilsēta').count,2);
 assert.ok(![...groups.cities,...groups.novadi].some(r=>r.name==='Rīga'));
 assert.deepEqual(groups.other.map(r=>r.name),['Ārpus Latvijas (Igaunija)','Vairākas pašvaldības']);
 assert.deepEqual(searchPlaces('rīga',events).map(r=>r.name),['Rīgas valstspilsēta']);
});

test('search finds a local government by its name, its town or a parish, without diacritics',()=>{
 const events=[{municipality:'Ādažu novads',settlement:'Carnikavas pagasts'}];
 assert.equal(searchPlaces('ogre',events)[0].name,'Ogres novads');
 assert.equal(searchPlaces('kekava',events)[0].name,'Ķekavas novads');
 assert.equal(searchPlaces('Sigulda',events)[0].name,'Siguldas novads');
 const parish=searchPlaces('carnikava',events);
 assert.equal(parish[0].name,'Ādažu novads');assert.equal(parish[0].via,'Carnikavas pagasts');
 assert.deepEqual(searchPlaces('o',events),[]);
 assert.equal(plainText('Ķekavas Novads'),'kekavas novads');
});

test('neighbours of a local government',()=>{
 const names=nearbyMunicipalities('Ogres novads').map(m=>m.name);
 assert.equal(names.length,4);
 assert.ok(names.includes('Ķekavas novads')||names.includes('Ropažu novads')||names.includes('Aizkraukles novads'));
 assert.ok(!names.includes('Ogres novads'));
 assert.deepEqual(nearbyMunicipalities('Nav tāda'),[]);
});

test('the local government of a point: by the events around it, else the nearest centre',()=>{
 const events=[{municipality:'Ogres novads',latitude:56.817,longitude:24.61},{municipality:'Ogres novads',latitude:56.81,longitude:24.62}];
 assert.equal(municipalityAt(ogre,events).name,'Ogres novads');
 assert.equal(municipalityAt({lat:57.31,lon:25.27},[]).name,'Cēsu novads');
 assert.equal(municipalityAt(null,events),null);
});

test('the address wins over the stored choice',()=>{
 assert.equal(locationFromUrl(new URLSearchParams('municipality=Ogres novads')).municipality,'Ogres novads');
 assert.equal(locationFromUrl(new URLSearchParams('municipality=Ogres novads,Cēsu novads')),null);
 const town=locationFromUrl(new URLSearchParams('radius=10&lat=56.8162&lon=24.614'));
 assert.equal(town.label,'Ogre');assert.equal(town.radiusKm,10);
 assert.equal(locationFromUrl(new URLSearchParams('radius=10')),null);
 assert.equal(locationFromUrl(new URLSearchParams('')),null);
});
