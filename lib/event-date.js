const MS_DAY=86400000;

// Building an Intl formatter is slow (the map asks for today's date once per
// event, thousands of times), so each one is made once and kept.
const RIGA_DAY=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit'});
const RIGA_CLOCK=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Riga',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});

export function rigaTodayIso(now=new Date()){
 return RIGA_DAY.format(now);
}

export function rigaClockMinutes(now=new Date()){
 const parts=RIGA_CLOCK.formatToParts(now);
 const hour=Number(parts.find(part=>part.type==='hour')?.value||0);
 const minute=Number(parts.find(part=>part.type==='minute')?.value||0);
 return hour*60+minute;
}

export function addIsoDays(iso,days){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(iso||'')))return '';
 const d=new Date(iso+'T12:00:00Z');
 d.setUTCDate(d.getUTCDate()+days);
 return d.toISOString().slice(0,10);
}

function timeToMinutes(value){
 const match=/^(\d{1,2}):(\d{2})/.exec(String(value||''));
 if(!match)return null;
 const hour=Number(match[1]),minute=Number(match[2]);
 if(!Number.isInteger(hour)||!Number.isInteger(minute)||hour<0||hour>23||minute<0||minute>59)return null;
 return hour*60+minute;
}

export function eventDateState(event,today=rigaTodayIso(),now=new Date()){
 const start=String(event?.date_from||'');
 const end=String(event?.date_to||start);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start)){
  return {tone:'future',label:'Datums nav norādīts',badge:'—',days:null,isOpenToday:false};
 }

 if(start<=today&&end>=today){
  const endMinutes=timeToMinutes(event?.time_to);
  const possiblyEnded=end===today&&endMinutes!=null&&rigaClockMinutes(now)>=endMinutes;
  if(possiblyEnded){
   const endTime=String(event.time_to).slice(0,5);
   return {
    tone:'ended-today',
    label:'Iespējams noslēdzies · beigu laiks '+endTime,
    badge:'Noslēdzies?',
    days:0,
    isOpenToday:true,
    isPossiblyEnded:true
   };
  }
  return {tone:'today',label:'Šodien',badge:'Šodien',days:0,isOpenToday:true};
 }

 const tomorrow=addIsoDays(today,1);
 if(start<=tomorrow&&end>=tomorrow){
  return {tone:'tomorrow',label:'Rīt',badge:'Rīt',days:1,isOpenToday:false};
 }

 const startMs=Date.parse(start+'T12:00:00Z');
 const endMs=Date.parse(end+'T12:00:00Z');
 const todayMs=Date.parse(today+'T12:00:00Z');
 const days=Math.round((startMs-todayMs)/MS_DAY);

 if(days>1){
  return {tone:'future',label:days+' dienas līdz pasākumam',badge:days+'d',days,isOpenToday:false};
 }
 if(end<today){
  const ago=Math.max(1,Math.round((todayMs-endMs)/MS_DAY));
  return {
   tone:'past',
   label:ago===1?'Pasākums beidzās vakar':'Pasākums beidzās pirms '+ago+' dienām',
   badge:'-'+ago+'d',
   days:-ago,
   isOpenToday:false
  };
 }
 return {tone:'future',label:'Pasākuma datums',badge:'0d',days,isOpenToday:false};
}

export function groupDateTone(events,today=rigaTodayIso(),now=new Date()){
 const states=(Array.isArray(events)?events:[]).map(event=>eventDateState(event,today,now).tone);
 if(states.includes('today'))return 'today';
 if(states.includes('ended-today'))return 'ended-today';
 if(states.includes('tomorrow'))return 'tomorrow';
 return '';
}

export function eventDateRangeLabel(event,formatDate){
 const start=String(event?.date_from||'');
 const end=String(event?.date_to||'');
 const format=typeof formatDate==='function'?formatDate:value=>value;
 if(start&&end&&end!==start)return format(start)+'–'+format(end);
 return start?format(start):'Datums nav norādīts';
}

export function hasEventEnded(event,today=rigaTodayIso()){
 const end=String(event?.date_to||event?.date_from||'');
 return /^\d{4}-\d{2}-\d{2}$/.test(end)&&end<today;
}
