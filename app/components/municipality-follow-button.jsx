'use client';
import {useState} from 'react';
import Icon from './line-icon.jsx';
import {accountRequest,setAccountData,useAccountData,useAccountSession} from '../../lib/account-store.js';
import {followMunicipalityLabel,followableMunicipality} from '../../lib/municipality-follow.js';

// "Sekot novadam" / "Sekot pilsētai". Kept in the account; without one the button leads to
// signing in. Nothing is sent to anyone: the events show on /sekosana. The server's HTML is
// the same for everyone, so the cached municipality page does not change.
export default function MunicipalityFollowButton({name,className='button',iconOnly=false}){
 const {session}=useAccountSession();
 const dashboard=useAccountData('dashboard',{enabled:Boolean(session)});
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 if(!followableMunicipality(name))return null;
 const following=(dashboard.data?.municipalityFollows||[]).some(f=>f.municipality===name);
 async function toggle(){
  if(!session){window.location.assign('/profils#pieslegties');return;}
  setBusy(true);setMessage('');
  try{
   await accountRequest('/api/account','followMunicipality',{municipality:name,enabled:!following});
   setAccountData('dashboard',d=>({...(d||{}),municipalityFollows:following
    ?(d?.municipalityFollows||[]).filter(f=>f.municipality!==name):[{municipality:name},...(d?.municipalityFollows||[])]}));
   setMessage(following?'Sekošana pārtraukta.':'Tagad seko. Pasākumi ir profilā, sadaļā «Sekošana».');
  }catch(e){setMessage(e.message||'Sekošanu neizdevās saglabāt.');}
  finally{setBusy(false);}
 }
 return <span className="meets-follow-control municipality-follow">
  <button type="button" className={className} aria-pressed={following} disabled={busy||(Boolean(session)&&dashboard.loading)} onClick={toggle}
   aria-label={followMunicipalityLabel(name,following)+': '+name} title={iconOnly?followMunicipalityLabel(name,following):undefined}>
   <Icon name="bell" size={iconOnly?18:16} fill={following?'currentColor':'none'}/>{!iconOnly&&followMunicipalityLabel(name,following)}
  </button>
  {message&&<small role="status" className={iconOnly?'sr-only':undefined}>{message}</small>}
 </span>;
}
