'use client';
import {useEffect,useRef,useState} from 'react';
import Authentication from '../components/account-auth-flow.jsx';
import {draftLabel} from '../../lib/tournament-draft.js';

// What the wizard asks around an account: signing in, which of two unsaved tournaments to
// go on with, and who organizes it. The tournament itself stays in the wizard meanwhile.
function StepPanel({title,intro,children,className='org-panel tn-form tn-account'}){
 const heading=useRef(null);
 useEffect(()=>{heading.current?.focus({preventScroll:true});window.scrollTo({top:0});},[]);
 return <section className={className}><h1 ref={heading} tabIndex={-1}>{title}</h1>{intro&&<p className="meets-auth-intro">{intro}</p>}{children}</section>;
}

export function SignInStep({title,intro,onBack}){
 return <StepPanel title={title} intro={intro} className="meets-profile-auth tn-account">
  {/* The new session is read by the wizard itself (useAccountSession). */}
  <Authentication variant="profile" onSuccess={()=>{}}/>
  {onBack&&<button type="button" className="text-button" onClick={onBack}>← Atpakaļ uz turnīru</button>}
 </StepPanel>;
}

export function ChooseDraftStep({current,older,onKeep,onOpenOlder}){
 return <StepPanel title="Ar kuru turnīru turpināt?" intro="Šajā ierīcē ir divi nesaglabāti turnīri.">
  <ul className="tn-draft-choice">
   <li><strong>{draftLabel(current)}</strong><small>Tikko veidotais. Iepriekšējais tiks dzēsts.</small><button type="button" className="button primary" onClick={onKeep}>Turpināt ar šo</button></li>
   <li><strong>{draftLabel(older)}</strong><small>Iepriekšējais tavā kontā. Tikko veidotais paliks šajā ierīcē.</small><button type="button" className="button" onClick={onOpenOlder}>Atvērt šo</button></li>
  </ul>
 </StepPanel>;
}

// choices: the organizers the person may create for. None: only a name is asked.
export function OrganizerStep({choices,member,busy,error,onChoose,onCreate,onBack}){
 const [value,setValue]=useState('');
 const create=!choices.length;
 function submit(e){e.preventDefault();if(create)onCreate(value.trim());else onChoose(value);}
 return <StepPanel title="Kas rīko turnīru?" intro={create?'Šo nosaukumu redzēs turnīra lapā. Pārējo profilu vari papildināt vēlāk.':'Turnīru saglabāsim pie šī rīkotāja.'}>
  <form onSubmit={submit} className="tn-form">
   {member&&create&&<p className="tn-note">Rīkotāja komandā, kurā esi, tev nav tiesību veidot turnīrus, tāpēc šim turnīram izveidosim jaunu rīkotāju.</p>}
   {create?<label>Rīkotāja nosaukums<input value={value} required minLength={2} maxLength={160} autoComplete="organization" placeholder="Klubs, skola vai tavs vārds" onChange={e=>setValue(e.target.value)}/></label>
    :<label>Rīkotājs<select value={value} required onChange={e=>setValue(e.target.value)}><option value="">Izvēlies rīkotāju</option>{choices.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
   {error&&<p className="meets-inline-error" role="alert">{error}</p>}
   <button type="submit" className="button primary" disabled={busy}>{busy?'Saglabā…':'Saglabāt turnīru'}</button>
   <button type="button" className="text-button" disabled={busy} onClick={onBack}>← Atpakaļ uz turnīru</button>
  </form>
 </StepPanel>;
}
