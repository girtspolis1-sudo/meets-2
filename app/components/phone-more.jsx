'use client';
import {useId,useRef,useState} from 'react';

// The folded rest of a long event list on phones (lib/phone-more.js): a
// "Rādīt vēl N" button, then the rows, which stay in the page's HTML for search
// engines and are shown at once on wider screens and without JavaScript. After
// the button the first shown link gets the focus, so the keyboard goes on where
// the list does.
const NO_SCRIPT='html .phone-more:not(.is-open)>.phone-more-body{display:block}html .phone-more-toggle{display:none}';

export default function PhoneMore({count,className='',children}){
 const [open,setOpen]=useState(false);
 const id=useId(),body=useRef(null);
 if(!(count>0))return null;
 function show(){
  setOpen(true);
  requestAnimationFrame(()=>body.current?.querySelector('a[href]')?.focus({preventScroll:true}));
 }
 return <div className={'phone-more'+(open?' is-open':'')+(className?' '+className:'')}>
  <noscript><style>{NO_SCRIPT}</style></noscript>
  {!open&&<button type="button" className="phone-more-toggle phone-only" aria-expanded="false" aria-controls={id} onClick={show}>Rādīt vēl {count}</button>}
  <div id={id} ref={body} className="phone-more-body">{children}</div>
 </div>;
}
