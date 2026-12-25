import {pageMeta} from '../../lib/page-meta.js';
import DoorPage,{DoorActions,DoorSection,PlateHead} from '../components/door-page.jsx';
import FormatDiagram from './format-diagrams.jsx';
import UpcomingTournaments from './upcoming.jsx';
import {GameRow,GroupTable,contextOf,gameMoments,nowBlock} from './tournament-views.jsx';
import {DEMO_NOW,demoTournament} from '../../lib/tournament-demo.js';

const TITLE='Turnīra grafiks un tabulas';
const DESCRIPTION='Izveido turnīru: ieraksti komandas, un spēļu grafiks sastādās pats. Tabulas un rezultāti visiem telefonā, lapas drukai un saite katram laukuma sekretāram.';
export const dynamic='force-static';
export const metadata={title:TITLE,description:DESCRIPTION,...pageMeta('/turniri',{title:TITLE,description:DESCRIPTION})};

const FORMAT_CARDS=[
 ['round_robin','Grupu turnīrs','Visi pret visiem grupā. Bez papildu spēlēm.'],
 ['groups_places','Grupa un spēles par vietām','Katra komanda iegūst savu vietu.'],
 ['groups_final','Grupas un finālgrupa','Labākās spēlē jaunā, jauktā grupā.'],
 ['groups_knockout','Grupas un izslēgšana','Pēc grupām pusfināls un fināls.'],
 ['knockout','Tikai izslēgšana','Zaudētājs izstājas. Īsākais formāts.'],
 ['custom','Veidot pašam','Pēc grupām saliec posmus pats.']
];
const DAY_STEPS=[
 ['Pirms spēlēm','Izdrukā grafiku A4 lapās un pieliec pie sienas. QR kods uz tām atver rezultātus.'],
 ['Spēļu laikā','Katram laukuma sekretāram ir sava saite. Rezultātu viņš ievada savā telefonā, bez konta.'],
 ['Pēc fināla','Tabulas un vietas paliek tajā pašā saitē. Bērnu turnīriem rezultātus publiski nerādām.']
];

export default function TournamentsDoor(){
 const data=demoTournament(),ctx=contextOf(data),moments=gameMoments(data,DEMO_NOW),now=nowBlock(data,moments);
 return <DoorPage door="turniri" eyebrow="Turnīriem" title={['Tavs turnīrs','visiem telefonā']}
  lead="Ieraksti komandas, un spēļu grafiks sastādās pats. Tabulas mainās, tiklīdz ievadi rezultātu."
  actions={<DoorActions door="turniri" href="/registre-turnira" label="Izveidot turnīru" secondHref="/turniri/paraugs" secondLabel="Apskatīt paraugu"/>}
  note="Sāc bez konta. To prasīsim, kad gribēsi turnīru saglabāt."
  plate={<div className="tn-page door-tournament">
   <PlateHead title={data.title} text="Basketbols 3x3 · 8 komandas"/>
   <h2>Notiek tagad</h2>
   <ul className="tn-now-list">{now.live.map(g=><GameRow key={g.no} game={g} ctx={ctx} moment={moments[g.no]}/>)}</ul>
   <GroupTable data={{...data,format:'round_robin'}} group="B"/>
  </div>}>
  <DoorSection title="Izvēlies, kā spēlēsiet" text="Basketbols 3x3 un 5x5, futbols, florbols, volejbols, hokejs, handbols vai cita spēle.">
   <ul className="door-formats">{FORMAT_CARDS.map(([format,name,text])=><li key={format}><FormatDiagram format={format} width={138}/><strong>{name}</strong><span>{text}</span></li>)}</ul>
  </DoorSection>
  <DoorSection title="Turnīra dienā">
   <ol className="door-steps">{DAY_STEPS.map(([name,text],i)=><li key={name}><b aria-hidden="true">{i+1}</b><div><strong>{name}</strong><span>{text}</span></div></li>)}</ol>
  </DoorSection>
  <UpcomingTournaments/>
 </DoorPage>;
}
