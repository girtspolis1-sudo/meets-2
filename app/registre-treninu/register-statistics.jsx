'use client';
import {NO_WORD,SORTS,STATUS_LABEL,attention,journal,journalTable,markOf,membersOf,statistics} from '../../lib/training-register.js';
import {DAY_NAMES} from '../../lib/venue-schedule.js';
import {addIsoDays} from '../../lib/event-date.js';
import {GroupChips,Percent,effortText} from './register-members.jsx';

const short=iso=>Number(iso.slice(8,10))+'.'+iso.slice(5,7)+'.';
const TREND={up:'attieksme aug',down:'attieksme krīt'};
function Journal({register,group,range,onSay}){
 const dates=group?journal(register,group,range):[],shown=dates.slice(-14);
 async function copy(){try{await navigator.clipboard.writeText(journalTable(register,group,range));onSay('Tabula nokopēta. Ielīmē to Excel vai Google Sheets.');}catch{onSay('Pārlūks neļauj kopēt.');}}
 return <section className="trn-card" aria-labelledby="trn-journal"><div className="trn-cardhead"><h3 id="trn-journal">Žurnāls</h3>{dates.length>0&&<button type="button" className="vse-link" onClick={copy}>Kopēt tabulu</button>}</div>
  {!group?<p className="trn-foottext">Izvēlies vienu grupu, lai redzētu žurnālu pa datumiem.</p>:<>
  <div className="trn-tablescroll" tabIndex={0} role="region" aria-label="Žurnāls pa datumiem"><table className="trn-journal"><thead><tr><th scope="col">Dalībnieks</th>{shown.map(d=><th scope="col" key={d}>{short(d)}</th>)}</tr></thead>
   <tbody>{membersOf(register,group).map(m=><tr key={m.id}><th scope="row">{m.name}</th>{shown.map(d=>{const x=markOf(register,group,d,m.id),words=[STATUS_LABEL[x.status]||'Nav atzīmēts',x.effort&&'attieksme '+x.effort,x.reason,x.note].filter(Boolean).join(', ');
    return <td key={d}><span data-status={x.status} title={words}><span aria-hidden="true">{x.status==='away'?'N':x.status==='late'?'K'+(x.effort||''):x.status?x.effort||'B':'·'}</span><span className="sr-only">{words}</span></span></td>;})}</tr>)}</tbody></table></div>
  <p className="trn-foottext">Cipars ir attieksme no 1 līdz 5, B bija, K kavēja, N nebija.{dates.length>shown.length?' Šeit ir pēdējie '+shown.length+' treniņi, kopētajā tabulā visi '+dates.length+'.':''}</p></>}</section>;
}
export default function RegisterStatistics({register,today,filter,onFilter,onMember,onSay}){
 const {group,period,sort}=filter,range={from:period==='30'?addIsoDays(today,-30):'',to:today};
 const s=statistics(register,{group,...range,sort}),reasons=Object.entries(s.reasons).sort((a,b)=>b[1]-a[1]),most=reasons[0]?.[1]||1;
 return <><div className="trn-bar"><h2>Statistika</h2><div className="vse-chips" role="group" aria-label="Periods">{[['30','30 dienas'],['all','Visa sezona']].map(([key,label])=><button key={key} type="button" aria-pressed={period===key} onClick={()=>onFilter({period:key})}>{label}</button>)}</div></div>
  <GroupChips register={register} value={group} onChange={next=>onFilter({group:next})}/>
  {!s.total?<p className="trn-card trn-none">Šajā periodā vēl nav atzīmju.</p>:<>
  <dl className="trn-card trn-numbers"><div><dt>Apmeklējums</dt><dd>{s.percent}{'\u00a0%'}</dd></div><div><dt>Kavēja</dt><dd>{s.late}</dd></div><div><dt>Nebija bez ziņas</dt><dd>{s.reasons[NO_WORD]||0}</dd></div><div><dt>Vidējā attieksme</dt><dd>{effortText(s.effort)}</dd></div></dl>
  <div className="trn-pair">
   <section className="trn-card trn-box" aria-labelledby="trn-weeks"><h3 id="trn-weeks">Apmeklējums pa nedēļām, %</h3><ol className="trn-weeks">{s.weeks.slice(-8).map(w=><li key={w.week} className={w.percent<70?'is-low':undefined}><b>{w.percent}</b><i style={{height:Math.max(4,w.percent)}}/><small>{short(w.week)}</small></li>)}</ol></section>
   <section className="trn-card trn-box" aria-labelledby="trn-reasons"><h3 id="trn-reasons">Kāpēc nebija</h3>{reasons.length?<ul className="trn-bars">{reasons.map(([label,n])=><li key={label}><span>{label}</span><i className={'trn-track'+(label===NO_WORD?' is-bad':'')}><i style={{width:n/most*100+'%'}}/></i><b>{n}</b></li>)}</ul>:<p className="trn-foottext">Visi bija visos treniņos.</p>}</section>
  </div>
  <section className="trn-card trn-box" aria-labelledby="trn-slots"><h3 id="trn-slots">Apmeklējums pa grupām un dienām</h3><ul className="trn-bars is-slots">{s.slots.map(x=><li key={x.group.id+x.day}><span>{x.group.name}<small>{DAY_NAMES[x.day]}</small></span><i className={'trn-track'+(x.percent<70?' is-bad':'')}><i style={{width:x.percent+'%'}}/></i><b>{x.percent}{'\u00a0%'}</b></li>)}</ul></section>
  <section className="trn-card" aria-labelledby="trn-rank"><div className="trn-cardhead"><h3 id="trn-rank">Reitings</h3><div className="vse-chips is-small" role="group" aria-label="Kārtot pēc">{SORTS.map(([key,label])=><button key={key} type="button" aria-pressed={sort===key} onClick={()=>onFilter({sort:key})}>{label}</button>)}</div></div>
   <ul className="trn-list">{s.rows.map(({member,stats})=>{const flag=attention(stats);return <li key={member.id}><button type="button" className="trn-row is-rank" onClick={()=>onMember(member.id)}>
    <span><strong>{member.name}</strong>{flag?<em className="is-bad">{flag}</em>:stats.trend&&<em className={stats.trend==='up'?'is-good':undefined}>{TREND[stats.trend]}</em>}</span><Percent value={stats.percent}/><span><small>Attieksme <b>{effortText(stats.effort)}</b></small></span><span><small>{STATUS_LABEL[stats.last[0].status]}, {short(stats.last[0].date)}</small></span></button></li>;})}</ul>
   <p className="trn-foottext">Apmeklējums ir «bija» un «kavēja» pret visiem atzīmētajiem treniņiem. Attieksme ir vidējais no treniņiem, kuros dalībnieks bija.</p></section>
  <Journal register={register} group={group} range={range} onSay={onSay}/></>}
 </>;
}
