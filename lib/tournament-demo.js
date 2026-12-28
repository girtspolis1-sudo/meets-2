import {buildGames,schedule,snakeGroups,toMin} from './tournament.js';

// The sample tournament: the picture on /turniri and the page /turniri/paraugs. Made with the
// same rules as a real one, stopped in the middle of the day (11:20), so there are results, games on
// the courts and games to come. Never read from or written to the database.
const NAMES=['Ozoli','Bērzi','Liepas','Kļavas','Priedes','Egles','Oši','Vītoli'];
const SCORES=[[21,15],[14,17],[19,12],[21,13],[16,18],[20,11],[15,21],[18,16],[13,17],[21,19]];
export const DEMO_NOW={date:'2027-01-16',minutes:11*60+20};

function build(){
 const settings={courts:['1','2'],start:'10:00',slot:15,rest:15,gap:0,blocks:[],advance:2,third:true,rest_places:false};
 const teams=snakeGroups(NAMES.map((name,i)=>({key:'t'+(i+1),name,coach:'',seed:i+1})),2);
 let played=0;
 const games=schedule(buildGames('groups_knockout',teams,settings),teams,settings).map(g=>{
  if(toMin(g.starts_at)+settings.slot>DEMO_NOW.minutes)return g;
  const [home_score,away_score]=SCORES[played++%SCORES.length];
  return {...g,home_score,away_score};
 });
 return {title:'Ziemas kauss',sport:'basket3x3',format:'groups_knockout',play_date:DEMO_NOW.date,venue:'Sporta zāle',youth:false,settings,teams,games};
}
let demo=null;
export function demoTournament(){return demo??=build();}
