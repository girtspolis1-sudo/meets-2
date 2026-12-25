import {pageMeta} from '../../lib/page-meta.js';
import DoorPage,{DoorActions,DoorPicture,DoorSection} from '../components/door-page.jsx';
import {PhoneSchedule,SiteSchedule,WallSheet} from '../components/door-pictures.jsx';
import ScheduleSample from './schedule-sample.jsx';

const TITLE='Nodarbību grafiks vietai';
const DESCRIPTION='Nodarbību grafiks hallei, baseinam, studijai vai kultūras namam: vietas lapā meets.lv, A4 lapās pie sienas un tavā mājaslapā. Labo vienā vietā.';
export const dynamic='force-static';
export const metadata={title:TITLE,description:DESCRIPTION,...pageMeta('/vietam',{title:TITLE,description:DESCRIPTION})};

export default function VenuesDoor(){
 return <DoorPage door="vietam" eyebrow="Vietām ar nodarbībām" title={['Nodarbību grafiks','vienmēr svaigs']}
  lead="Hallei, baseinam, studijai vai kultūras namam. Labo vienā vietā, un apmeklētāji to redz uzreiz."
  actions={<DoorActions door="vietam" href="/registre-vietu/grafiks" label="Izveidot grafiku" secondHref="#paraugs" secondLabel="Kā tas izskatās"/>}
  plate={<ScheduleSample/>}>
  <DoorSection title="Viens grafiks, trīs vietas">
   <ul className="door-pictures">
    <DoorPicture picture={<PhoneSchedule/>} title="Tavas vietas lapā meets.lv" text="Blakus grafikam redzami arī vietas pasākumi."/>
    <DoorPicture picture={<WallSheet/>} title="Pie sienas" text="A4 lapa katrai zālei, ar QR kodu uz jaunāko grafiku."/>
    <DoorPicture picture={<SiteSchedule/>} title="Tavā mājaslapā" text="Iekopē kodu vienreiz. Pēc tam labojumi tur parādās paši."/>
   </ul>
  </DoorSection>
  <div className="door-pair">
   <DoorSection title="Kas paliek tikai tev" text="Kam zāle rezervēta, redz tikai tu. Apmeklētājs redz «Rezervēts». Vadītāja telefonu un e-pastu rādām tikai tad, ja to atļauj."/>
   <DoorSection title="Un kartē?" text="Kartē rādām vietas pasākumus un turnīrus. Iknedēļas nodarbības paliek vietas lapā, lai karte nepārpildās."/>
  </div>
 </DoorPage>;
}
