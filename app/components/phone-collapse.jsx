'use client';
import {useId,useState} from 'react';
import Icon from './line-icon.jsx';

// Long link lists that phones fold under one button, while wider screens show
// them as they are. The links stay in the page's HTML either way, for search engines.
export default function PhoneCollapse({title,className='',children}){
 const [open,setOpen]=useState(false);
 const id=useId();
 return <div className={'phone-collapse'+(open?' is-open':'')+(className?' '+className:'')}>
  <button type="button" className="phone-collapse-toggle phone-only" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(value=>!value)}>
   <span>{title}</span><Icon name="chevron-down" size={18}/></button>
  <div id={id} className="phone-collapse-body">{children}</div>
 </div>;
}
