import {NextResponse} from 'next/server';
import {followableMunicipality} from '../../../lib/municipality-follow.js';
import {placeFromEvent} from '../../../lib/location-follow.js';
import {TEAM_FOLLOW_LIMIT,teamKey,validTeamFollow} from '../../../lib/team-key.js';
export const dynamic='force-dynamic';
const BASE=()=>process.env.SUPABASE_URL;
const KEY=()=>process.env.SUPABASE_PUBLISHABLE_KEY;
const AVATAR_BUCKET='meets-avatars';
// Avatars live in Storage; only their public URL goes into user metadata, so the
// JWT (which carries user metadata) stays small.
async function storeAvatar(user,bearer,dataUrl){
 const bytes=Buffer.from(dataUrl.slice(dataUrl.indexOf(',')+1),'base64');
 const path=user.id+'/'+crypto.randomUUID()+'.jpg';
 const upload=await fetch(BASE()+'/storage/v1/object/'+AVATAR_BUCKET+'/'+path,{method:'POST',
  headers:{apikey:KEY(),Authorization:bearer.Authorization,'Content-Type':'image/jpeg','Cache-Control':'31536000','x-upsert':'false'},body:bytes,cache:'no-store'});
 if(!upload.ok){
  console.error('avatar_upload_failed',{status:upload.status});
  return null;
 }
 return BASE()+'/storage/v1/object/public/'+AVATAR_BUCKET+'/'+path;
}
async function removeAvatar(user,bearer,url){
 const base=BASE()+'/storage/v1/object/public/'+AVATAR_BUCKET+'/';
 if(typeof url!=='string'||!url.startsWith(base+user.id+'/'))return;
 await fetch(BASE()+'/storage/v1/object/'+AVATAR_BUCKET+'/'+url.slice(base.length),{method:'DELETE',
  headers:{apikey:KEY(),Authorization:bearer.Authorization},cache:'no-store'}).catch(()=>{});
}
async function setAvatarMetadata(bearer,avatarUrl){
 const res=await fetch(BASE()+'/auth/v1/user',{method:'PUT',headers:bearer,body:JSON.stringify({data:{avatar_url:avatarUrl,avatar_data_url:null}}),cache:'no-store'});
 return res.ok;
}

export async function POST(request){
 try{
  const {action,email,token,password,eventId,category,enabled,leadMinutes,targetKind,targetId,notificationId,locationKey,locationName,municipality,teamName,sport,avatarDataUrl,currentPassword,newPassword}=await request.json();
  if(!BASE()||!KEY())return NextResponse.json({error:'Kontu serviss nav konfigurēts.'},{status:503});
  const authUrl=BASE()+'/auth/v1/';
  const head={apikey:KEY(),'Content-Type':'application/json'};
  if(action==='register'||action==='login'){
   if(typeof email!=='string'||email.length>254||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return NextResponse.json({error:'Ievadi korektu e-pastu.'},{status:400});
   if(typeof password!=='string'||password.length<8||password.length>128)return NextResponse.json({error:'Parolei jābūt vismaz 8 rakstzīmes garai.'},{status:400});
   const endpoint=action==='register'?'signup':'token?grant_type=password';
   const res=await fetch(authUrl+endpoint,{method:'POST',headers:head,body:JSON.stringify({email:email.trim().toLowerCase(),password}),cache:'no-store'});
   if(!res.ok){
    const info=await res.json().catch(()=>({}));
    const code=String(info.error_code||info.code||'');
    const message=String(info.msg||info.message||info.error_description||'');
    let error=action==='register'?'Neizdevās izveidot kontu.':'Nepareizs e-pasts vai parole, vai konts nav apstiprināts.';
    if(res.status===429||code.includes('rate_limit'))error='Sasniegts reģistrācijas vai e-pasta sūtīšanas limits. Uzgaidi un mēģini vēlāk.';
    else if(code==='email_address_invalid'||/email address.+invalid/i.test(message))error='Šī e-pasta adrese nav pieņemta. Pārbaudi adresi un izmanto derīgu e-pastu.';
    else if(code==='email_exists'||code==='user_already_exists')error='Šāds konts jau pastāv. Izvēlies “Man jau ir konts”.';
    else if(code==='email_not_confirmed')error='Vispirms apstiprini e-pastu: atver saiti, ko nosūtījām uz tavu e-pastu.';
    else if(code==='weak_password')error='Parole neatbilst drošības prasībām. Izvēlies garāku un drošāku paroli.';
    else if(code==='signup_disabled')error='Jaunu lietotāju reģistrācija šobrīd ir atspējota.';
    return NextResponse.json({error},{status:res.status===429?429:action==='register'?400:401});
   }
   const value=await res.json();
   if(!value.access_token){
    if(action==='register'){
     const login=await fetch(authUrl+'token?grant_type=password',{method:'POST',headers:head,body:JSON.stringify({email:email.trim().toLowerCase(),password}),cache:'no-store'});
     if(login.ok){
      const account=await login.json();
      if(account.access_token)return NextResponse.json({access_token:account.access_token,refresh_token:account.refresh_token,expires_in:account.expires_in,user:{id:account.user?.id,email:account.user?.email}});
     }
    }
    return NextResponse.json({ok:true,requiresConfirmation:true});
   }
   return NextResponse.json({access_token:value.access_token,refresh_token:value.refresh_token,expires_in:value.expires_in,user:{id:value.user?.id,email:value.user?.email}});
  }
  if(action==='logout'){
   if(typeof token!=='string'||!token)return NextResponse.json({ok:true});
   const res=await fetch(authUrl+'logout',{method:'POST',headers:{...head,Authorization:'Bearer '+token},cache:'no-store'});
   // The browser will always clear its local session, including if token is already expired.
   return NextResponse.json({ok:res.ok||res.status===401});
  }
  // Deletes the signed-in account. The database refuses while the person still owns organizers.
  if(action==='deleteAccount'){
   if(typeof token!=='string'||!token)return NextResponse.json({error:'Lūdzu, pieslēdzies.'},{status:401});
   const res=await fetch(BASE()+'/rest/v1/rpc/meets_account_delete',{method:'POST',headers:{...head,Authorization:'Bearer '+token},body:'{}',cache:'no-store'});
   const raw=await res.text();
   if(!res.ok){
    let message='';try{message=JSON.parse(raw).message||'';}catch{}
    return NextResponse.json({error:/organizator|rīkotāj/i.test(message)?'Vispirms izdzēs savus rīkotājus (Pasākumu rīkošana → Profils → Dzēst).':'Kontu neizdevās izdzēst.'},{status:res.status===401?401:400});
   }
   return NextResponse.json({ok:true});
  }
  if(action==='refresh'){
   if(typeof token!=='string'||!token)return NextResponse.json({error:'Nav sesijas.'},{status:401});
   const res=await fetch(authUrl+'token?grant_type=refresh_token',{method:'POST',headers:head,body:JSON.stringify({refresh_token:token}),cache:'no-store'});
   if(!res.ok)return NextResponse.json({error:'Sesija beigusies.'},{status:401});
   const value=await res.json();return NextResponse.json({access_token:value.access_token,refresh_token:value.refresh_token,expires_in:value.expires_in,user:{id:value.user?.id,email:value.user?.email}});
  }
  if(action==='getProfile'||action==='updateAvatar'||action==='changePassword'){
   if(typeof token!=='string'||token.length<20)return NextResponse.json({error:'Nepieciešama pieslēgšanās.'},{status:401});
   const bearer={...head,Authorization:'Bearer '+token};
   const me=await fetch(authUrl+'user',{headers:bearer,cache:'no-store'});
   if(!me.ok)return NextResponse.json({error:'Sesija beigusies. Pieslēdzies vēlreiz.'},{status:401});
   const user=await me.json();
   const metadata=user.user_metadata||{};
   const storedUrl=typeof metadata.avatar_url==='string'?metadata.avatar_url:null;
   if(action==='getProfile'){
    const legacy=typeof metadata.avatar_data_url==='string'?metadata.avatar_data_url:null;
    // Move an avatar saved inside the token into Storage the first time it is read.
    if(legacy&&!storedUrl&&/^data:image\/jpeg;base64,/.test(legacy)){
     const url=await storeAvatar(user,bearer,legacy);
     if(url&&await setAvatarMetadata(bearer,url))return NextResponse.json({avatar_url:url,avatar_data_url:null});
    }
    return NextResponse.json({avatar_url:storedUrl,avatar_data_url:storedUrl?null:legacy});
   }
   if(action==='updateAvatar'){
    if(avatarDataUrl!==null&&(typeof avatarDataUrl!=='string'||avatarDataUrl.length>50000||!new RegExp('^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$').test(avatarDataUrl)))return NextResponse.json({error:'Nepieciešams neliels JPEG attēls.'},{status:400});
    const url=avatarDataUrl?await storeAvatar(user,bearer,avatarDataUrl):null;
    if(avatarDataUrl&&!url)return NextResponse.json({error:'Attēlu neizdevās augšupielādēt. Mēģini vēlreiz.'},{status:502});
    if(!await setAvatarMetadata(bearer,url))return NextResponse.json({error:'Attēlu neizdevās saglabāt.'},{status:400});
    if(storedUrl&&storedUrl!==url)await removeAvatar(user,bearer,storedUrl);
    return NextResponse.json({ok:true,avatar_url:url});
   }
   if(typeof currentPassword!=='string'||typeof newPassword!=='string'||newPassword.length<8||newPassword.length>128||currentPassword===newPassword)return NextResponse.json({error:'Pārbaudi esošo un jauno paroli (vismaz 8 rakstzīmes).'}, {status:400});
   const check=await fetch(authUrl+'token?grant_type=password',{method:'POST',headers:head,body:JSON.stringify({email:user.email,password:currentPassword}),cache:'no-store'});
   if(!check.ok)return NextResponse.json({error:'Esošā parole nav pareiza.'},{status:401});
   const res=await fetch(authUrl+'user',{method:'PUT',headers:bearer,body:JSON.stringify({password:newPassword}),cache:'no-store'});
   if(!res.ok)return NextResponse.json({error:'Paroli neizdevās nomainīt. Pārbaudi paroles prasības.'},{status:400});
   return NextResponse.json({ok:true});
  }
  if(!['list','add','remove','plan','unplan','visit','unvisit','dashboard','interest','reminder','follow','followLocation','locationFollows','followTeam','followMunicipality','share','unshare','readNotice'].includes(action)||typeof token!=='string')return NextResponse.json({error:'Nederīgs pieprasījums.'},{status:400});
  const me=await fetch(authUrl+'user',{headers:{...head,Authorization:'Bearer '+token},cache:'no-store'});
  if(!me.ok)return NextResponse.json({error:'Jāpiesakās atkārtoti.'},{status:401});
  const user=await me.json();if(!user.id)return NextResponse.json({error:'Nav lietotāja.'},{status:401});
  const headers={...head,Authorization:'Bearer '+token,Prefer:'return=minimal'};
  if(action==='list'){
   const [fav,plans,visits]=await Promise.all(['meets_favorites','meets_event_plans','meets_event_visits'].map(table=>fetch(BASE()+'/rest/v1/'+table+'?select=event_id&user_id=eq.'+encodeURIComponent(user.id),{headers,cache:'no-store'})));
   if(!fav.ok||!plans.ok||!visits.ok)return NextResponse.json({error:'Neizdevās nolasīt saglabātos pasākumus.'},{status:502});
   return NextResponse.json({favorites:(await fav.json()).map(x=>x.event_id),plans:(await plans.json()).map(x=>x.event_id),visits:(await visits.json()).map(x=>x.event_id),email:user.email});
  }
  const rest=async(table,method='GET',query='',value=null)=>{
   const res=await fetch(BASE()+'/rest/v1/'+table+query,{method,
    headers:{...headers,...(table.startsWith('rpc/')?{Prefer:'return=representation'}:method==='POST'?{Prefer:'resolution=ignore-duplicates,return=minimal'}:{})},
    ...(value!==null?{body:JSON.stringify(value)}:{}),cache:'no-store'});
   if(!res.ok)throw new Error('Datus neizdevās saglabāt vai ielādēt.');
   if(res.status===204)return null;
   const raw=await res.text();return raw?JSON.parse(raw):null;
  };
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const own='?user_id=eq.'+encodeURIComponent(user.id);
  if(action==='dashboard'){
   try{
    const [interests,reminders,notices,follows,shared,directory,followedEvents,savedDetails,locationFollows]=await Promise.all([
     rest('meets_user_interests','GET',own+'&select=category'),
     rest('meets_user_reminders','GET',own+'&select=event_id,lead_minutes'),
     rest('meets_user_notifications','GET',own+'&select=id,event_id,message,created_at,read_at&order=created_at.desc&limit=40'),
     rest('meets_user_follows','GET',own+'&select=target_id,target_kind'),
     rest('meets_shared_lists','GET',own+'&select=share_token,is_enabled'),
     rest('rpc/meets_follow_directory','POST','',{}),
     rest('rpc/meets_followed_event_ids','POST','',{}),
     rest('rpc/meets_saved_event_details','POST','',{}),
     rest('meets_user_location_follows','GET',own+'&select=location_key,location_name,municipality,created_at&order=created_at.desc')
    ]);
    // Followed teams (meets_user_team_follows): optional, so the rest still loads where
    // the follow_team migration has not been applied yet.
    const [teamFollows,teamGames,municipalityFollows]=await Promise.all([
     rest('meets_user_team_follows','GET',own+'&select=team_key,team_name,sport,created_at&order=created_at.desc').catch(()=>[]),
     rest('rpc/meets_team_follow_games','POST','',{}).catch(()=>[]),
     // Followed municipalities (migration follow_municipality), optional in the same way.
     rest('meets_user_municipality_follows','GET',own+'&select=municipality,created_at&order=created_at.desc').catch(()=>[])
    ]);
    return NextResponse.json({interests:interests||[],reminders:reminders||[],notices:notices||[],
     follows:follows||[],shared:shared?.[0]||null,directory:directory||{organizations:[],venues:[]},
     followedEvents:Array.isArray(followedEvents)?followedEvents:[],savedDetails:Array.isArray(savedDetails)?savedDetails:[],locationFollows:locationFollows||[],
     teamFollows:Array.isArray(teamFollows)?teamFollows:[],teamGames:Array.isArray(teamGames)?teamGames:[],
     municipalityFollows:Array.isArray(municipalityFollows)?municipalityFollows:[]});
   }catch{return NextResponse.json({error:'Personīgos iestatījumus neizdevās ielādēt.'},{status:502});}
  }
  if(action==='locationFollows'){
   try{const follows=await rest('meets_user_location_follows','GET',own+'&select=location_key,location_name,municipality,created_at&order=created_at.desc');return NextResponse.json({locations:follows||[]});}
   catch{return NextResponse.json({error:'Sekotās vietas neizdevās ielādēt.'},{status:502});}
  }
  if(action==='followLocation'){
   if(typeof enabled!=='boolean'||typeof locationKey!=='string'||locationKey.length>450||
     typeof locationName!=='string'||typeof municipality!=='string')return NextResponse.json({error:'Nederīga norises vieta.'},{status:400});
   const name=locationName.trim(),municipalityName=municipality.trim();
   const place=placeFromEvent({venue_name:name,municipality:municipalityName,country_code:locationKey.split('|')[0]});
   if(!place||place.key!==locationKey||name.length>160||municipalityName.length>140)return NextResponse.json({error:'Nederīga norises vieta.'},{status:400});
   try{
    if(enabled){
     const current=await rest('meets_user_location_follows','GET',own+'&select=location_key&limit=101');
     if(current?.length>=100&&!current.some(item=>item.location_key===locationKey))return NextResponse.json({error:'Var sekot ne vairāk kā 100 vietām.'},{status:400});
     await rest('meets_user_location_follows','POST','',{user_id:user.id,location_key:locationKey,location_name:name,municipality:municipalityName});
    }else await rest('meets_user_location_follows','DELETE',own+'&location_key=eq.'+encodeURIComponent(locationKey));
    return NextResponse.json({ok:true});
   }catch{return NextResponse.json({error:'Sekošanu norises vietai neizdevās saglabāt.'},{status:400});}
  }
  // A team: its name within a sport (lib/team-key.js); the database checks that it plays
  // in a published event or tournament. Nothing is sent: no notifications, no e-mails.
  if(action==='followTeam'){
   if(typeof enabled!=='boolean'||!validTeamFollow(teamName,sport))return NextResponse.json({error:'Nederīga komanda.'},{status:400});
   const name=String(teamName).trim(),kind=String(sport).trim().toLowerCase(),key=teamKey(name,kind);
   try{
    if(enabled){
     const current=await rest('meets_user_team_follows','GET',own+'&select=team_key&limit='+(TEAM_FOLLOW_LIMIT+1));
     if(current?.length>=TEAM_FOLLOW_LIMIT&&!current.some(item=>item.team_key===key))return NextResponse.json({error:'Var sekot ne vairāk kā '+TEAM_FOLLOW_LIMIT+' komandām.'},{status:400});
     await rest('meets_user_team_follows','POST','',{user_id:user.id,team_key:key,team_name:name,sport:kind});
    }else await rest('meets_user_team_follows','DELETE',own+'&team_key=eq.'+encodeURIComponent(key));
    return NextResponse.json({ok:true,team_key:key});
   }catch{return NextResponse.json({error:'Sekošanu komandai neizdevās saglabāt.'},{status:400});}
  }
  // A whole municipality or state city; the database checks that it is one of Latvia's.
  // Nothing is sent: no notifications, no e-mails.
  if(action==='followMunicipality'){
   if(typeof enabled!=='boolean'||!followableMunicipality(municipality))return NextResponse.json({error:'Nederīgs novads.'},{status:400});
   try{
    if(enabled)await rest('meets_user_municipality_follows','POST','',{user_id:user.id,municipality});
    else await rest('meets_user_municipality_follows','DELETE',own+'&municipality=eq.'+encodeURIComponent(municipality));
    return NextResponse.json({ok:true});
   }catch{return NextResponse.json({error:'Sekošanu novadam neizdevās saglabāt.'},{status:400});}
  }
  if(action==='interest'){
   const kinds=['music','stage','culture','sport','active','markets','learning','community'];
   if(!kinds.includes(category)||typeof enabled!=='boolean')return NextResponse.json({error:'Nederīga interese.'},{status:400});
   try{await rest('meets_user_interests',enabled?'POST':'DELETE',enabled?'':own+'&category=eq.'+category,
     enabled?{user_id:user.id,category}:null);return NextResponse.json({ok:true});}
   catch{return NextResponse.json({error:'Interesi neizdevās saglabāt.'},{status:400});}
  }
  if(action==='reminder'){
   if(!uuid.test(eventId||'')||typeof enabled!=='boolean'||![120,1440].includes(leadMinutes))
    return NextResponse.json({error:'Nederīgi atgādinājuma iestatījumi.'},{status:400});
   try{
    if(!enabled)await rest('meets_user_reminders','DELETE',own+'&event_id=eq.'+eventId);
    else{
     const found=await rest('meets_user_reminders','GET',own+'&event_id=eq.'+eventId+'&select=event_id');
     if(found?.length)await rest('meets_user_reminders','PATCH',own+'&event_id=eq.'+eventId,{lead_minutes:leadMinutes});
     else await rest('meets_user_reminders','POST','',{user_id:user.id,event_id:eventId,lead_minutes:leadMinutes});
    }
    return NextResponse.json({ok:true});}
   catch{return NextResponse.json({error:'Atgādinājumu neizdevās saglabāt.'},{status:400});}
  }
  if(action==='follow'){
   if(!['organization','venue','source'].includes(targetKind)||!uuid.test(targetId||'')||typeof enabled!=='boolean')
    return NextResponse.json({error:'Nederīgs sekošanas ieraksts.'},{status:400});
   try{await rest('meets_user_follows',enabled?'POST':'DELETE',
    enabled?'':own+'&target_kind=eq.'+targetKind+'&target_id=eq.'+targetId,
    enabled?{user_id:user.id,target_kind:targetKind,target_id:targetId}:null);
    return NextResponse.json({ok:true});}
   catch{return NextResponse.json({error:'Šim rīkotājam vai vietai sekošana nav pieejama.'},{status:400});}
  }
  if(action==='share'||action==='unshare'){
   try{
    const value=await rest('rpc/'+(action==='share'?'meets_share_create':'meets_share_disable'),'POST','',{});
    return NextResponse.json(action==='share'?{token:value.token}:{ok:true});
   }catch{return NextResponse.json({error:'Kopīgošanas iestatījumus neizdevās mainīt.'},{status:400});}
  }
  if(action==='readNotice'){
   if(!Number.isSafeInteger(notificationId)||notificationId<1)return NextResponse.json({error:'Nederīgs paziņojums.'},{status:400});
   try{await rest('meets_user_notifications','PATCH',own+'&id=eq.'+notificationId,{read_at:new Date().toISOString()});return NextResponse.json({ok:true});}
   catch{return NextResponse.json({error:'Paziņojumu neizdevās atzīmēt.'},{status:400});}
  }
  if(typeof eventId!=='string'||! /^[0-9a-f-]{36}$/i.test(eventId))return NextResponse.json({error:'Nederīgs pasākums.'},{status:400});
  const table=['plan','unplan'].includes(action)?'meets_event_plans':['visit','unvisit'].includes(action)?'meets_event_visits':'meets_favorites';
  const adding=['add','plan','visit'].includes(action);
  const res=await fetch(BASE()+'/rest/v1/'+table+(adding?'':'?user_id=eq.'+user.id+'&event_id=eq.'+eventId),{method:adding?'POST':'DELETE',headers:{...headers,...(adding?{Prefer:'resolution=ignore-duplicates,return=minimal'}:{})},...(adding?{body:JSON.stringify({user_id:user.id,event_id:eventId})}:{}) ,cache:'no-store'});
  if(!res.ok)return NextResponse.json({error:'Saglabāšana neizdevās.'},{status:400});
  return NextResponse.json({ok:true});
 }catch{return NextResponse.json({error:'Pieprasījums neizdevās.'},{status:500});}
}
