import {LUCIDE} from '../../lib/card-standard.js';

// One Lucide outline icon from the card standard (lib/card-standard.js),
// drawn in currentColor and hidden from screen readers.
const camel=key=>key.replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
export default function CardIcon({name,size=18,strokeWidth=2,className}){
 const shapes=LUCIDE[name]||LUCIDE.calendar;
 return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
  strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
  {shapes.map(([Tag,attrs],i)=><Tag key={i} {...Object.fromEntries(Object.entries(attrs).map(([k,v])=>[camel(k),v]))}/>)}
 </svg>;
}
