// Games that matter more than a league round (design 24.12.2026): a game of Latvia's
// national team ("Latvijas izlase"), a game of two other countries' teams ("Valstu
// izlases"), and a final or a semi-final the source names as such. Pure; used by the
// cards, rows, the event page and the sports page; tests in tests/sport-highlight.test.js.
//
// Only sports events count (a sports type, or both teams known), so a concert called
// "Mana Latvija – manas mājas" is not a game. A stage counts only when it is clear:
// "Pusfināls", "Fināla 2. spēle", "Semi-final"; not a quarter-final, an eighth-final, a
// final tournament ("Finālturnīrs", "Final Four": its games are not all finals) or the
// game for third place.

// [code, Latvian name, other names (lower case: Latvian, English, Estonian, Lithuanian)]
const COUNTRIES=[
 ['LV','Latvija',['latvija','latvia','läti','latvija','lettland','lettonie','latvijos']],
 ['EE','Igaunija',['igaunija','estonia','eesti','estija','estland']],
 ['LT','Lietuva',['lietuva','lithuania','leedu','litauen']],
 ['FI','Somija',['somija','finland','soome','suomija','suomi']],
 ['SE','Zviedrija',['zviedrija','sweden','rootsi','švedija','sverige']],
 ['NO','Norvēģija',['norvēģija','norway','norra','norvegija','norge']],
 ['DK','Dānija',['dānija','denmark','taani','danija','danmark']],
 ['IS','Islande',['islande','iceland','island','islandija']],
 ['DE','Vācija',['vācija','germany','saksamaa','vokietija','deutschland']],
 ['PL','Polija',['polija','poland','poola','lenkija','polska']],
 ['FR','Francija',['francija','france','prantsusmaa','prancūzija']],
 ['IT','Itālija',['itālija','italy','itaalia','italija','italia']],
 ['ES','Spānija',['spānija','spain','hispaania','ispanija','españa']],
 ['PT','Portugāle',['portugāle','portugal','portugalija']],
 ['GB','Lielbritānija',['lielbritānija','great britain','suurbritannia','didžioji britanija','gb']],
 ['ENG','Anglija',['anglija','england','inglismaa']],
 ['SCO','Skotija',['skotija','scotland','šotimaa','škotija']],
 ['WAL','Velsa',['velsa','wales','velss']],
 ['IE','Īrija',['īrija','ireland','iirimaa','airija']],
 ['NL','Nīderlande',['nīderlande','netherlands','the netherlands','holland','holande','madalmaad','nyderlandai']],
 ['BE','Beļģija',['beļģija','belgium','belgia','belgija']],
 ['LU','Luksemburga',['luksemburga','luxembourg','luksemburg','liuksemburgas']],
 ['CH','Šveice',['šveice','switzerland','šveits','šveicarija']],
 ['AT','Austrija',['austrija','austria']],
 ['CZ','Čehija',['čehija','czechia','czech republic','tšehhi','čekija']],
 ['SK','Slovākija',['slovākija','slovakia','slovakkia','slovakija']],
 ['HU','Ungārija',['ungārija','hungary','ungari','vengrija']],
 ['SI','Slovēnija',['slovēnija','slovenia','sloveenia','slovėnija']],
 ['HR','Horvātija',['horvātija','croatia','horvaatia','kroatija']],
 ['RS','Serbija',['serbija','serbia']],
 ['BA','Bosnija un Hercegovina',['bosnija un hercegovina','bosnia and herzegovina','bosnia & herzegovina','bosnija']],
 ['ME','Melnkalne',['melnkalne','montenegro','juodkalnija']],
 ['MK','Ziemeļmaķedonija',['ziemeļmaķedonija','north macedonia','põhja-makedoonia','šiaurės makedonija']],
 ['AL','Albānija',['albānija','albania','albaania']],
 ['GR','Grieķija',['grieķija','greece','kreeka','graikija']],
 ['TR','Turcija',['turcija','turkey','türkiye','türgi','turkija']],
 ['CY','Kipra',['kipra','cyprus','küpros','kipras']],
 ['MT','Malta',['malta']],
 ['RO','Rumānija',['rumānija','romania','rumeenia','rumunija']],
 ['BG','Bulgārija',['bulgārija','bulgaria','bulgaaria','bulgarija']],
 ['UA','Ukraina',['ukraina','ukraine']],
 ['MD','Moldova',['moldova','moldāvija']],
 ['GE','Gruzija',['gruzija','georgia','gruusia','sakartvelas']],
 ['AM','Armēnija',['armēnija','armenia','armeenia','armėnija']],
 ['AZ','Azerbaidžāna',['azerbaidžāna','azerbaijan','aserbaidžaan','azerbaidžanas']],
 ['KZ','Kazahstāna',['kazahstāna','kazakhstan','kasahstan','kazachstanas']],
 ['IL','Izraēla',['izraēla','israel','iisrael','izraelis']],
 ['FO','Fēru salas',['fēru salas','farēru salas','faroe islands','fääri saared','farerai']],
 ['GI','Gibraltārs',['gibraltārs','gibraltar']],
 ['AD','Andora',['andora','andorra']],
 ['SM','Sanmarīno',['sanmarīno','san marino']],
 ['LI','Lihtenšteina',['lihtenšteina','liechtenstein','lichtenšteinas']],
 ['US','ASV',['asv','usa','united states','ameerika ühendriigid','jav']],
 ['CA','Kanāda',['kanāda','canada','kanada']],
 ['JP','Japāna',['japāna','japan','jaapan','japonija']],
 ['CN','Ķīna',['ķīna','china','hiina','kinija']],
 ['KR','Dienvidkoreja',['dienvidkoreja','korea','south korea','lõuna-korea','pietų korėja']],
 ['AU','Austrālija',['austrālija','australia','austraalia','australija']],
 ['BR','Brazīlija',['brazīlija','brazil','brasiilia','brazilija']],
 ['AR','Argentīna',['argentīna','argentina']]
];
const BY_NAME=new Map();
for(const [code,name,aliases] of COUNTRIES)for(const alias of [name.toLocaleLowerCase('lv'),...aliases])BY_NAME.set(alias,{code,name});

// A team's own words after the country: an age group ("U20", "U-18") or the side
// ("sievietes", "women", "W"); kept, so "Latvija U20" is still Latvija's team.
const SIDE=/\s+(u\s?-?\s?\d{1,2}|sievietes|vīrieši|women|men|ladies|naised|mehed|moterys|vyrai|juniori|juniors|[wm])$/i;
const TEAM_WORDS=/\b(izlase|national team|rahvuskoondis|rinktinė|rinktine|valstsvienība)\b/ig;
const GENITIVE={'latvijas':'latvija','igaunijas':'igaunija','lietuvas':'lietuva','somijas':'somija','zviedrijas':'zviedrija','vācijas':'vācija','polijas':'polija'};

function clean(value){return String(value??'').replace(/\s+/g,' ').trim();}
// The side in Latvian: "W", "women", "naised" → "sievietes"; the age group as "U20".
const WOMEN=/^(w|women|ladies|naised|moterys|sievietes)$/i,MEN=/^(m|men|mehed|vyrai|vīrieši)$/i;
function sideWord(word){
 if(/^u/i.test(word)&&/\d/.test(word))return 'U'+word.replace(/\D/g,'');
 if(WOMEN.test(word))return 'sievietes';
 if(MEN.test(word))return 'vīrieši';
 return word.toLocaleLowerCase('lv');
}

// A team name → {code, name (Latvian), extra ("U20", "sievietes")} or null when it is not a country.
export function countryTeam(team){
 let text=clean(team).replace(TEAM_WORDS,' ').replace(/[()]/g,' ').replace(/\s+/g,' ').trim();
 if(!text)return null;
 const extras=[];
 for(let i=0;i<2;i++){const m=SIDE.exec(text);if(!m)break;extras.unshift(m[1]);text=text.slice(0,m.index).trim();}
 // "Latvijas U20 izlase": the genitive with the age in the middle.
 const mid=/^(\S+)\s+(u\s?-?\s?\d{1,2})$/i.exec(text);
 if(mid){text=mid[1];extras.unshift(mid[2]);}
 let key=text.toLocaleLowerCase('lv').replace(/^the\s+/,'');
 key=GENITIVE[key]||key;
 const country=BY_NAME.get(key);
 if(!country)return null;
 const extra=extras.map(sideWord).join(' ');
 return {...country,extra};
}

const SPORT_TYPES=new Set(['sports_match','sports_competition']);
function isSport(event){
 return SPORT_TYPES.has(event?.event_type)||Boolean(clean(event?.home_team)&&clean(event?.away_team));
}
// The two sides: the source's teams, or the title "A – B" ("A - B", "A vs B") of a sports event.
function sides(event){
 const home=clean(event?.home_team),away=clean(event?.away_team);
 if(home&&away)return [home,away];
 const parts=clean(event?.title).split(/\s+(?:[–—-]|vs\.?|pret)\s+/i);
 return parts.length===2?parts:null;
}

// A game of two national teams → {home, away, latvia, title} or null.
// title: "Latvija – Francija" (the Latvian names, with the age group or side), for a
// source that writes "LATVIA – FRANCE".
export function nationalGame(event){
 if(!isSport(event))return null;
 const pair=sides(event);
 if(!pair)return null;
 const home=countryTeam(pair[0]),away=countryTeam(pair[1]);
 if(!home||!away||home.code===away.code)return null;
 const label=t=>t.name+(t.extra?' '+t.extra:'');
 return {home,away,latvia:home.code==='LV'||away.code==='LV',title:label(home)+' – '+label(away)};
}
export function isLatviaGame(event){return Boolean(nationalGame(event)?.latvia);}

// The title to show: the Latvian names for a national game whose title is only the two
// teams (any case, any language); otherwise the event's own title.
export function sportTitle(event){
 const title=clean(event?.title),game=nationalGame(event);
 if(!game)return title;
 const pair=clean(title).split(/\s+(?:[–—-]|vs\.?|pret)\s+/i);
 const onlyTeams=pair.length===2&&countryTeam(pair[0])?.code===game.home.code&&countryTeam(pair[1])?.code===game.away.code;
 return onlyTeams?game.title:title;
}

// Not a final or a semi-final, though the word is there.
const NOT_STAGE=/(ceturtdaļ|astotdaļ|sešpadsmitdaļ|quarter|1\s?\/\s?(4|8|16)|veerandfinaal|ketvirtfinal|aštuntfinal|mazais\s+fināl|bronz|par\s+(3\.|trešo)\s+vietu|third[\s-]place|3rd[\s-]place|consolation|finālturnīr|final\s*(four|4)|finālčetriniek|fināla\s+turnīr)/i;
const SEMI=/(pusfināl|pusfinal|semi[\s-]?final|semifināl|poolfinaal)/i;
const FINAL=/(^|[^a-zāčēģīķļņšūžõäöü])(fināl|final|finaal)/i;

// 'final' | 'semifinal' | '' for a sports event, from the source's stage, then the title.
export function gameStage(event){
 if(!isSport(event))return '';
 for(const text of [clean(event?.competition_stage),clean(event?.title)]){
  if(!text||NOT_STAGE.test(text))continue;
  if(SEMI.test(text))return 'semifinal';
  if(FINAL.test(text))return 'final';
 }
 return '';
}
export const STAGE_LABELS={final:'Fināls',semifinal:'Pusfināls'};

// Everything a card or a row shows: {national, latvia, stage, stageLabel, title}.
export function sportHighlight(event){
 const game=nationalGame(event),stage=gameStage(event);
 return {national:Boolean(game),latvia:Boolean(game?.latvia),stage,stageLabel:STAGE_LABELS[stage]||'',title:sportTitle(event)};
}

// On the map (design B, 24.12.2026): 'lv' (Latvia's national team: a karmīns pin with a
// white band), 'final' (a final or a semi-final: a gold pin), 'national' (two other
// countries: a Tinte pin) or ''. Latvia comes first, then the stage.
export function mapHighlight(event){
 const game=nationalGame(event);
 if(game?.latvia)return 'lv';
 if(gameStage(event))return 'final';
 return game?'national':'';
}
const MAP_RANK={lv:3,final:2,national:1};
// The strongest highlight among events, and the first event that has it.
export function strongestHighlight(events){
 let kind='',lead=null;
 for(const e of events||[]){const k=mapHighlight(e);if(k&&(MAP_RANK[k]>(MAP_RANK[kind]||0))){kind=k;lead=e;}}
 return {kind,event:lead};
}
