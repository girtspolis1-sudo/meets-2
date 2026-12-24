// Long event lists on phones (prompt_ux_audita_labojumi.md, round 6): the first
// PHONE_ROWS rows by whole days are shown, the rest fold under "Rādīt vēl N"
// (app/components/phone-more.jsx). Every row stays in the page's HTML; wider
// screens show them all.
export const PHONE_ROWS=30;

// Consecutive events of the same day (date_from, or `from` for those already
// running) as [{date, events}], in the list's order.
export function dayGroups(events,from=''){
 const groups=[];
 for(const e of Array.isArray(events)?events:[]){
  const day=from&&String(e?.date_from||'')<from?from:String(e?.date_from||'');
  const last=groups[groups.length-1];
  if(last&&last.date===day)last.events.push(e);
  else groups.push({date:day,events:[e]});
 }
 return groups;
}

// Days → {shown, rest, hidden}. Whole days are shown while they fit in `limit`
// rows. When the first day alone is longer, its first `limit` rows are shown and
// the rest of it opens the folded part, marked `continued` (no second heading).
// hidden: how many rows fold.
export function phoneSplit(groups,limit=PHONE_ROWS){
 const days=(Array.isArray(groups)?groups:[]).filter(g=>g?.events?.length);
 const shown=[];let count=0,i=0;
 for(;i<days.length;i++){
  if(count+days[i].events.length>limit)break;
  shown.push(days[i]);count+=days[i].events.length;
 }
 const rest=days.slice(i);
 if(!shown.length&&rest.length){
  const first=rest.shift();
  shown.push({...first,events:first.events.slice(0,limit)});
  rest.unshift({...first,events:first.events.slice(limit),continued:true});
 }
 return {shown,rest,hidden:rest.reduce((n,g)=>n+g.events.length,0)};
}
