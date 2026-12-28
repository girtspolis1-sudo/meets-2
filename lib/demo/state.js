// The test account ("Testa konts", /izmeginat): anyone can open it without a password and
// press everything. It is not an account on the server. Its session has a token the server
// refuses, and lib/demo/gate.js answers its requests in the browser (lib/demo/backend.js), so
// nothing entered reaches the database, the map or an e-mail. The entries live in this
// browser until midnight in Rīga, when they and the session are removed.
// Pure over a storage object; tests in tests/demo.test.js.
export const DEMO_TOKEN='testa-konts';
export const DEMO_USER='de300000-0000-4000-8000-000000000001';
export const SESSION_KEY='meets_user_session_v1';
export const DEMO_KEY='meets_demo_v1';
// What the visitor had before: hearts and unsaved forms. Put aside, and given back at the end.
const OWN=['meets_favorites','meets_tournament_draft','meets_event_draft','meets_venue_draft'];

const read=(storage,key)=>{try{return JSON.parse(storage.getItem(key)||'null');}catch{return null;}};
export const isDemoSession=session=>session?.access_token===DEMO_TOKEN;
export const demoActive=storage=>isDemoSession(read(storage,SESSION_KEY));
export const readDemo=storage=>read(storage,DEMO_KEY);
export function writeDemo(storage,state){storage.setItem(DEMO_KEY,JSON.stringify(state));}

function ownKeys(storage){
 return Array.from({length:storage.length},(_,i)=>storage.key(i)).filter(key=>key&&OWN.some(prefix=>key.startsWith(prefix)));
}
// 'ok', 'signed-in' (a real account is open: it is never closed for the test one) or 'failed'.
export function enterDemo(storage,today,db){
 const session=read(storage,SESSION_KEY);
 if(session?.access_token&&!isDemoSession(session))return 'signed-in';
 try{
  const before=readDemo(storage);
  const kept=before?.kept||Object.fromEntries(ownKeys(storage).map(key=>[key,storage.getItem(key)]));
  writeDemo(storage,{day:today,db,kept});
  ownKeys(storage).forEach(key=>storage.removeItem(key));
  storage.setItem(SESSION_KEY,JSON.stringify({access_token:DEMO_TOKEN,expires_at:253402300799000,user:{id:DEMO_USER,email:'Testa konts'}}));
  return 'ok';
 }catch{leaveDemo(storage);return 'failed';}
}
// Removes everything entered in the test account and gives back what was here before it.
export function leaveDemo(storage){
 const state=readDemo(storage);
 try{
  if(demoActive(storage))storage.removeItem(SESSION_KEY);
  if(!state)return;
  storage.removeItem(DEMO_KEY);
  ownKeys(storage).forEach(key=>storage.removeItem(key));
  for(const [key,value] of Object.entries(state.kept||{}))storage.setItem(key,value);
 }catch{}
}
// Ends the test account after midnight, or when its session is gone (signed out, or a real
// sign-in took its place). True when something was removed.
export function endOldDemo(storage,today){
 const state=readDemo(storage),active=demoActive(storage);
 if(!state&&!active){
  // A form still open when the account ended may have saved itself once more.
  ownKeys(storage).filter(key=>key.includes(DEMO_USER)).forEach(key=>storage.removeItem(key));
  return false;
 }
 if(state&&active&&state.day===today)return false;
 leaveDemo(storage);
 return true;
}
