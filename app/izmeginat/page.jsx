import {pageMeta} from '../../lib/page-meta.js';
import {NOINDEX} from '../../lib/seo.js';
import DemoStart from './demo-start.jsx';

const TITLE='Testa konts',DESCRIPTION='Izmēģini turnīru, pasākumu, nodarbību grafiku un treniņu reģistru ar gataviem paraugiem. Bez paroles, un naktī viss izdzēšas.';
export const dynamic='force-static';
export const metadata={title:TITLE,description:DESCRIPTION,robots:NOINDEX,...pageMeta('/izmeginat',{title:TITLE,description:DESCRIPTION})};

export default function DemoPage(){
 return <article className="demo-page">
  <h1>Izmēģini ar testa kontu</h1>
  <p>Paraugi jau ir ielikti. Spied, labo un dzēs, ko gribi: citi to neredz, kartē nekas nenonāk, un naktī viss izdzēšas. Parole nav vajadzīga.</p>
  <DemoStart/>
  <section className="demo-limits"><h2>Kas testa kontā atšķiras</h2><ul>
   <li>Ieraksti glabājas tikai šajā pārlūkā. Citā telefonā vai datorā tos neredzēsi, arī ar QR kodu ne.</li>
   <li>Iesniegtu pasākumu neviens nepārbauda, un e-pastus nesūtām.</li>
   <li>Treniņu reģistrs vēl top: tas ir tikai testa kontā, un tā dati ir izdomāti. Neraksti tajā īstus vārdus.</li>
   <li>Attēlus un uzaicinājumus kolēģiem var izmēģināt tikai īstajā kontā.</li>
  </ul></section>
 </article>;
}
