import {addIsoDays} from '../event-date.js';
import {REASONS,NO_WORD,markKey,runsOn} from '../training-register.js';
import {weekStart} from '../venue-schedule.js';

// The register the test account starts with: ten weeks of an invented sports club. The marks
// are not random noise: each goal on the page ("Mērķi") has something to be found here.
//   Kārlis Z.   has stopped coming, without a word       -> who is dropping out
//   U14         comes less on Fridays: school and games  -> which time does not suit
//   Anna D.     tries harder and harder                  -> who is getting better
//   Lielā zāle  is used by two groups                    -> how full the halls are
//   the latest training is not marked yet                -> marking takes a moment
export const WEEKS=10;
const HALL='Paraugu sporta nams, Parauga iela 1';
const GROUPS=[
 {id:'g1',name:'Basketbols U12',place:HALL,hall:'Lielā zāle',description:'Pamati un spēle. Līdzi maiņas apavi un ūdens.',coach:'Mārtiņš P.',days:[1,3],from:'16:00',to:'17:30'},
 {id:'g2',name:'Basketbols U14',place:'Paraugu skola, Parauga iela 12',hall:'Skolas zāle',description:'Komandas treniņš pirms spēlēm.',coach:'Mārtiņš P.',days:[2,5],from:'16:30',to:'18:00'},
 {id:'g3',name:'Vingrošana iesācējiem',place:HALL,hall:'Mazā zāle',description:'Mierīgs temps, jebkuram vecumam. Paklājiņi uz vietas.',coach:'Ilze R.',days:[1,3],from:'18:00',to:'19:00'},
 {id:'g4',name:'Volejbols pieaugušajiem',place:HALL,hall:'Lielā zāle',description:'Divas komandas, spēlējam visu laiku.',coach:'Ilze R.',days:[2,6],from:'19:00',to:'20:30'}
];
const PEOPLE={
 g1:[['Elza K.',11],['Roberts V.',11],['Marta L.',10],['Gustavs B.',11],['Emīlija S.',10],['Kārlis Z.',11],['Anna D.',11],['Oskars M.',10]],
 g2:[['Rihards A.',13],['Paula J.',13],['Tomass K.',12],['Līva E.',13],['Markuss O.',12],['Sofija N.',13],['Dāvis G.',13]],
 g3:[['Inese T.',42],['Andra Š.',47],['Juris F.',58],['Zane C.',35],['Vija H.',61],['Baiba U.',38]],
 g4:[['Edgars L.',36],['Laura P.',33],['Normunds I.',44],['Kristīne Ž.',31],['Artūrs R.',39],['Dace M.',37],['Raitis B.',34]]
};
const NOTES=['Labi palīdzēja jaunākajiem.','Šodien klusāks nekā parasti.','Metiens kļūst stabilāks.','Jāatgādina par apaviem.'];
// The same "chance" every time, so the sample does not change between two openings.
function chance(key){
 let x=2166136261;for(const c of key)x=Math.imul(x^c.charCodeAt(0),16777619);
 x^=x>>>15;x=Math.imul(x,2246822507);return ((x^x>>>13)>>>0)/4294967296;
}
const pick=(list,key)=>list[Math.floor(chance(key)*list.length)];
const limit=n=>Math.max(1,Math.min(5,Math.round(n)));

function sampleMark(member,group,dates,i){
 const key=member.id+dates[i],left=dates.length-i; // 1 = the group's latest marked training
 if(member.name==='Kārlis Z.'&&left<=3)return {status:'away',reason:NO_WORD,effort:0,note:left===3?'Neatnāca un nepieteica.':''};
 const friday=group.id==='g2'&&new Date(dates[i]+'T12:00:00Z').getUTCDay()===5;
 // Everybody else came to the latest two, so only one person stands out.
 const missing=left<=2&&!friday?0:friday?.42:.06+chance('m'+member.id)*.14;
 const roll=chance(key);
 if(roll<missing)return {status:'away',reason:friday?pick(['Skola vai darbs','Sacensības','Skola vai darbs'],'w'+key):pick(REASONS,'w'+key),effort:0,note:''};
 const usual=member.name==='Anna D.'?2+3*(i/Math.max(1,dates.length-1))**2:3.3+chance('a'+member.id)*1.2+(chance('b'+key)-.5)*1.2;
 return {status:roll<missing+.08?'late':'here',reason:'',effort:limit(usual),note:chance('c'+key)<.03?pick(NOTES,'t'+key):''};
}
export function demoRegister(today){
 const start=addIsoDays(weekStart(today),-7*WEEKS),year=Number(today.slice(0,4));
 const groups=GROUPS.map((g,i)=>({...g,colour:i,start}));
 const members=groups.flatMap(g=>PEOPLE[g.id].map(([name,age],i)=>({id:g.id+'m'+i,name,birth_year:year-age,contact:'',note:name==='Elza K.'?'Uz treniņu nāk kopā ar brāli.':'',groups:[g.id]})));
 const past=[];for(let d=start;d<=today;d=addIsoDays(d,1))past.push(d);
 // The latest training of the club waits to be marked.
 const latest=[...past].reverse().find(d=>groups.some(g=>runsOn(g,d)));
 const marks={};
 for(const g of groups){
  const dates=past.filter(d=>runsOn(g,d)&&d!==latest);
  dates.forEach((date,i)=>{for(const m of members.filter(m=>m.groups.includes(g.id)))marks[markKey(g.id,date,m.id)]=sampleMark(m,g,dates,i);});
 }
 return {groups,members,marks};
}
