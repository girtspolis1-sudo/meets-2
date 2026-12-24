// Map pins overlap: the pin whose event starts sooner (date, then time) is drawn on top
// of pins for later events. Leaflet stacks markers by their screen position plus
// zIndexOffset, so the offset steps are far larger than any screen height.
const STEP=10000;
// Hovering raises a pin above every other one.
export const PIN_HOVER_Z=1e8;

// A running event counts from today; no start time counts as the end of its day.
export function pinStartKey(e,todayIso){
 const from=String(e?.date_from||'');
 const time=String(e?.time_from||'').slice(0,5)||'24:00';
 return (from&&from>todayIso?from:todayIso)+'T'+time;
}

// One offset per key: the soonest key gets the largest; equal keys share one.
export function pinZOffsets(keys){
 const order=[...new Set(keys)].sort();
 const rank=new Map(order.map((k,i)=>[k,(order.length-i)*STEP]));
 return keys.map(k=>rank.get(k));
}

// Pins of a national team's game or a final (lib/sport-highlight.js) are drawn above every
// other pin, still under a hovered one.
export const HIGHLIGHT_Z=5e7;
