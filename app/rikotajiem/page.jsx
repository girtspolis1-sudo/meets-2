import {pageMeta} from '../../lib/page-meta.js';
import DoorPage,{DoorPicture,DoorSection,PlateHead} from '../components/door-page.jsx';
import {Flyer,PinMap,SiteCalendar} from '../components/door-pictures.jsx';
import {StepForm,StepLink} from '../components/step-link.jsx';
import TopicScene from '../components/topic-scenes.jsx';

const TITLE='Pievieno vai pārņem savu pasākumu';
const DESCRIPTION='Lai par tavu pasākumu uzzina tie, kas ir tepat blakus. Atrodi savu vietu Meets kartē, papildini pasākumus un ieliec kalendāru savā mājaslapā.';
export const dynamic='force-static';
export const metadata={title:TITLE,description:DESCRIPTION,...pageMeta('/rikotajiem',{title:TITLE,description:DESCRIPTION})};

const SAMPLE=[['Se 16.01','Ziemas koncerts','18:00'],['Sv 17.01','Leļļu izrāde bērniem','12:00'],['Se 23.01','Amatnieku tirdziņš','10:00']];
const TEAM=[['Īpašnieks','pārvalda komandu'],['Rīkotājs','veido un labo'],['Labotājs','labo esošos']];

export default function OrganizersDoor(){
 return <DoorPage door="rikotajiem" eyebrow="Rīkotājiem" title={['Vai tavi pasākumi','jau ir kartē?']}
  lead="Lai par tavu pasākumu uzzina tie, kas ir tepat blakus. Atrodi savu vietu un papildini to, ko jau rādām."
  actions={<>
   <StepForm className="door-search" action="/pasakumi" role="search" name="door_start" params={{door:'rikotajiem',action:'search'}}>
    {/* The whole catalogue as a list: an empty municipality leaves out the place chosen earlier on the site. */}
    <input type="hidden" name="view" value="list"/><input type="hidden" name="municipality" value=""/>
    <label htmlFor="door-q">Vietas vai pasākuma nosaukums</label>
    <div><input id="door-q" name="q" type="search" required minLength={3} maxLength={80} placeholder="Piem., kultūras nams"/><button type="submit" className="door-cta">Atrast</button></div>
   </StepForm>
   <StepLink className="door-link" href="/registre-pasakumu/vienkarsi" name="door_start" params={{door:'rikotajiem',action:'add_event'}}>Pievienot jaunu pasākumu</StepLink>
  </>}
  plate={<div className="door-venue"><PinMap/>
   <PlateHead title="Tavs kultūras nams" text="12 gaidāmi pasākumi"/>
   <ul>{SAMPLE.map(([day,name,time])=><li key={name}><b>{day}</b><span><strong>{name}</strong><i>Tas ir mans pasākums</i></span><time>{time}</time></li>)}</ul>
   <p>un vēl 9 pasākumi</p>
  </div>}>
  <section className="door-section door-change">
   <div className="door-section-head"><div><h2>Kas mainās, kad pasākums ir tavs</h2><p>No publiskiem kalendāriem bieži zinām tikai nosaukumu, laiku un vietu. Pārējo vislabāk zini tu. Pasākuma lapā nospied «Tas ir mans pasākums».</p></div></div>
   <figure><figcaption>Tagad</figcaption><div className="door-event"><div className="door-event-art"><TopicScene scene="koncerts"/></div>
    <strong>Ziemas koncerts</strong><span>Se 16.01 18:00 · kultūras nams</span></div></figure>
   <figure><figcaption>Pēc tam</figcaption><div className="door-event"><div className="door-event-photo">Tavs attēls</div>
    <strong>Ziemas koncerts</strong><span>Se 16.01 18:00 · kultūras nams</span><p>Koris, pūtēju orķestris un silta tēja pēc koncerta.</p><div className="door-event-chips"><b>Ieeja 5 €</b><b>Rīko: tavs vārds</b></div></div></figure>
  </section>
  <DoorSection title="Ieraksti vienreiz, izmanto visur">
   <ul className="door-pictures">
    <DoorPicture picture={<SiteCalendar/>} title="Kalendārs tavā mājaslapā" text="Iekopē kodu vienreiz. Pasākumi tur atjaunojas paši."/>
    <DoorPicture picture={<Flyer/>} title="Sludinājums drukai" text="Gatava A4 lapa ar QR kodu ziņojumu dēlim."/>
    <DoorPicture picture={<dl>{TEAM.map(([role,can])=><div key={role}><dt>{role}</dt><dd>{can}</dd></div>)}</dl>} title="Visai komandai" text="Uzaicini kolēģus ar saiti un katram izvēlies tiesības."/>
   </ul>
  </DoorSection>
  <DoorSection className="door-single" title="Rīko tikai vienu pasākumu?" text="Pietiek ar nosaukumu, laiku un vietu. Rīkotāja profils izveidosies pats."
   aside={<StepLink className="button primary" href="/registre-pasakumu/vienkarsi" name="door_start" params={{door:'rikotajiem',action:'add_event'}}>Pievienot pasākumu</StepLink>}/>
 </DoorPage>;
}
