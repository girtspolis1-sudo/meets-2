// "Ziņot par kļūdu" on an event page: the kinds of mistakes and the checks shared by the
// form, /api/event-report and the admin list. The database has the same rules
// (supabase/migrations/20261224192109_event_reports.sql).
export const REPORT_KINDS=[
 {key:'time',label:'Nepareizs datums vai laiks'},
 {key:'place',label:'Nepareiza vieta'},
 {key:'cancelled',label:'Pasākums ir atcelts vai pārcelts'},
 {key:'price',label:'Nepareiza cena vai apraksts'},
 {key:'duplicate',label:'Pasākums ir ielikts divreiz'},
 {key:'other',label:'Kas cits'}
];
export const REPORT_TEXT_MAX=500;
export const reportKindLabel=key=>REPORT_KINDS.find(k=>k.key===key)?.label||'Kļūda';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// {event,kind,message} ready for the database, or {error} in words for the visitor.
// `website` is a field people do not see: a robot that fills it gets {ignored:true}.
export function cleanReport(input){
 const body=input&&typeof input==='object'?input:{};
 if(String(body.website||'').trim())return {ignored:true};
 if(!UUID.test(String(body.event_id||'')))return {error:'Nederīgs pasākums.'};
 if(!REPORT_KINDS.some(k=>k.key===body.kind))return {error:'Izvēlies, kas nav pareizi.'};
 const message=typeof body.message==='string'?body.message.replace(/\s+/g,' ').trim().slice(0,REPORT_TEXT_MAX):'';
 if(body.kind==='other'&&!message)return {error:'Uzraksti, kas nav pareizi.'};
 return {event:String(body.event_id).toLowerCase(),kind:body.kind,message};
}

// What this browser has already reported ({eventId:[kinds]}), so one press is one report.
export const REPORTED_KEY='meets_reported_v1';
const REPORTED_MAX=100;
export function readReported(raw){
 try{const value=JSON.parse(raw||'{}');return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}catch{return {};}
}
export function reportedKinds(raw,id){
 const kinds=readReported(raw)[id];
 return Array.isArray(kinds)?kinds.filter(k=>REPORT_KINDS.some(x=>x.key===k)):[];
}
export function addReported(raw,id,kind){
 const {[id]:_,...rest}=readReported(raw);
 const entries=Object.entries(rest).slice(-(REPORTED_MAX-1));
 return JSON.stringify({...Object.fromEntries(entries),[id]:[...new Set([...reportedKinds(raw,id),kind])]});
}

// Open reports for the admin tab's count.
export const openReports=reports=>(Array.isArray(reports)?reports:[]).filter(r=>r?.status==='new');
