'use client';
import {useEffect,useState} from 'react';
import {clearNext,readNext} from '../../lib/next-step.js';

// The way back to what was interrupted by making an account (lib/next-step.js).
export default function NextStepCard(){
 const [next,setNext]=useState(null);
 useEffect(()=>{try{setNext(readNext(localStorage));}catch{}},[]);
 if(!next)return null;
 // A whole page load, so the page reads its address and the new session from the start.
 return <section className="meets-draft-card" aria-label={next.title}><div><strong>{next.title}</strong><span>Iesākts pirms pieslēgšanās</span></div>
  <a className="button primary" href={next.path} onClick={()=>clearNext(localStorage)}>{next.label}</a></section>;
}
