import EventLinkList from '../../components/event-link-list.jsx';

// The games the sports pages put first (lib/sport-highlight.js, design 24.12.2026):
// Latvia's national team under the flag, then the finals and semi-finals. Nothing when
// there are none, so a quiet week looks as before.
export default function SportHighlights({highlights,idPrefix='sport'}){
 const latvia=highlights?.latvia||[],finals=highlights?.finals||[];
 if(!latvia.length&&!finals.length)return null;
 return <>
  {latvia.length>0&&<section className="sport-section sport-highlight is-national" aria-labelledby={idPrefix+'-national-title'}>
   <h2 id={idPrefix+'-national-title'}><span className="lv-flag" aria-hidden="true"/>Latvijas izlase</h2>
   <EventLinkList events={latvia}/>
  </section>}
  {finals.length>0&&<section className="sport-section sport-highlight is-finals" aria-labelledby={idPrefix+'-finals-title'}>
   <h2 id={idPrefix+'-finals-title'}>Fināli un pusfināli</h2>
   <EventLinkList events={finals}/>
  </section>}
 </>;
}
