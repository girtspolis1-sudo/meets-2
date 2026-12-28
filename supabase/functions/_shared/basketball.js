// Rules of the basketball import (sync-lbs-basketball-events), without network or database:
// in which town a hall is, and which games differ from what is stored.

export function norm(v){
 return String(v||"").toLocaleLowerCase("lv").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
}

const PLACES=[
 [/druskin/i,{country_code:"LT",locality_text:"Druskininkai",fallback_lat:54.0151,fallback_lon:23.9870}],
 [/zalgir|kaunas/i,{country_code:"LT",locality_text:"Kaunas",fallback_lat:54.8985,fallback_lon:23.9036}],
 [/savanoiriu|mykolas romeris|vilniaus|vilnius/i,{country_code:"LT",locality_text:"Vilnius",fallback_lat:54.6872,fallback_lon:25.2797}],
 [/tartu/i,{country_code:"EE",locality_text:"Tartu",fallback_lat:58.3776,fallback_lon:26.7290}],
 [/tallin|audentes|kristiine/i,{country_code:"EE",locality_text:"Tallinn",fallback_lat:59.4370,fallback_lon:24.7536}],
 [/ventspil/i,{country_code:"LV",locality_text:"Ventspils",fallback_lat:57.390392,fallback_lon:21.563599}],
 [/liepaj/i,{country_code:"LV",locality_text:"Liepāja",fallback_lat:56.504740,fallback_lon:21.010850}],
 [/valmier/i,{country_code:"LV",locality_text:"Valmiera",fallback_lat:57.5387,fallback_lon:25.4261}],
 [/jelgav|lbtu/i,{country_code:"LV",locality_text:"Jelgava",fallback_lat:56.652206,fallback_lon:23.729200}],
 [/salaspil/i,{country_code:"LV",locality_text:"Salaspils",fallback_lat:56.8609,fallback_lon:24.3498}],
 [/kandav/i,{country_code:"LV",locality_text:"Kandava",fallback_lat:57.0400,fallback_lon:22.7747}],
 [/limbaz/i,{country_code:"LV",locality_text:"Limbaži",fallback_lat:57.5129,fallback_lon:24.7194}],
 [/saldus/i,{country_code:"LV",locality_text:"Saldus",fallback_lat:56.6636,fallback_lon:22.4881}],
 [/tukum/i,{country_code:"LV",locality_text:"Tukums",fallback_lat:56.966982,fallback_lon:23.152453}],
 [/bausk|memele/i,{country_code:"LV",locality_text:"Bauska",fallback_lat:56.4079,fallback_lon:24.1944}],
 [/grobin/i,{country_code:"LV",locality_text:"Grobiņa",fallback_lat:56.5350,fallback_lon:21.1670}],
 [/gulben/i,{country_code:"LV",locality_text:"Gulbene",fallback_lat:57.1770,fallback_lon:26.7520}],
 [/jekabpil/i,{country_code:"LV",locality_text:"Jēkabpils",fallback_lat:56.4990,fallback_lon:25.8780}],
 [/kekav/i,{country_code:"LV",locality_text:"Ķekava",fallback_lat:56.8266,fallback_lon:24.2300}],
 [/\bogre/i,{country_code:"LV",locality_text:"Ogre",fallback_lat:56.819205,fallback_lon:24.607439}],
 [/\btals/i,{country_code:"LV",locality_text:"Talsi",fallback_lat:57.2456,fallback_lon:22.5814}],
 [/marup|tirain/i,{country_code:"LV",locality_text:"Mārupe",fallback_lat:56.904882,fallback_lon:24.043818}],
 [/jurmal/i,{country_code:"LV",locality_text:"Jūrmala",fallback_lat:56.972716,fallback_lon:23.788698}],
 [/adaz/i,{country_code:"LV",locality_text:"Ādaži",fallback_lat:57.0750,fallback_lon:24.3210}],
 [/aizkrauk/i,{country_code:"LV",locality_text:"Aizkraukle",fallback_lat:56.6048,fallback_lon:25.2550}],
 [/aluksn/i,{country_code:"LV",locality_text:"Alūksne",fallback_lat:57.4216,fallback_lon:27.0466}],
 [/\bces/i,{country_code:"LV",locality_text:"Cēsis",fallback_lat:57.3119,fallback_lon:25.2746}],
 [/daugavpil/i,{country_code:"LV",locality_text:"Daugavpils",fallback_lat:55.871227,fallback_lon:26.515934}],
 [/jaunpil/i,{country_code:"LV",locality_text:"Jaunpils",fallback_lat:56.7310,fallback_lon:23.0120}],
 [/livan/i,{country_code:"LV",locality_text:"Līvāni",fallback_lat:56.3532,fallback_lon:26.1768}],
 [/madon/i,{country_code:"LV",locality_text:"Madona",fallback_lat:56.8530,fallback_lon:26.2160}],
 [/\bnica/i,{country_code:"LV",locality_text:"Nīca",fallback_lat:56.3460,fallback_lon:21.0640}],
 [/ozolniek/i,{country_code:"LV",locality_text:"Ozolnieki",fallback_lat:56.6890,fallback_lon:23.7870}],
 [/rezekn/i,{country_code:"LV",locality_text:"Rēzekne",fallback_lat:56.5099,fallback_lon:27.3331}],
 [/rujien/i,{country_code:"LV",locality_text:"Rūjiena",fallback_lat:57.8970,fallback_lon:25.3310}],
 [/salacgriv/i,{country_code:"LV",locality_text:"Salacgrīva",fallback_lat:57.7530,fallback_lon:24.3590}],
 [/saulkrast/i,{country_code:"LV",locality_text:"Saulkrasti",fallback_lat:57.2630,fallback_lon:24.4180}],
 [/siguld/i,{country_code:"LV",locality_text:"Sigulda",fallback_lat:57.1530,fallback_lon:24.8520}],
 [/kraslav/i,{country_code:"LV",locality_text:"Krāslava",fallback_lat:55.8950,fallback_lon:27.1670}],
 [/\bvalka/i,{country_code:"LV",locality_text:"Valka",fallback_lat:57.7760,fallback_lon:26.0110}],
 [/priekul/i,{country_code:"LV",locality_text:"Priekule",fallback_lat:56.4450,fallback_lon:21.5890}],
 [/\bbalv/i,{country_code:"LV",locality_text:"Balvi",fallback_lat:57.1330,fallback_lon:27.2722}],
 [/\brugaj/i,{country_code:"LV",locality_text:"Rugāji",fallback_lat:57.0018,fallback_lon:27.1285}],
 [/\blivberz/i,{country_code:"LV",locality_text:"Līvbērze",fallback_lat:56.6888,fallback_lon:23.5012}],
 [/\bdrican/i,{country_code:"LV",locality_text:"Dricāni",fallback_lat:56.6501,fallback_lon:27.1873}],
 [/\bsauries/i,{country_code:"LV",locality_text:"Saurieši",fallback_lat:56.9104,fallback_lon:24.3505}],
 [/\bsmilten/i,{country_code:"LV",locality_text:"Smiltene",fallback_lat:57.4212,fallback_lon:25.9114}],
 [/\bkuldig/i,{country_code:"LV",locality_text:"Kuldīga",fallback_lat:56.9705,fallback_lon:21.9607}],
 [/\bdobel/i,{country_code:"LV",locality_text:"Dobele",fallback_lat:56.6191,fallback_lon:23.2832}],
 [/\biecav/i,{country_code:"LV",locality_text:"Iecava",fallback_lat:56.6006,fallback_lon:24.2118}],
 [/\bpreil/i,{country_code:"LV",locality_text:"Preiļi",fallback_lat:56.2910,fallback_lon:26.7217}],
 [/\bludz/i,{country_code:"LV",locality_text:"Ludza",fallback_lat:56.5462,fallback_lon:27.7143}],
 [/\baizput/i,{country_code:"LV",locality_text:"Aizpute",fallback_lat:56.7157,fallback_lon:21.6105}],
 [/\bskrund/i,{country_code:"LV",locality_text:"Skrunda",fallback_lat:56.6755,fallback_lon:22.0136}],
 [/\bolain/i,{country_code:"LV",locality_text:"Olaine",fallback_lat:56.7907,fallback_lon:23.9301}],
 [/\bkegum/i,{country_code:"LV",locality_text:"Ķegums",fallback_lat:56.7403,fallback_lon:24.7179}],
 [/\blielvard/i,{country_code:"LV",locality_text:"Lielvārde",fallback_lat:56.7200,fallback_lon:24.8033}],
 [/\bikskil/i,{country_code:"LV",locality_text:"Ikšķile",fallback_lat:56.8328,fallback_lon:24.5042}],
 [/\bvaraklan/i,{country_code:"LV",locality_text:"Varakļāni",fallback_lat:56.6030,fallback_lon:26.7553}],
 [/\bplavin/i,{country_code:"LV",locality_text:"Pļaviņas",fallback_lat:56.6138,fallback_lon:25.7087}],
 [/\bkoknes/i,{country_code:"LV",locality_text:"Koknese",fallback_lat:56.6509,fallback_lon:25.4372}],
 [/rigas|\briga\b|\brimi|\bjuglas|\bteikas|\bimantas|\bilguciem|\bciekurkaln|\bmeza skola|\bdepo\b|kssh|dsn|rsu|hanzas|ridzene|kalpaka|komandas sporta/i,{country_code:"LV",locality_text:"Rīga",fallback_lat:56.949398,fallback_lon:24.105185}]
];
/** @returns {any} */
const placeOf=text=>{const hay=norm(text);const hit=PLACES.find(([re])=>re.test(hay));return hit?hit[1]:null;};

// The town of a game: from the name of the hall, and only when that names no town from the
// home team. LJBL plays rounds where the "home" team is a guest too ("Liepājas OC",
// Ventspils Spars – Basketbola Klase): looking at both names at once put the hall in the
// team's town, where its approved place was not found.
export function inferPlace(venue,home,timezone){
 const place=placeOf(venue)||placeOf(home);
 if(place)return place;
 if(timezone==="Europe/Tallinn")return {country_code:"EE",locality_text:"Tallinn",fallback_lat:59.4370,fallback_lon:24.7536};
 if(timezone==="Europe/Vilnius")return {country_code:"LT",locality_text:"Vilnius",fallback_lat:54.6872,fallback_lon:25.2797};
 return null;
}

const one=x=>Array.isArray(x)?x[0]:x;
const same=(a,b)=>(a||null)===(b||null);
const hm=v=>{const t=String(v||"").slice(0,5);return t==="00:00"?null:t||null;};

// The stored town is not the town of the hall (or the game has no municipality yet); the
// import then looks for the place again. The same rule is in meets_private.import_sportradar_basketball.
const wrongTown=(loc,i)=>Boolean(i.venue_name&&i.locality_text)&&!same(loc.locality_text,i.locality_text)&&Boolean(loc.locality_text||!loc.municipality_id);

// Fields of a stored game that changedGames() compares (PostgREST select on events).
export const STORED="import_key,title,description,status,date_from,time_from,timezone,"
 +"event_locations(venue_name,verified_at,locality_text,municipality_id),event_sources(source_url),"
 +"event_sports_metadata(source_venue_id,stage,group_name,home_team,away_team,sports_competitions(competition_key))";

// The games that are new or differ from what is stored in a field the import writes. A game
// that still waits for its place is always sent, so that the import can look for the place
// again. A verified place has its own name and address, so there the hall is compared by the
// id the source gives it. 00:00 is "no time yet" (20261225101319_basketball_unknown_time).
export function changedGames(items,stored){
 const byKey=new Map((stored||[]).map(s=>[s.import_key,s]));
 return items.filter(i=>{
  const s=byKey.get(i.import_key);
  if(!s||s.status==="pending_review")return true;
  const loc=one(s.event_locations),meta=one(s.event_sports_metadata);
  if(!loc||!meta)return true;
  return !same(s.title,i.title)||!same(s.description,i.description)||!same(s.date_from,i.date_from)||hm(s.time_from)!==hm(i.time_from)
   ||!same(s.timezone,i.timezone||"Europe/Riga")
   ||(!loc.verified_at&&!same(loc.venue_name,i.venue_name))
   ||wrongTown(loc,i)
   ||!same(meta.source_venue_id,i.source_venue_id)||!same(meta.stage,i.stage)||!same(meta.group_name,i.group_name)
   ||!same(meta.home_team,i.home_team)||!same(meta.away_team,i.away_team)
   ||!same(one(meta.sports_competitions)?.competition_key,i.competition_key)
   ||!(s.event_sources||[]).some(x=>x.source_url===i.source_url);
 });
}
