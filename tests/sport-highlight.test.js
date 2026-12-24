import test from 'node:test';
import assert from 'node:assert/strict';
import {countryTeam,gameStage,isLatviaGame,nationalGame,sportHighlight,sportTitle} from '../lib/sport-highlight.js';

const game=(home,away,o={})=>({event_type:'sports_match',title:home+' – '+away,home_team:home,away_team:away,...o});

test('national teams by any name the sources use, with the age group or side',()=>{
 assert.deepEqual(countryTeam('LATVIA'),{code:'LV',name:'Latvija',extra:''});
 assert.deepEqual(countryTeam('THE NETHERLANDS'),{code:'NL',name:'Nīderlande',extra:''});
 assert.deepEqual(countryTeam('Latvija U20'),{code:'LV',name:'Latvija',extra:'U20'});
 assert.deepEqual(countryTeam('Latvijas U-18 izlase'),{code:'LV',name:'Latvija',extra:'U18'});
 assert.deepEqual(countryTeam('Eesti naised'),{code:'EE',name:'Igaunija',extra:'sievietes'});
 assert.deepEqual(countryTeam('LATVIA W'),{code:'LV',name:'Latvija',extra:'sievietes'});
 assert.equal(countryTeam('Latvijas izlase').code,'LV');
 assert.equal(countryTeam('BK Ventspils'),null);
 assert.equal(countryTeam('Rīgas Zeļļi'),null);
 assert.equal(countryTeam(''),null);
});

test('a game of Latvia, a game of two other countries, and what is not one',()=>{
 // Real titles of the 2027 volleyball games (pending review on 24.12.2026).
 const fr=game('LATVIA','FRANCE');
 assert.equal(isLatviaGame(fr),true);
 assert.equal(sportTitle(fr),'Latvija – Francija');
 assert.equal(sportTitle(game('SWITZERLAND','LATVIA')),'Šveice – Latvija');
 assert.equal(sportTitle(game('THE NETHERLANDS','LATVIA')),'Nīderlande – Latvija');
 assert.equal(sportTitle(game('Somija','Latvija')),'Somija – Latvija');
 // Two other countries: national, not Latvia.
 const other=nationalGame(game('Lietuva','Somija'));
 assert.equal(other.latvia,false);
 assert.equal(other.title,'Lietuva – Somija');
 // From the title alone, when the source gives no teams.
 assert.equal(isLatviaGame({event_type:'sports_match',title:'Latvija U20 vs Zviedrija U20'}),true);
 assert.equal(sportTitle({event_type:'sports_match',title:'Latvija U20 vs Zviedrija U20'}),'Latvija U20 – Zviedrija U20');
 // A longer title stays as the source wrote it.
 assert.equal(sportTitle({event_type:'sports_match',title:'Pārbaudes spēle: Latvija – Igaunija',home_team:'Latvija',away_team:'Igaunija'}),'Pārbaudes spēle: Latvija – Igaunija');
 // Not games: concerts with Latvija in the name, clubs, one country only.
 assert.equal(nationalGame({event_type:'concert',title:'Svētku koncerts “Mana Latvija – manas mājas”'}),null);
 assert.equal(nationalGame({title:'Jubilejas Vēsturisko ērģeļu svētku "Latvija – ērģeļu zeme" noslēgums'}),null);
 assert.equal(nationalGame(game('BK Ventspils','Latvija')),null);
 assert.equal(nationalGame(game('Rīgas Zeļļi','Tartu Ülikool')),null);
 assert.equal(nationalGame(game('Latvija','Latvija')),null);
});

test('a final or a semi-final only when the source says so clearly',()=>{
 assert.equal(gameStage(game('FK Auda','Riga FC',{competition_stage:'Fināls'})),'final');
 assert.equal(gameStage(game('FK Staiceles Bebri','Goldingen United',{competition_stage:'Pusfināli'})),'semifinal');
 assert.equal(gameStage({event_type:'sports_match',title:'Užavas kauss. Fināla 2. spēle: BK Liepāja – VEF Rīga'}),'final');
 assert.equal(gameStage({event_type:'sports_match',title:'LBL pusfināla 3. spēle'}),'semifinal');
 assert.equal(gameStage(game('A','B',{competition_stage:'Semi-final'})),'semifinal');
 assert.equal(gameStage(game('A','B',{competition_stage:'Grand Final'})),'final');
 assert.equal(gameStage(game('A','B',{competition_stage:'Poolfinaal'})),'semifinal');
 // Not clearly a final or a semi-final.
 assert.equal(gameStage(game('BK Bauska','VEF Rīga',{competition_stage:'Astotdaļfināls, 3. pāris'})),'');
 assert.equal(gameStage({event_type:'sports_match',title:'Latvijas basketbola “Užavas kausa” astotdaļfināla spēle: BK “Jelgava”–”Valmiera Glass/ViA”'}),'');
 assert.equal(gameStage(game('A','B',{competition_stage:'Ceturtdaļfināls'})),'');
 assert.equal(gameStage(game('A','B',{competition_stage:'Quarter-final'})),'');
 assert.equal(gameStage(game('A','B',{competition_stage:'1/4 fināls'})),'');
 assert.equal(gameStage(game('A','B',{competition_stage:'Mazais fināls'})),'');
 assert.equal(gameStage(game('A','B',{competition_stage:'Spēle par 3. vietu'})),'');
 assert.equal(gameStage(game('A','B',{competition_stage:'Finālturnīrs'})),'');
 assert.equal(gameStage(game('A','B',{competition_stage:'Final Four'})),'');
 assert.equal(gameStage(game('A','B',{competition_stage:'Regulārā sezona'})),'');
 // Not sport: a music show's final is not a game.
 assert.equal(gameStage({event_type:'concert',title:'Muzikālā banka 2026 | Finālšovs'}),'');
});

test('the highlight a card shows',()=>{
 assert.deepEqual(sportHighlight(game('LATVIA','GERMANY',{competition_stage:'Fināls'})),
  {national:true,latvia:true,stage:'final',stageLabel:'Fināls',title:'Latvija – Vācija'});
 assert.deepEqual(sportHighlight({event_type:'concert',title:'Koncerts'}),{national:false,latvia:false,stage:'',stageLabel:'',title:'Koncerts'});
});

import {mapHighlight,strongestHighlight} from '../lib/sport-highlight.js';
test('the map pin: Latvia first, then a final, then other national teams',()=>{
 assert.equal(mapHighlight(game('LATVIA','FRANCE')),'lv');
 assert.equal(mapHighlight(game('Latvija','Somija',{competition_stage:'Fināls'})),'lv');
 assert.equal(mapHighlight(game('BK Bauska','VEF Rīga',{competition_stage:'Fināls'})),'final');
 assert.equal(mapHighlight(game('A','B',{competition_stage:'Pusfināls'})),'final');
 assert.equal(mapHighlight(game('Lietuva','Somija')),'national');
 assert.equal(mapHighlight(game('Rīgas Zeļļi','Tartu Ülikool')),'');
 const club=game('Rīgas Zeļļi','Tartu Ülikool'),lv=game('Latvija','Igaunija'),fin=game('A','B',{competition_stage:'Fināls'});
 assert.deepEqual(strongestHighlight([club,fin,lv]),{kind:'lv',event:lv});
 assert.deepEqual(strongestHighlight([club,fin]),{kind:'final',event:fin});
 assert.deepEqual(strongestHighlight([club]),{kind:'',event:null});
});
