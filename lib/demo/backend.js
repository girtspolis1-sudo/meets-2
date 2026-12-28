import {ATTENDANCE_MODES,cleanOnlineUrl,quickEventIssue,venueRequired} from '../event-entry.js';
import {cleanDatedSlots,cleanPrice,cleanSlots,countOccurrences} from '../event-schedule.js';
import {rigaDate} from '../meets-personal.js';
import {cleanDetails,cleanTournament,hasScore} from '../tournament.js';
import {cleanSchedule,hasEntries,readSchedule} from '../venue-schedule.js';
import {teamKey} from '../team-key.js';
import {emptyRegister,removeGroup,removeMember,saveGroup,saveMember,setMark} from '../training-register.js';
import {demoSeed} from './seed.js';
import {DEMO_USER,readDemo,writeDemo} from './state.js';

// The answers of /api/organizer, /api/tournaments, /api/venue-schedule, /api/account and
// /api/registries for the test account, over the entries kept in this browser. Checks and
// texts are those of the real routes where a person can meet them. What needs other people
// or meets.lv (invitations, review, pictures) says so instead of pretending.
const NO='Testa kontā šī darbība nav pieejama.';
class Refusal extends Error{constructor(message,status=400,field=''){super(message);this.status=status;this.field=field;}}
const refuse=(message,status,field)=>{throw new Refusal(message,status,field);};
const text=(value,max)=>String(value??'').trim().slice(0,max);
const nowIso=()=>new Date().toISOString();
const newId=()=>globalThis.crypto.randomUUID();

function organizer(db,d){
 const mine=x=>x.organization_id===d.organization_id;
 const org=()=>db.organizations.find(o=>o.id===d.organization_id)||refuse('Izvēlies organizāciju.');
 switch(d.action){
  case 'list':return {organizations:db.organizations,venues:db.venues,publicVenues:[],venueLinks:db.venueLinks,submissions:db.submissions};
  case 'createOrganization':{
   const name=text(d.name,161);
   if(name.length<2||name.length>160)refuse('Organizācijas nosaukumam jābūt 2–160 rakstzīmes garam.');
   const item={...demoSeed(rigaDate()).organizations[0],id:newId(),name,description:text(d.description,2000),is_public:false,address:text(d.address,300),slug:'testa-rikotajs',created_at:nowIso(),updated_at:nowIso()};
   db.organizations.unshift(item);return {item};
  }
  case 'updateOrganization':{
   const name=text(d.name,161);if(name.length<2||name.length>160)refuse('Nederīgs organizatora nosaukums');
   const item=Object.assign(org(),{name,description:text(d.description,2000),public_url:text(d.public_url,1000)||null,is_public:d.is_public===true,updated_at:nowIso()});return {item};
  }
  case 'saveOrgContacts':{const {action,token,organization_id,...details}=d;Object.assign(org(),details,{updated_at:nowIso()});return {item:details};}
  case 'saveOrgSocials':org().social_links=Array.isArray(d.social_links)?d.social_links:[];return {social_links:org().social_links};
  case 'team':return {team:db.team.filter(m=>d.organization_id===db.organizations.find(o=>o.name==='Paraugu kultūras nams')?.id||m.user_id===DEMO_USER)};
  case 'removeAccess':db.team=db.team.filter(m=>!(m.user_id===d.user_id&&(m.item_id||null)===(d.item_id||null)));return {ok:true};
  case 'invite':case 'acceptInvite':return refuse('Testa kontā uzaicinājumus neveido. Īstajā kontā te saņemsi saiti, ko nosūtīt kolēģim.');
  case 'eventClaims':return {claims:db.claims.filter(mine)};
  case 'claimEvent':{
   if(!org().is_public&&d.publish_profile!==true)refuse('Atļauj rādīt rīkotāja vārdu publiski: citādi pasākumam rīkotājs nebūs redzams.');
   const claim={id:newId(),organization_id:d.organization_id,event_id:d.event_id,title:'Pieteiktais pasākums',status:'pending',admin_note:'',created_at:nowIso()};
   db.claims.unshift(claim);return {claim:{id:claim.id,status:'pending'}};
  }
  case 'createVenue':case 'updateVenue':{
   const name=text(d.name,161),address=text(d.address,301),point=v=>v===''||v==null||!Number.isFinite(Number(v))?null:Number(v);
   const latitude=point(d.latitude),longitude=point(d.longitude);
   if(name.length<2||name.length>160||address.length>300||address.length<5&&latitude===null)refuse('Norādi vietas nosaukumu un pilnu adresi vai izvēlies punktu kartē.');
   const fields={organization_id:d.organization_id,name,address:address||'Kartē atzīmēta vieta',latitude,longitude,directions:text(d.directions,2000),description:text(d.description,4000),is_public:d.is_public===true};
   if(d.action==='updateVenue'){const item=db.venues.find(v=>v.id===d.venue_id&&mine(v))||refuse('Vietu nevar labot.',404);return {item:Object.assign(item,fields)};}
   const same=db.venues.find(v=>mine(v)&&v.name.toLocaleLowerCase('lv')===name.toLocaleLowerCase('lv'));
   if(same)refuse('Šī vieta organizācijā jau ir reģistrēta. Izvēlies to no vietu saraksta vai labo esošo ierakstu.',409);
   const item={id:newId(),...fields,created_at:nowIso()};
   db.venues.unshift(item);db.venueLinks.push({organization_id:d.organization_id,venue_id:item.id,relation_type:'managed',created_at:nowIso()});return {item};
  }
  case 'useVenue':return {item:db.venues.find(v=>v.id===d.venue_id)||refuse('Publiskā norises vieta nav pieejama.',404)};
  case 'saveEvent':return saveEvent(db,d);
  case 'cancelEvent':{const item=db.submissions.find(s=>s.id===d.id)||refuse('Nederīgs ieraksts.');Object.assign(item,{status:'cancelled',admin_note:text(d.reason,300),updated_at:nowIso()});return {result:{cancelled:1}};}
  case 'deleteOrgEvents':{const n=db.submissions.filter(mine).length;db.submissions=db.submissions.filter(s=>!mine(s));return {result:{submissions_deleted:n}};}
  case 'deleteOrganization':
   for(const key of ['venues','venueLinks','submissions','tournaments','claims'])db[key]=db[key].filter(x=>!mine(x));
   delete db.registers?.[d.organization_id];
   db.organizations=db.organizations.filter(o=>o.id!==d.organization_id);return {result:{deleted:true}};
  default:return refuse(NO);
 }
}
// The same checks as /api/organizer saveEvent. A public event stays in review: nobody at
// meets.lv sees the test account's entries.
function saveEvent(db,d){
 const draft=d.status==='draft',title=text(d.title,201),from=String(d.date_from||''),to=String(d.date_to||''),DATE=/^\d{4}-\d{2}-\d{2}$/;
 if(!['draft','pending_review','private'].includes(d.status))refuse('Nepareizs pasākuma statuss.');
 if(title.length>200)refuse('Pasākuma nosaukums nedrīkst pārsniegt 200 rakstzīmes.');
 if(title.length<3)refuse(title?'Nosaukumam vajag vismaz 3 rakstzīmes.':'Ieraksti pasākuma nosaukumu.',400,'title');
 if(!draft&&!DATE.test(from))refuse('Norādi pasākuma sākuma datumu.',400,'date_from');
 if(to&&(!DATE.test(to)||from&&to<from))refuse('Beigu datums nevar būt pirms sākuma datuma.');
 const recurring=d.schedule_kind==='recurring',dated=d.schedule_kind==='dated',mode=ATTENDANCE_MODES.includes(d.attendance_mode)?d.attendance_mode:'in_person';
 let slots=[],price={price_min:null,price_max:null},online=null;
 try{
  slots=recurring?cleanSlots(d.recurrence_slots):dated?cleanDatedSlots(d.recurrence_slots,from,to,draft):[];
  if(recurring&&!draft)countOccurrences(from,to,slots);
  if(!(draft&&['paid','mixed'].includes(d.price_status)&&[d.price_min,d.price_max].some(v=>v==null||v==='')))price=cleanPrice(String(d.price_status||'unknown'),d.price_min,d.price_max);
  online=mode==='in_person'?null:cleanOnlineUrl(d.online_url)||null;
 }catch(error){refuse(error.message);}
 const venue=d.venue_id?db.venues.find(v=>v.id===d.venue_id)||refuse('Norises vieta nav pieejama.'):null;
 const fields={organization_id:d.organization_id,venue_id:venue?.id||null,title,description:text(d.description,6000),schedule_kind:['once','recurring','ongoing','dated'].includes(d.schedule_kind)?d.schedule_kind:'once',
  recurrence_note:text(d.recurrence_note,300),category:text(d.category||'Cits',100),date_from:from||null,date_to:to||null,time_from:d.time_from||null,time_to:d.time_to||null,
  venue_name:venue?.name||text(d.venue_name,200),address:venue?.address||text(d.address,300),latitude:venue?.latitude??null,longitude:venue?.longitude??null,
  price_status:['free','paid','mixed','unknown'].includes(d.price_status)?d.price_status:'unknown',...price,attendance_mode:mode,online_url:online,recurrence_slots:slots,
  visibility:d.visibility==='private'?'private':'public',status:d.status,updated_at:nowIso()};
 if(!draft){
  const issue=quickEventIssue(recurring||dated?{...fields,time_from:'',time_to:''}:fields,{requireVenue:venueRequired(fields)});
  if(issue)refuse(issue.message,400,issue.field);
  if((to||from)<rigaDate())refuse('Pasākuma beigu datums jau ir pagājis.');
 }
 const current=d.id&&(db.submissions.find(s=>s.id===d.id&&s.organization_id===d.organization_id)||refuse('Nederīgs ieraksts.'));
 if(current)return {item:Object.assign(current,fields,{admin_note:'',review_reason:null})};
 const item={id:newId(),share_token:newId(),cover_image_path:null,admin_note:'',review_reason:null,reviewed_at:null,event_id:null,created_at:nowIso(),...fields};
 db.submissions.unshift(item);return {item};
}

const score=value=>{if(value===null||value===undefined||value==='')return null;const n=Number(value);if(!Number.isInteger(n)||n<0||n>999)refuse('Rezultātam jābūt veselam skaitlim no 0 līdz 999.');return n;};
function setScore(t,d,court='*'){
 const home=score(d.home),away=score(d.away);
 if((home===null)!==(away===null))refuse('Ievadi abu komandu rezultātu.');
 const game=t.games.find(g=>g.no===Number(d.no)&&(court==='*'||g.court===court))||refuse('Šī spēle nav tavā laukumā');
 Object.assign(game,{home_score:home,away_score:away,details:cleanDetails(d.details)});
 return {ok:true};
}
function tournaments(db,d){
 if(d.action==='scorerScore'){
  for(const t of db.tournaments){const link=t.scorers.find(s=>s.token===d.scorer_token);if(link)return setScore(t,d,link.court);}
  return refuse('Saite vairs nedarbojas. Palūdz rīkotājam jaunu.');
 }
 if(d.action==='list')return {tournaments:db.tournaments.filter(t=>!d.organization_id||t.organization_id===d.organization_id).map(({teams,games,scorers,settings,...t})=>({...t,games_total:games.length,games_scored:games.filter(hasScore).length}))};
 if(d.action==='save'){
  const input=d.tournament||{};let clean;
  if(!db.organizations.some(o=>o.id===input.organization_id))refuse('Izvēlies rīkotāju.');
  try{clean=cleanTournament({...input,teams:d.teams,games:d.games});}catch(error){refuse(error.message);}
  const current=input.id?db.tournaments.find(t=>t.id===input.id)||refuse('Turnīrs nav atrasts vai tev nav tam piekļuves.',404):null;
  // Results stay with the games whose pair is the same, as in meets_tournament_save.
  const games=clean.games.map(g=>{const old=current?.games.find(x=>x.no===g.no&&x.home===g.home&&x.away===g.away);return {...g,home_score:old?.home_score??null,away_score:old?.away_score??null,details:old?.details||{}};});
  const next={...clean,games,organization_id:input.organization_id};
  if(current){Object.assign(current,next);return {id:current.id};}
  const id=newId();db.tournaments.unshift({id,share_token:newId(),scorers:[],...next});return {id};
 }
 const t=db.tournaments.find(x=>x.id===d.id)||refuse('Turnīrs nav atrasts vai tev nav tam piekļuves.',404);
 switch(d.action){
  case 'get':{const {teams,games,scorers,...tournament}=t;return {tournament,teams,games,scorers,rights:{edit:true,create:true,manage:true}};}
  case 'score':return setScore(t,d);
  case 'linkEvent':t.submission_id=d.submission_id;return {ok:true};
  case 'scorerLink':{
   const old=t.scorers.find(s=>s.court===d.court);
   if(old&&d.renew!==true)return old;
   const link={court:text(d.court,40),token:newId()};t.scorers=[...t.scorers.filter(s=>s.court!==d.court),link];return link;
  }
  case 'delete':db.tournaments=db.tournaments.filter(x=>x!==t);return {ok:true};
  default:return refuse(NO);
 }
}
// What meets_shared_tournament and meets_scorer_tournament give the public pages. null: not ours.
export function demoTournamentByLink(db,kind,token){
 if(kind==='share'){
  const t=db.tournaments.find(x=>x.share_token===token&&x.status==='published');
  if(!t)return null;
  const {scorers,id,organization_id,submission_id,share_token,...rest}=t;
  return {...rest,organization:{name:db.organizations.find(o=>o.id===organization_id)?.name||'',id:null,slug:null},event_token:null,teams:t.teams.map(({coach,...x})=>x),
   games:t.youth?t.games.map(g=>({...g,home_score:null,away_score:null,details:{}})):t.games};
 }
 for(const t of db.tournaments){const link=t.scorers.find(s=>s.token===token);if(link)return {court:link.court,title:t.title,sport:t.sport,format:t.format,play_date:t.play_date,venue:t.venue,settings:t.settings,teams:t.teams,games:t.games};}
 return null;
}

function venueSchedule(db,d){
 const venue=db.venues.find(v=>v.id===d.venue_id)||refuse('Vieta nav atrasta vai tev nav tiesību to labot.',404);
 const row=db.schedules[venue.id]||={draft:null,revision:0,published_revision:0,published_at:null};
 if(d.action==='get')return {venue,schedule:readSchedule(row.draft),revision:row.revision,published_revision:row.published_revision,published_at:row.published_at};
 if(Number(d.revision)!==row.revision)refuse('Grafiku pa šo laiku mainīja citur. Ielādē jaunāko versiju.',409);
 if(d.action==='save'){try{row.draft=cleanSchedule(d.schedule);}catch(error){refuse(error.message);}return {revision:++row.revision};}
 if(d.action==='publish'){
  if(!hasEntries(readSchedule(row.draft)))refuse('Grafikā vēl nav neviena ieraksta. Pievieno pirmo un tad publicē.');
  row.published_revision=row.revision;row.published_at=nowIso();
 }else if(d.action==='unpublish'){row.published_revision=0;row.published_at=null;}
 else refuse('Nezināma darbība.');
 return {published_revision:row.published_revision,published_at:row.published_at};
}

function account(db,d){
 const a=db.account,toggle=(list,same,item,on)=>{const rest=a[list].filter(x=>!same(x));a[list]=on?[item,...rest]:rest;return {ok:true};};
 switch(d.action){
  case 'list':return {favorites:a.favorites,plans:a.plans,visits:a.visits,email:'Testa konts'};
  case 'dashboard':return {interests:a.interests,reminders:a.reminders,notices:[],follows:a.follows,shared:null,directory:{organizations:[],venues:[]},followedEvents:[],savedDetails:[],
   locationFollows:a.locationFollows,teamFollows:a.teamFollows,teamGames:[],municipalityFollows:a.municipalityFollows};
  case 'locationFollows':return {locations:a.locationFollows};
  case 'getProfile':return {avatar_url:null,avatar_data_url:null};
  case 'logout':return {ok:true};
  case 'interest':return toggle('interests',x=>x.category===d.category,{category:d.category},d.enabled===true);
  case 'reminder':return toggle('reminders',x=>x.event_id===d.eventId,{event_id:d.eventId,lead_minutes:d.leadMinutes},d.enabled===true);
  case 'follow':return toggle('follows',x=>x.target_id===d.targetId,{target_id:d.targetId,target_kind:d.targetKind},d.enabled===true);
  case 'followLocation':return toggle('locationFollows',x=>x.location_key===d.locationKey,{location_key:d.locationKey,location_name:d.locationName,municipality:d.municipality,created_at:nowIso()},d.enabled===true);
  case 'followTeam':{const key=teamKey(d.teamName,d.sport);toggle('teamFollows',x=>x.team_key===key,{team_key:key,team_name:d.teamName,sport:d.sport,created_at:nowIso()},d.enabled===true);return {ok:true,team_key:key};}
  case 'followMunicipality':return toggle('municipalityFollows',x=>x.municipality===d.municipality,{municipality:d.municipality,created_at:nowIso()},d.enabled===true);
 }
 // Hearts and plans: add/remove, plan/unplan, visit/unvisit (ACTIONS of /api/account).
 const list=/plan/i.test(d.action)?'plans':/visit/i.test(d.action)?'visits':/^(add|remove)$/.test(d.action)?'favorites':'';
 if(!list||!d.eventId)refuse(NO);
 a[list]=a[list].filter(x=>x!==d.eventId);
 if(!/^(remove|un)/i.test(d.action))a[list].push(d.eventId);
 return {ok:true};
}
function registries(db,d){
 if(d.action==='list')return {registries:db.registries,profile:db.profile,email:'Testa konts'};
 if(d.action==='profile'){db.profile={display_name:text(d.display_name,100)};return {profile:db.profile};}
 return refuse('Testa kontā sarakstus kopīgošanai neveido.');
}

// The training register: a trial that exists only here. There is no real route behind it.
function trainingRegister(db,d){
 const org=db.organizations.find(o=>o.id===d.organization_id)||(!d.organization_id&&db.organizations[0])||refuse('Rīkotājs nav atrasts.',404);
 const all=db.registers||={},today=rigaDate(),made={newId:newId(),today};
 const register=all[org.id]||emptyRegister();
 try{
  all[org.id]={get:()=>register,saveGroup:()=>saveGroup(register,d.id,d.group,made),deleteGroup:()=>removeGroup(register,d.id),
   saveMember:()=>saveMember(register,d.id,d.member,made),deleteMember:()=>removeMember(register,d.id),
   mark:()=>[].concat(d.marks||[]).reduce((r,m)=>setMark(r,m,today),register)}[d.action]?.()||refuse(NO);
 }catch(error){refuse(error.message);}
 return {organization:{id:org.id,name:org.name},register:all[org.id]};
}

const ROUTES={'/api/organizer':organizer,'/api/tournaments':tournaments,'/api/venue-schedule':venueSchedule,'/api/account':account,'/api/registries':registries,'/api/training-register':trainingRegister};
const FIXED={'/api/event-image':[400,{error:'Testa kontā attēlus neaugšupielādē. Noņem attēlu un saglabā vēlreiz.'}],'/api/organization-logo':[400,{error:'Testa kontā attēlus neaugšupielādē.'}],
 '/api/admin/session':[200,{valid:false}]};

export function freshDb(today=rigaDate()){return demoSeed(today);}
// {status, body}, or null for a tournament link that is not from the test account.
export function answerDemo(storage,url,method,body){
 const state=readDemo(storage),today=rigaDate();
 const db=state?.day===today&&state.db?.organizations?state.db:freshDb(today);
 if(method==='GET'){
  const kind=url.searchParams.has('share')?'share':'scorer',found=demoTournamentByLink(db,kind,url.searchParams.get(kind));
  return found?{status:200,body:{tournament:found}}:null;
 }
 if(FIXED[url.pathname]){const [status,answer]=FIXED[url.pathname];return {status,body:answer};}
 const route=ROUTES[url.pathname];
 if(!route)return {status:400,body:{error:NO}};
 let data;try{data=JSON.parse(body||'{}');}catch{return {status:400,body:{error:NO}};}
 try{
  const result=JSON.parse(JSON.stringify(route(db,data)));
  try{writeDemo(storage,{...state,day:today,db});}catch{return {status:400,body:{error:'Pārlūks vairs nevar saglabāt testa ierakstus. Sāc testa kontu no jauna.'}};}
  return {status:200,body:result};
 }catch(error){
  if(error instanceof Refusal)return {status:error.status,body:{error:error.message,field:error.field}};
  return {status:400,body:{error:NO}};
 }
}
