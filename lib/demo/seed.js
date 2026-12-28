import {buildGames,schedule,snakeGroups} from '../tournament.js';
import {demoTournament} from '../tournament-demo.js';
import {DEMO_SCHEDULE} from '../venue-demo.js';
import {DEMO_USER} from './state.js';
import {demoRegister} from './training-seed.js';

// What the test account starts with: something of each kind, in every state an organizer
// meets. All names are invented. Dates are counted from today, so nothing is ever in the past
// by accident.
const id=n=>'de300000-0000-4000-8000-'+String(n).padStart(12,'0');
export const DEMO_ORG=id(100),DEMO_VENUE=id(201),DEMO_TOURNAMENT=id(301);
const plus=(iso,days)=>new Date(Date.parse(iso+'T12:00:00Z')+days*864e5).toISOString().slice(0,10);
// The next given weekday (6 = Saturday), at least `from` days ahead.
function weekday(today,day,from=1){let d=from;while(new Date(Date.parse(plus(today,d)+'T12:00:00Z')).getUTCDay()!==day%7)d++;return plus(today,d);}

function event(n,fields){
 return {id:id(400+n),organization_id:DEMO_ORG,venue_id:DEMO_VENUE,title:'',date_from:null,date_to:null,time_from:null,time_to:null,status:'draft',visibility:'public',share_token:id(500+n),
  venue_name:'Paraugu kultūras nams',address:'Parauga iela 1, Paraugciems',category:'Mūzika un dejas',description:'',price_status:'unknown',price_min:null,price_max:null,attendance_mode:'in_person',online_url:null,
  cover_image_path:null,recurrence_slots:[],admin_note:'',review_reason:null,reviewed_at:null,latitude:56.9496,longitude:24.1052,schedule_kind:'once',recurrence_note:'',event_id:null,
  created_at:'2026-12-01T10:00:00Z',updated_at:'2026-12-01T10:00:00Z',...fields};
}
// A small finished tournament: every game has a result.
function finished(play_date){
 const settings={courts:['1'],start:'11:00',slot:30,rest:0,blocks:[],third:true,advance:1,rest_places:false};
 const teams=snakeGroups(['Zaļie','Zilie','Dzeltenie','Baltie'].map((name,i)=>({key:'t'+(i+1),name,coach:'',seed:i+1})),1);
 const scores=[[3,1],[2,0],[1,2],[4,2],[0,1],[3,2]];
 const games=schedule(buildGames('round_robin',teams,settings),teams,settings,{tries:40,seed:3}).map((g,i)=>({...g,home_score:scores[i%6][0],away_score:scores[i%6][1]}));
 return {id:id(303),organization_id:DEMO_ORG,submission_id:null,title:'Pagalma futbola kauss',sport:'football',format:'round_robin',play_date,venue:'Paraugu stadions',youth:false,status:'published',share_token:id(603),settings,teams,games,scorers:[]};
}
export function demoSeed(today){
 const live=demoTournament(),youthTeams=snakeGroups(['Lācēni','Zaķēni','Vilcēni','Lapsēni','Eži','Bebri'].map((name,i)=>({key:'t'+(i+1),name,coach:'',seed:i+1})),2);
 const youthSettings={courts:['A','B'],start:'10:00',slot:15,rest:15,blocks:[],third:true,advance:2,rest_places:true};
 return {
  organizations:[{id:DEMO_ORG,name:'Paraugu kultūras nams',kind:'organizer',owner_id:DEMO_USER,role:'owner',description:'Izdomāts rīkotājs testa kontam.',image_url:null,public_email:null,public_phone:null,public_url:null,
   social_links:[],is_public:true,slug:'paraugu-kulturas-nams',trusted:false,address:'Parauga iela 1, Paraugciems',address_public:true,contacts:[],contacts_public:false,created_at:'2026-12-01T10:00:00Z',updated_at:'2026-12-01T10:00:00Z'}],
  venues:[{id:DEMO_VENUE,organization_id:DEMO_ORG,name:'Paraugu kultūras nams',address:'Parauga iela 1, Paraugciems',latitude:56.9496,longitude:24.1052,directions:'',description:'',is_public:true,created_at:'2026-12-01T10:00:00Z'}],
  venueLinks:[{organization_id:DEMO_ORG,venue_id:DEMO_VENUE,relation_type:'managed',created_at:'2026-12-01T10:00:00Z'}],
  submissions:[
   event(1,{title:'Ziemas koncerts',status:'published',date_from:weekday(today,6),time_from:'18:00',time_to:'20:00',description:'Koris, pūtēju orķestris un silta tēja pēc koncerta.',price_status:'paid',price_min:5,price_max:5}),
   event(2,{title:'Leļļu izrāde bērniem',status:'pending_review',category:'Teātris un kino',date_from:weekday(today,0),time_from:'12:00',price_status:'free'}),
   event(3,{title:'Galda spēļu vakars',status:'rejected',category:'Cits',date_from:weekday(today,5,3),time_from:'19:00',admin_note:'Lūdzu, pieraksti, vai jāpiesakās iepriekš.'}),
   event(4,{title:'Amatnieku tirdziņš',status:'draft',category:'Tirdziņi',date_from:weekday(today,6,9),time_from:'10:00'}),
   event(5,{title:'Biedru vakars',status:'private',visibility:'private',category:'Cits',date_from:weekday(today,4,4),time_from:'18:30'})
  ],
  team:[{user_id:DEMO_USER,email:'Testa konts',role:'owner',item_kind:null,item_id:null,item_title:null},
   {user_id:id(701),email:'kolege@paraugs.example',role:'editor',item_kind:null,item_id:null,item_title:null},
   {user_id:id(702),email:'treneris@paraugs.example',role:'contributor',item_kind:'tournament',item_id:DEMO_TOURNAMENT,item_title:'Ziemas kauss'}],
  claims:[],
  tournaments:[
   {...live,id:DEMO_TOURNAMENT,organization_id:DEMO_ORG,submission_id:null,play_date:today,status:'published',share_token:id(601),teams:live.teams,games:live.games,
    scorers:[{court:'1',token:id(611)},{court:'2',token:id(612)}]},
   {id:id(302),organization_id:DEMO_ORG,submission_id:null,title:'Mazo kauss',sport:'floorball',format:'groups_places',play_date:weekday(today,6,5),venue:'Paraugu sporta zāle',youth:true,status:'draft',share_token:id(602),
    settings:youthSettings,teams:youthTeams,games:schedule(buildGames('groups_places',youthTeams,youthSettings),youthTeams,youthSettings,{tries:40,seed:5}),scorers:[]},
   finished(plus(today,-7))
  ],
  registers:{[DEMO_ORG]:demoRegister(today)},
  schedules:{[DEMO_VENUE]:{draft:DEMO_SCHEDULE,revision:1,published_revision:1,published_at:'2026-12-01T10:00:00Z'}},
  account:{favorites:[],plans:[],visits:[],interests:[],reminders:[],follows:[],locationFollows:[],teamFollows:[],municipalityFollows:[]},
  profile:{display_name:''},registries:[],next:1000
 };
}
