'use client';
import {useState} from 'react';
import Icon from '../components/line-icon.jsx';
import {attention,nextToMark,occupancy,statistics} from '../../lib/training-register.js';
import {DAY_NAMES,dateLabel,weekStart} from '../../lib/venue-schedule.js';
import {addIsoDays} from '../../lib/event-date.js';

// What the register is for, each goal with the answer the data gives now and the place where
// it is found. Read from the data, so it stays true after the visitor's own changes.
function goals(register,today){
 const next=nextToMark(register,today),all=statistics(register),month=statistics(register,{from:addIsoDays(today,-30)});
 const lost=month.rows.filter(r=>r.stats.missed>=2).sort((a,b)=>b.stats.missed-a.stats.missed)[0];
 const better=all.rows.filter(r=>r.stats.trend==='up')[0];
 const gap=register.groups.map(g=>all.slots.filter(s=>s.group.id===g.id)).filter(l=>l.length>1).map(l=>{const s=[...l].sort((a,b)=>a.percent-b.percent);return {low:s[0],high:s.at(-1)};}).sort((a,b)=>(b.high.percent-b.low.percent)-(a.high.percent-a.low.percent))[0];
 const halls=occupancy(register,weekStart(today)).sort((a,b)=>b.minutes-a.minutes),hours=n=>String(Math.round(n/6)/10).replace('.',',')+'\u00a0h';
 return [
  {key:'mark',icon:'check',title:'Atzīmēt treniņu pāris pieskārienos',now:next?'«'+next.group.name+'», '+dateLabel(next.date)+', vēl nav atzīmēts.':'Visi pēdējo nedēļu treniņi ir atzīmēti.',action:next?'Atzīmēt':'Atvērt kalendāru',run:h=>next?h.onTraining(next.group.id,next.date):h.onGo('calendar')},
  {key:'lost',icon:'user',title:'Laikus pamanīt, kurš pazūd',now:lost?lost.member.name+' '+attention(lost.stats)+'.':'Pēdējā mēnesī neviens nav izlaidis divus treniņus pēc kārtas.',action:lost?'Skatīt vēsturi':'Skatīt reitingu',run:h=>lost?h.onMember(lost.member.id):h.onGo('statistics')},
  {key:'why',icon:'calendar',title:'Saprast, kurš laiks neder un kāpēc',now:gap?'«'+gap.low.group.name+'»: '+DAY_NAMES[gap.low.day].toLowerCase()+' apmeklējums '+gap.low.percent+'\u00a0%, '+DAY_NAMES[gap.high.day].toLowerCase()+' '+gap.high.percent+'\u00a0%.':'Vēl par maz atzīmju, lai salīdzinātu dienas.',action:'Skatīt iemeslus',run:h=>h.onGo('statistics',{group:gap?.low.group.id||'',period:'all'})},
  {key:'better',icon:'spark',title:'Redzēt, kurš cenšas arvien vairāk',now:better?better.member.name+': attieksme pēdējos treniņos ir augusi.':'Pēdējos treniņos attieksme nav manāmi mainījusies.',action:better?'Skatīt dalībnieku':'Skatīt reitingu',run:h=>better?h.onMember(better.member.id):h.onGo('statistics',{sort:'effort'})},
  {key:'halls',icon:'grid',title:'Zināt, cik aizņemti ir objekti',now:halls.length?halls[0].hall+' šonedēļ aizņemta '+hours(halls[0].minutes)+'.':'Vēl nav nevienas grupas.',action:'Skatīt noslodzi',run:h=>h.onHalls()}
 ];
}
export default function RegisterGoals({register,today,...handlers}){
 const [list]=useState(()=>goals(register,today));
 return <section className="trn-goals" aria-labelledby="trn-goals-title">
  <h2 id="trn-goals-title">Ko reģistrs palīdz sasniegt</h2>
  <p>Paraugā ir izdomāts sporta klubs ar grupām, dalībniekiem un desmit nedēļu atzīmēm. Izej cauri pieciem mērķiem un spried, kuri no tiem ir vajadzīgi tev.</p>
  <ol>{list.map(g=><li key={g.key}><span className="trn-goal-icon"><Icon name={g.icon} size={22}/></span><div><h3>{g.title}</h3><p>{g.now}</p></div>
   <button type="button" className="button" onClick={()=>g.run(handlers)}>{g.action}</button></li>)}</ol>
 </section>;
}
