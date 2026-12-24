import {CALENDAR_ROWS} from '../../lib/event-calendar.js';

// The calendar's outline while the catalogue loads (prompt_ux_audita_labojumi.md, 5.1).
// The server draws it with the calendar's own classes and the same rows (head, nine
// themes, Kopā), so the calendar takes its place without moving the page. It has no
// dates, numbers or words, so the page's HTML does not change from day to day.
// children: the server's list of the nearest events (links stay in the HTML) in the
// place of the chosen day's list.
//
// The outline follows the screen width with CSS (event-calendar.css), as the calendar
// does with useLayout: a week on a phone, two weeks with Kopā on a middle screen, the
// week beside the list on a wide one. When the address asks for the list or the table
// (?view=list, ?period=…), the small script hides the outline before the first paint;
// the catalogue does the same after a move inside the site (is-list).
const DAYS=14;
const LIST_VIEW="(function(s){try{var p=new URLSearchParams(location.search),v=p.get('view');"+
 "if(v==='list'||v==='cards'||v==='table'||(!v&&p.get('period')))s.parentNode.classList.add('is-list')}catch(e){}})(document.currentScript)";

const NO_SCRIPT='.event-calendar.is-skeleton>.event-calendar-board,.event-calendar.is-skeleton .event-calendar-choice,.event-calendar.is-skeleton .cal-sk-topics,.event-calendar.is-skeleton .cal-sk-long{display:none}'+
 '.event-calendar.is-skeleton{grid-template-columns:minmax(0,1fr)}';

export default function CalendarSkeleton({children}){
 const days=Array.from({length:DAYS},(_,i)=>i);
 const mid=i=>i>=7?' cal-sk-mid':'';
 return <section className="event-calendar is-skeleton" aria-busy="true" suppressHydrationWarning>
  <script dangerouslySetInnerHTML={{__html:LIST_VIEW}}/>
  {/* Without JavaScript the calendar never comes: only the list. */}
  <noscript><style>{NO_SCRIPT}</style></noscript>
  <div className="event-calendar-board" aria-hidden="true">
   <div className="event-calendar-nav"><span className="event-calendar-step"/><strong><i className="cal-sk-bar"/></strong><span className="event-calendar-step"/></div>
   <div className="event-calendar-scroll">
    <div className="event-calendar-grid">
     <span className="event-calendar-corner"/>
     {days.map(i=><span key={'d'+i} className={'event-calendar-day'+mid(i)}><small>{'\u00a0'}</small><b>{'\u00a0'}</b></span>)}
     <span className="event-calendar-sum cal-sk-mid"/>
     {CALENDAR_ROWS.map((_,row)=>[
      <span key={'r'+row} className="event-calendar-row"><i className="cal-sk-bar"/></span>,
      ...days.map(i=><span key={'c'+row+'-'+i} className={'event-calendar-cell heat-0'+mid(i)}/>),
      <span key={'s'+row} className="event-calendar-sum cal-sk-mid"/>
     ])}
     <span className="event-calendar-row is-total"><i className="cal-sk-bar"/></span>
     {days.map(i=><span key={'t'+i} className={'event-calendar-total'+mid(i)}/>)}
     <span className="event-calendar-sum cal-sk-mid"/>
    </div>
   </div>
   <div className="event-calendar-scale"><span>{'\u00a0'}</span></div>
  </div>
  <div className="event-calendar-results">
   <div className="event-calendar-choice" aria-hidden="true"><div><h2><i className="cal-sk-bar"/></h2><p><i className="cal-sk-bar is-short"/></p></div>
    <div className="event-calendar-chips cal-sk-chips"><i/></div></div>
   <div className="cal-sk-topics" aria-hidden="true"><i/><i/><i/><i/></div>
   <i className="cal-sk-long" aria-hidden="true"/>
   {children}
  </div>
 </section>;
}
