'use client';
import {useSyncExternalStore} from 'react';
import {rigaClockMinutes,rigaTodayIso} from '../../lib/event-date.js';
import {whenChipView} from '../../lib/when-chip.js';

const unchanged=()=>()=>{};
const serverToday=()=>null;
// Today in Riga in the browser. Null on the server and while the page hydrates, so the
// cached HTML is the same every day; React renders again with the date right after.
export function useRigaToday(){
 return useSyncExternalStore(unchanged,rigaTodayIso,serverToday);
}

// When the event is: "Šodien 18:00", "Rīt", "Apskatāms līdz 28. nov.", coloured like the
// map pin. Server pages pass whenEvent(event) (lib/when-chip.js): only the date fields.
export default function WhenChip({event,className=''}){
 const today=useRigaToday();
 const view=whenChipView(event,today,today?rigaClockMinutes():null);
 return <span className={'when-chip event-facts-when term-'+view.tone+(className?' '+className:'')}>{view.label}</span>;
}
