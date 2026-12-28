// Where the person was when signing in took them away: the confirmation e-mail and Google
// always lead to /profils, which then offers the way back ("Turpināt pieteikumu").
// Kept in this browser for two days. Pure over a storage object; tests in tests/next-step.test.js.
export const NEXT_KEY='meets_next_step_v1';
export const NEXT_MS=48*3600*1000;
const PLACES=[
 [/^\/organizators\/pieteikt\?/,'Pieteikums «Tas ir mans pasākums»','Turpināt pieteikumu'],
 [/^\/organizators\?(?:.*&)?invite=/,'Uzaicinājums rīkotāja komandā','Pieņemt uzaicinājumu'],
 [/^\/registre-pasakumu\/vienkarsi(?:\?|$)/,'Iesākts pasākums','Turpināt pasākumu'],
 [/^\/registre-vietu\/grafiks(?:\?|$)/,'Nodarbību grafiks','Turpināt grafiku'],
 [/^\/registre-vietu(?:\?|$)/,'Iesākta norises vieta','Turpināt vietu'],
 // A new tournament has its own card (tournament-draft-card.jsx).
 [/^\/registre-turnira\?(?:.*&)?(?:id|event)=/,'Turnīrs','Turpināt turnīru']
];
const place=path=>PLACES.find(([pattern])=>pattern.test(path));
export function rememberNext(storage,path,now=Date.now()){
 try{if(path.length<600&&place(path))storage.setItem(NEXT_KEY,JSON.stringify({path,at:now}));}catch{}
}
export function readNext(storage,now=Date.now()){
 try{
  const value=JSON.parse(storage.getItem(NEXT_KEY)||'null'),found=typeof value?.path==='string'&&place(value.path);
  if(!found||!(now-value.at>=0&&now-value.at<NEXT_MS))return null;
  return {path:value.path,title:found[1],label:found[2]};
 }catch{return null;}
}
export function clearNext(storage){try{storage.removeItem(NEXT_KEY);}catch{}}
