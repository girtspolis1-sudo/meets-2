'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {accountRequest} from '../../lib/account-store.js';
import {claimRows,submissionDateLabel} from '../../lib/organizer-workspace.js';
import {eventPath} from '../../lib/seo.js';

// "Pieteiktie pasākumi": the imported events this organizer asked for ("Tas ir mans
// pasākums") and meets.lv's answer. Nothing is shown without claims.
export default function EventClaims({organizationId}){
 const [state,setState]=useState({id:'',rows:[],error:''});
 useEffect(()=>{
  if(!organizationId)return;
  let alive=true;
  accountRequest('/api/organizer','eventClaims',{organization_id:organizationId})
   .then(({claims})=>{if(alive)setState({id:organizationId,rows:claimRows(claims),error:''});})
   .catch(()=>{if(alive)setState({id:organizationId,rows:[],error:'Pieteiktos pasākumus neizdevās ielādēt.'});});
  return()=>{alive=false;};
 },[organizationId]);
 if(state.id!==organizationId||(!state.rows.length&&!state.error))return null;
 return <section className="org-claims" aria-labelledby="org-claims-title">
  <h3 id="org-claims-title">Pieteiktie pasākumi</h3>
  {state.error?<p className="meets-inline-error" role="alert">{state.error}</p>
   :<ul className="org-list">{state.rows.map(row=><li className="org-row" key={row.id}>
    <div><strong><Link href={eventPath(row.event)}>{row.event.title}</Link></strong>
     {row.date_from&&<small>{submissionDateLabel({date_from:row.date_from})}</small>}
     {row.note&&<small className="org-claim-note">meets.lv piezīme: {row.note}</small>}</div>
    <span className={'org-claim-status is-'+row.tone}>{row.label}</span>
   </li>)}</ul>}
 </section>;
}
