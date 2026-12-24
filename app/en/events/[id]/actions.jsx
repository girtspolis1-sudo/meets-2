'use client';
import {useState} from 'react';
import {copyLink,saveIcs} from '../../../components/event-quick-actions.jsx';
import {EN} from '../../../../lib/en/texts.js';

export default function EnEventActions({event,path}){
 const [status,setStatus]=useState('');
 async function share(){
  const url=window.location.origin+path;setStatus('');
  if(navigator.share){try{await navigator.share({title:event.title,url});return;}catch(e){if(e?.name==='AbortError')return;}}
  try{await copyLink(url);setStatus(EN.copied);}catch{setStatus(EN.copyFailed);}
 }
 return <>
  <button type="button" className="button" onClick={()=>saveIcs({...event,description:window.location.origin+path})}>{EN.calendar}</button>
  <button type="button" className="button" onClick={share}>{EN.share}</button>
  {status&&<p className="en-status" role="status">{status}</p>}
 </>;
}
