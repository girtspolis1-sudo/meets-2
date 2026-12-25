import Link from 'next/link';
import Icon from './line-icon.jsx';
import {StepLink,StepView} from './step-link.jsx';
import {otherDoors} from '../../lib/doors.js';
import './door-page.css';

// One frame for the three door pages (/turniri, /rikotajiem, /vietam): the navy hero, the
// light page and the way on. What tells the doors apart is the plate in the hero, a real
// result of the tool and not a picture, never the colour (brand handbook: one accent, rozā
// on navy and karmīns on light ground). title: [first line, last line in the accent].
export default function DoorPage({door,eyebrow,title,lead,actions,note='',plate,children}){
 return <article className="door">
  <StepView name="door_open" params={{door}}/>
  <header className="door-hero">
   <div className="door-hero-in">
    <div className="door-copy">
     <p className="door-eyebrow">{eyebrow}</p>
     <h1>{title[0]} <em>{title[1]}</em></h1>
     <p className="door-lead">{lead}</p>
     {actions}
     {note&&<p className="door-note">{note}</p>}
    </div>
    <div className="door-plate" id="paraugs">{plate}</div>
   </div>
  </header>
  <div className="door-body">
   {children}
   <DoorSection className="door-single" title="Izmēģini ar testa kontu" text="Paraugi jau ielikti. Citi neredz, ko ievadi, un naktī viss izdzēšas."
    aside={<Link className="button primary" href="/izmeginat">Atvērt testa kontu</Link>}/>
   <DoorSection title="Rīko ko citu?">
    <ul className="door-ways">{otherDoors(door).map(d=><li key={d.key}><Link href={d.href}>
     <Icon name={d.icon} size={26}/><span><strong>{d.label}</strong>{d.text}</span><i aria-hidden="true">→</i>
    </Link></li>)}</ul>
   </DoorSection>
  </div>
 </article>;
}
export function DoorActions({door,href,label,secondHref,secondLabel,secondAction='sample'}){
 return <div className="door-actions">
  <StepLink className="door-cta" href={href} name="door_start" params={{door,action:'create'}}>{label}</StepLink>
  <StepLink className="door-cta-second" href={secondHref} name="door_start" params={{door,action:secondAction}}>{secondLabel}</StepLink>
 </div>;
}
export function DoorSection({title,text='',aside=null,children=null,className=''}){
 return <section className={'door-section'+(className?' '+className:'')}>
  <div className="door-section-head"><div><h2>{title}</h2>{text&&<p>{text}</p>}</div>{aside}</div>
  {children}
 </section>;
}
export function PlateHead({title,text}){
 return <div className="door-plate-head"><div><strong>{title}</strong><span>{text}</span></div><small>Paraugs</small></div>;
}
// A drawing with what it shows under it.
export function DoorPicture({picture,title,text}){
 return <li className="door-picture"><div aria-hidden="true">{picture}</div><strong>{title}</strong><span>{text}</span></li>;
}
