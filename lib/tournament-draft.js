// A tournament that is not saved yet, kept in this browser: under the account's key, or under
// the guest key while nobody is signed in. Coaches' names stay here until the tournament is
// saved. Pure over a storage object; tests in tests/tournament-draft.test.js.
export const tournamentDraftKey=userId=>'meets_tournament_draft_v1:'+(userId||'guest');

export function hasTournamentContent(draft){
 return Boolean(String(draft?.t?.title||'').trim()||draft?.teams?.length);
}
// null when there is nothing worth continuing or the stored text cannot be used.
export function readTournamentDraft(storage,userId){
 try{
  const value=JSON.parse(storage.getItem(tournamentDraftKey(userId))||'null');
  if(!value?.t||typeof value.t!=='object')return null;
  const draft={t:value.t,teams:Array.isArray(value.teams)?value.teams:[],games:Array.isArray(value.games)?value.games:[]};
  return hasTournamentContent(draft)?draft:null;
 }catch{return null;}
}
// False when the browser does not keep it (private mode, full storage).
export function writeTournamentDraft(storage,userId,draft){
 try{
  if(!hasTournamentContent(draft))return true;
  storage.setItem(tournamentDraftKey(userId),JSON.stringify({t:draft.t,teams:draft.teams,games:draft.games}));
  return true;
 }catch{return false;}
}
export function clearTournamentDraft(storage,userId){try{storage.removeItem(tournamentDraftKey(userId));}catch{}}

// After signing in the guest's tournament goes to the account: written there first, and only
// then taken from the guest key, so a failed write loses nothing. An account draft that is
// already there is replaced, so the caller asks first.
export function moveDraftToAccount(storage,userId,draft){
 if(!userId||!writeTournamentDraft(storage,userId,draft))return false;
 clearTournamentDraft(storage,'');
 return true;
}
// "Ziemas kauss · 8 komandas"
export function draftLabel(draft){
 const n=draft?.teams?.length||0,title=String(draft?.t?.title||'').trim()||'Turnīrs bez nosaukuma';
 return title+(n?' · '+n+(n%10===1&&n%100!==11?' komanda':' komandas'):'');
}
