// Normalized discovery groups based on the verified source taxonomy (2026-10-08).
export const HOME_CATEGORY_FILTERS = {
 music:{title:'Mūzika un dejas',subtitle:'Koncerti, balles un deju vakari'},
 stage:{title:'Teātris un kino',subtitle:'Izrādes, kino un stāvizrādes'},
 culture:{title:'Izstādes un kultūra',subtitle:'Māksla, muzeji un literatūra'},
 sport:{title:'Sports',subtitle:'Spēles un sacensības'},
 active:{title:'Aktīvā atpūta un labsajūta',subtitle:'Kustība, daba un veselība'},
 markets:{title:'Tirdziņi un svētki',subtitle:'Tirdziņi un kopīgi svētki'},
 learning:{title:'Darbnīcas un izziņa',subtitle:'Meistarklases un jaunas prasmes'},
 community:{title:'Tikšanās un kopiena',subtitle:'Sarunas, klubi un kopienas dzīve'},
 // Retain existing family links as an audience shortcut, not a ninth event group.
 family:{title:'Ģimenēm',subtitle:'Kopā ar bērniem',emptyMessage:'Pašlaik nav pasākumu ar pārbaudītu piemērotību ģimenēm. Izvēlies citu auditoriju.'},
 civic:{title:'Pašvaldības un līdzdalība',subtitle:'Sēdes un sabiedrības līdzdalība'}
};
export const HOME_GROUP_KEYS=['music','stage','culture','sport','active','markets','learning','community'];
export const AUDIENCE_FILTERS={family:'Ģimenēm ar bērniem',adults:'Pieaugušajiem',seniors:'Senioriem'};
const normalized=value=>String(value||'').trim().toLocaleLowerCase('lv');
// sourceGroup runs for every event many times per screen, so each label list is
// lower-cased once into a set, and each label once into a small memo.
const lowered=new Map();
function lower(value){
 const key=String(value||'');
 let v=lowered.get(key);
 if(v===undefined){v=normalized(key);if(lowered.size>5000)lowered.clear();lowered.set(key,v);}
 return v;
}
const labelSet=options=>new Set(options.map(normalized));
const oneOf=(value,set)=>set.has(lower(value));
const LABELS_1=labelSet(['Domes sēde','Domes sēdes','Komitejas sēde','Komiteju sēde','Domes un komiteju sēdes','konsultatīvās padomes sēde','Iedzīvotāju padome','Rīgas domes sēdes','Gulbenes novada pašvaldības domes sēde','Deputāts','Sēdes darba kārtība']);
const LABELS_2=labelSet(['Velobrauciens','Ekskursija','Aktīvā atpūta','Atpūta pie dabas','Sports un aktīvā atpūta','Sporta aktivitātes','Sporta un veselību veicinošie pasākumi','Veselība','Veselības veicināšana un slimību profilakse','Meditācijas nodarbība','Izdzīvošanas pamati']);
const LABELS_3=labelSet(['Sports','Basketbols','Futbols','Vieglatlētika','Sporta sacensības','Sporta pasākumi','Handbols','Hokejs','Volejbols','Florbols']);
const LABELS_4=labelSet(['Koncerts','Koncerti','Balle']);
const LABELS_5=labelSet(['Izrāde','Teātris','Stāvizrāde','Kino']);
const LABELS_6=labelSet(['Izstāde','Izstādes','gleznu izstāde','Dzejas dienas','grāmatu klubiņš','Kultūra un māksla']);
const LABELS_7=labelSet(['Tirgus','Svētki','Festivāls']);
const LABELS_8=labelSet(['Radošā darbnīca / Meistarklase','Radošās darbnīcas','Meistarklase','Semināri un meistarklases','Seminārs','Lekcija','Apmācības','Izglītība','Erudīcijas spēle']);
const LABELS_9=labelSet(['Reliģisks pasākums','Ceremonija','Tikšanās','Senioriem','Seniori','Kopienās','Iedzīvotājiem','Sabiedrība']);
// Audiences: only what the source or the organizer itself wrote as the category. "Ģimenēm"
// is also a category of the organizer's form (lib/event-entry.js).
const LABELS_10=labelSet(['Senioriem','Seniori','Senioru pasākums']);
const LABELS_FAMILY=labelSet(['Ģimenēm ar bērniem','Ģimenēm un bērniem','Ģimenei un bērniem','Ģimenēm','Bērniem','Pasākums bērniem','Pasākumi bērniem','Bērnu ballīte']);

// Council, committee and commission meetings and deputies' office hours. Municipal
// calendars file them under ordinary labels ("Pašvaldība", "Tikšanās", "Sanāksme"),
// so the name decides here; it is the only label taken from the title.
const COUNCIL_MEETING=/(?:domes|komitejas|komisijas|padomes|komiteju)\s+(?:(?:ārkārtas|ārkārtējā|ārkārtējās|kārtējā|kārtējās)\s+)?sēd(?:e|es|ē)(?![a-zāčēģīķļņšūž])|deputāt[a-zāčēģīķļņšūž]*\s+pieņemšan/i;
export function isCouncilMeeting(title){return COUNCIL_MEETING.test(String(title||''));}
// The group the source's own labels give (event type, category, council meeting title),
// or '' when they name none. Only event-map-icons.js, discovery-card.js and topic-art.js
// use it directly; everything else asks eventGroup (lib/event-group.js), which also reads
// the title.
export function sourceGroup(e){
 const type=e.event_type,category=e.primary_category;
 if(type==='government'||isCouncilMeeting(e.title)||oneOf(category,LABELS_1))return 'civic';
 if(type==='sports_match'||type==='sports_competition')return 'sport';
 if(type==='exhibition')return 'culture';
 if(type==='concert')return 'music';
 if(['performance','cinema'].includes(type))return 'stage';
 if(['workshop','education'].includes(type))return 'learning';
 if(type==='market')return 'markets';
 if(type==='health')return 'active';
 if(type==='books')return 'culture';
 if(oneOf(category,LABELS_2))return 'active';
 if(type==='sports'||sourceType(e)!=='municipality'||oneOf(category,LABELS_3))return 'sport';
 if(oneOf(category,LABELS_4))return 'music';
 if(oneOf(category,LABELS_5))return 'stage';
 if(oneOf(category,LABELS_6))return 'culture';
 if(oneOf(category,LABELS_7))return 'markets';
 if(oneOf(category,LABELS_8))return 'learning';
 if(type==='community'||oneOf(category,LABELS_9))return 'community';
 return ''; // Unclear source labels stay unclassified, not guessed.
}
export function audienceKey(value){return Object.hasOwn(AUDIENCE_FILTERS,value)?value:'';}
// ventspils.lv files championships and league games under "Ģimenēm ar bērniem" too (10 of 13 on
// 24.12.2026, among them adults' weightlifting), so its label does not count for a competition or
// a sports award. A title that itself names families or children keeps it. Decided 24.12.2026.
const COMPETITION_TITLE=/(?<![a-zāčēģīķļņšūž])(?:čempionāt|sacensīb|turnīr|līgas(?![a-zāčēģīķļņšūž])|kaus[saā](?![a-zāčēģīķļņšūž])|sportā(?![a-zāčēģīķļņšūž]))/i;
const FAMILY_TITLE=/(?<![a-zāčēģīķļņšūž])(?:ģime[nņ]|bērn)/i;
function familyLabelMisused(e){
 const title=String(e.title||'');
 return (e.sources||[]).some(s=>lower(s?.source)==='ventspils.lv')&&COMPETITION_TITLE.test(title)&&!FAMILY_TITLE.test(title);
}
export function matchesAudience(e,key){
 if(!audienceKey(key))return true;
 const labels=[e.primary_category,...(e.tags||[])];
 if(key==='seniors')return labels.some(x=>oneOf(x,LABELS_10));
 if(key==='family')return labels.some(x=>oneOf(x,LABELS_FAMILY))&&!familyLabelMisused(e);
 // Adults: no source labels events so. Do not infer an audience from the title, the venue,
 // the age of sport participants or the lack of restrictions.
 return false;
}
export function homeCategoryKey(value){return Object.hasOwn(HOME_CATEGORY_FILTERS,value)?value:'';}
// Sports federations whose schedules are imported, by governing body and by source domain.
const SPORT_BODIES={LHF:'hockey',LVF:'volleyball',LFS:'floorball'};
const SPORT_DOMAINS={'handball.lv':'handball','lhf.lv':'hockey','volejbols.lv':'volleyball','floorball.lv':'floorball'};
export function sourceType(e){
 const body=String(e.governing_body||'').toUpperCase();
 if(String(e.sport_format||'').toLowerCase()==='basketball'||body==='LBS')return 'basketball';
 if(body==='LFF')return 'lff';
 if(SPORT_BODIES[body])return SPORT_BODIES[body];
 const sources=(e.sources||[]).map(s=>String(s.source||'').toLowerCase());
 if(sources.includes('estlatbl.com')||sources.includes('basket.lv'))return 'basketball';
 if(sources.includes('lff.lv'))return 'lff';
 if(sources.includes('athletics.lv'))return 'athletics';
 for(const [domain,type] of Object.entries(SPORT_DOMAINS))if(sources.includes(domain))return type;
 return 'municipality';
}
export const SOURCE_TYPES=['municipality','lff','basketball','hockey','volleyball','floorball','handball','athletics'];
// "Sporta veids" on the map and in the catalogue: the imported sports only. Older
// ?types=municipality links still filter, but that choice is no longer offered.
export const SPORT_TYPES=[
 {value:'lff',label:'Futbols',icon:'football'},
 {value:'basketball',label:'Basketbols',icon:'basketball'},
 {value:'hockey',label:'Hokejs',icon:'hockey'},
 {value:'volleyball',label:'Volejbols',icon:'volleyball'},
 {value:'floorball',label:'Florbols',icon:'floorball'},
 {value:'handball',label:'Handbols',icon:'handball'},
 {value:'athletics',label:'Vieglatlētika',icon:'athletics'}
];
// Chip names for every ?types= value, also the old one.
export const SOURCE_TYPE_LABELS={municipality:'Pašvaldības',...Object.fromEntries(SPORT_TYPES.map(t=>[t.value,t.label]))};
// Governing body of each league filter, for the "Turnīrs" choice under one sport.
export const SOURCE_TYPE_BODY={lff:'LFF',hockey:'LHF',volleyball:'LVF',floorball:'LFS'};
