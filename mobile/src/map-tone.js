import {whenTone} from '../../lib/when-chip.js';
const ORDER=['today','tomorrow','lastdays','later','long','ended'];
// A pin takes the colour of its soonest event.
export function strongestTone(events,today){
 const tones=new Set(events.map(e=>whenTone(e,today)));
 return ORDER.find(t=>tones.has(t))||'later';
}
