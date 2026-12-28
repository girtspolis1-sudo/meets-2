'use client';
import {track} from '../../lib/analytics.js';
import {useState} from 'react';
import {requestPasswordReset,signIn,signUp,startGoogle} from '../../lib/auth-client.js';
import {saveSession} from '../../lib/account-store.js';
import {rememberNext} from '../../lib/next-step.js';

// mode: login | register | reset. The profile variant asks for the e-mail first.
// The Google "G", as Google asks sign-in buttons to show it.
export function GoogleMark(){
 return <svg className="meets-google-mark" aria-hidden="true" viewBox="0 0 48 48" width="18" height="18">
  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
 </svg>;
}
// title null: the page has its own heading and reason.
export default function Authentication({onSuccess,variant='default',title='Pieslēgties un turpināt'}){
 const compact=variant==='profile';
 const [step,setStep]=useState('email');
 const [mode,setMode]=useState('login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[repeat,setRepeat]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[show,setShow]=useState(false);
 const askPassword=mode!=='reset'&&(!compact||step==='password');
 function switchMode(next){setMode(next);setStep(next==='reset'||!email?'email':'password');setPassword('');setRepeat('');setError('');setNotice('');}
 async function submit(event){
  event.preventDefault();setError('');setNotice('');
  if(compact&&step==='email'&&mode!=='reset'){setStep('password');return;}
  if(mode==='register'&&password!==repeat){setError('Paroles nesakrīt.');return;}
  setBusy(true);
  try{
   if(mode==='reset'){
    await requestPasswordReset(email);
    setNotice('Ja šim e-pastam ir meets.lv konts, nosūtījām saiti paroles atjaunošanai. Pārbaudi arī mēstuļu mapi.');
    return;
   }
   const result=mode==='register'?await signUp(email,password):await signIn(email,password);
   if(mode==='register')track('sign_up',{method:'email'});
   if(result.requiresConfirmation){
    keepPlace();
    setNotice('Konts izveidots. Nosūtījām apstiprinājuma saiti uz '+email.trim()+' — atver to, lai aktivizētu kontu.');
    setMode('login');setPassword('');setRepeat('');
    return;
   }
   saveSession(result);
   await onSuccess?.(result);
  }catch(e){setError(e.message);}
  finally{setBusy(false);}
 }
 // Both ways lead to /profils; from there the person gets back here.
 function keepPlace(){try{rememberNext(localStorage,window.location.pathname+window.location.search);}catch{}}
 // Google returns to the profile, which reads the session (see the Mans profils layout).
 async function google(){
  setError('');setNotice('');setBusy('google');
  try{keepPlace();track('login',{method:'google'});await startGoogle({returnTo:'/profils'});}
  catch(e){setError(e.message);setBusy(false);}
 }
 const submitLabel=busy?'Lūdzu, uzgaidi…':mode==='reset'?'Nosūtīt saiti':compact&&step==='email'?'Turpināt →':mode==='register'?'Izveidot kontu':'Pieslēgties →';
 return <div className={'quick-flow-auth'+(compact?' meets-auth-compact meets-auth-step-'+(mode==='reset'?'email':step):'')}>
  {!compact&&(title||mode!=='login')&&<h2>{mode==='register'?'Izveidot meets.lv kontu':mode==='reset'?'Atjaunot paroli':title}</h2>}{!compact&&title&&<p className="meets-muted">Tava aizpildītā informācija paliks saglabāta. Pieslēgšanās nepieciešama tikai iesniegšanai.</p>}
  {compact&&mode==='reset'&&<p className="meets-muted">Ievadi sava konta e-pastu, un nosūtīsim saiti jaunas paroles iestatīšanai.</p>}
  {(!compact||step==='email')&&mode!=='reset'&&<div className="meets-auth-google-area"><button type="button" className="meets-auth-google" disabled={Boolean(busy)} onClick={google}><GoogleMark/> {busy==='google'?'Atver Google…':'Turpināt ar Google'}</button><div className="meets-auth-divider"><span>vai ar e-pastu</span></div></div>}
  <form onSubmit={submit} className="quick-flow-stack">
   {compact&&step==='password'&&mode!=='reset'?<div className="meets-auth-selected-email"><span>{email}</span><button type="button" onClick={()=>{setStep('email');setError('');}}>Mainīt</button></div>:
    <label>E-pasts<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>}
   {askPassword&&<label>Parole<input type={show?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} required minLength={8} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} autoFocus={compact}/></label>}
   {askPassword&&mode==='register'&&<label>Atkārtot paroli<input type={show?'text':'password'} autoComplete="new-password" required minLength={8} maxLength={128} value={repeat} onChange={e=>setRepeat(e.target.value)}/></label>}
   {askPassword&&mode==='register'&&password.length>0&&password.length<8&&<p className="meets-password-note" role="status">Vēl {8-password.length} rakstzīmes</p>}
   {askPassword&&<label className="quick-flow-check"><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/> Rādīt paroli</label>}
   {error&&<p className="meets-inline-error meets-auth-inline-alert" role="alert" aria-live="assertive">{error}</p>}
   {notice&&<p className="meets-auth-notice" role="status">{notice}</p>}
   <button type="submit" className="button primary" disabled={Boolean(busy)}>{submitLabel}</button>
   {mode==='register'&&<p className="meets-auth-privacy">Kā apstrādājam tavus datus, lasi <a href="/privatums" target="_blank" rel="noopener">privātuma politikā</a>.</p>}
   {askPassword&&mode==='login'&&<button type="button" className="text-button meets-auth-forgot" onClick={()=>switchMode('reset')}>Aizmirsi paroli?</button>}
  </form>
  {mode==='reset'?<button type="button" className="button meets-auth-switch" onClick={()=>switchMode('login')}>← Atpakaļ uz pieslēgšanos</button>:
   <button type="button" className="button meets-auth-switch" onClick={()=>switchMode(mode==='login'?'register':'login')}>{mode==='login'?'Nav konta? Izveidot kontu':'Man jau ir konts? Pieslēgties'}</button>}
 </div>;
}
