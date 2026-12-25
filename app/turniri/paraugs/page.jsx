import {pageMeta} from '../../../lib/page-meta.js';
import {NOINDEX} from '../../../lib/seo.js';
import {StepLink} from '../../components/step-link.jsx';
import {GameRow,GroupTables,Schedule,contextOf,gameMoments,nowBlock} from '../tournament-views.jsx';
import {DEMO_NOW,demoTournament} from '../../../lib/tournament-demo.js';
import '../../components/door-page.css';

// The sample tournament: what players and spectators see, with invented teams and results.
// Static, without the database; the address is taken before /turniri/[token].
const TITLE='Turnīra paraugs';
export const dynamic='force-static';
export const metadata={title:TITLE,robots:NOINDEX,...pageMeta('/turniri/paraugs',{title:TITLE})};

export default function TournamentSample(){
 const data=demoTournament(),ctx=contextOf(data),moments=gameMoments(data,DEMO_NOW),now=nowBlock(data,moments);
 return <article className="tn-page door-sample">
  <header>
   <p><small className="door-badge">Paraugs</small> Basketbols 3x3 · Grupas un izslēgšana</p>
   <h1>{data.title}</h1>
   <p>Tā tavu turnīru redz spēlētāji un skatītāji. Komandas un rezultāti ir izdomāti.</p>
   <StepLink className="button primary" href="/registre-turnira" name="door_start" params={{door:'turniri',action:'create'}}>Izveidot turnīru</StepLink>
  </header>
  <section className="tn-now" aria-labelledby="sample-now"><h2 id="sample-now">Notiek tagad</h2>
   <ul className="tn-now-list">{now.live.map(g=><GameRow key={g.no} game={g} ctx={ctx} moment={moments[g.no]}/>)}</ul>
  </section>
  <section aria-labelledby="sample-tables"><h2 id="sample-tables">Tabulas</h2><GroupTables data={data}/></section>
  <section aria-labelledby="sample-games"><h2 id="sample-games">Grafiks</h2><Schedule data={data} moments={moments}/></section>
 </article>;
}
