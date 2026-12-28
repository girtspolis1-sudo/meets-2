'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {draftLabel,readTournamentDraft} from '../../lib/tournament-draft.js';

// "Turpināt turnīru" on /profils: the link in the confirmation e-mail and Google lead here,
// and the tournament made before signing in waits in this browser.
export default function TournamentDraftCard({userId=''}){
 const [draft,setDraft]=useState(null);
 useEffect(()=>{
  const update=()=>{try{setDraft(readTournamentDraft(localStorage,'')||(userId?readTournamentDraft(localStorage,userId):null));}catch{setDraft(null);}};
  update();window.addEventListener('storage',update);
  return()=>window.removeEventListener('storage',update);
 },[userId]);
 if(!draft)return null;
 return <section className="meets-draft-card" aria-label="Nesaglabāts turnīrs">
  <div><strong>{draftLabel(draft)}</strong><span>Nesaglabāts turnīrs šajā ierīcē</span></div>
  <Link className="button primary" href="/registre-turnira">Turpināt turnīru</Link>
 </section>;
}
