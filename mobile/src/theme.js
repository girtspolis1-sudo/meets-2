// The brand handbook's colours and fonts, as in app/meets-theme.css.
export const C={
 navy:'#142543',navyDeep:'#071731',fons:'#f7f7f2',tinte:'#1b2430',teksts2:'#4a5565',migla:'#d8dee6',white:'#ffffff',
 karmins:'#9e3039',karminsSoft:'#f6e8ea',roza:'#d36973',priede:'#2f5d50',priedeSoft:'#eaf1ee',
 sodien:'#17804f',sodienSoft:'#e3f4ea',sodienText:'#14653e',
 rit:'#e3ae1c',ritSoft:'#fcf2d6',ritText:'#6e4c00',
 velak:'#d36973',velakSoft:'#fbe9e8',velakText:'#8e2a33',beidzies:'#8a94a3',beidziesSoft:'#eceff3'
};
export const TONES={
 today:{bg:C.sodienSoft,text:C.sodienText,pin:C.sodien},
 tomorrow:{bg:C.ritSoft,text:C.ritText,pin:C.rit},
 lastdays:{bg:C.ritSoft,text:C.ritText,pin:C.rit},
 later:{bg:C.velakSoft,text:C.velakText,pin:C.velak},
 long:{bg:C.beidziesSoft,text:C.teksts2,pin:C.beidzies},
 ended:{bg:C.beidziesSoft,text:C.teksts2,pin:C.beidzies}
};
export const tone=key=>TONES[key]||TONES.later;
export const F={body:'Manrope-500',semi:'Manrope-600',bold:'Manrope-700',heavy:'Manrope-800',head:'Unbounded-600',brand:'Unbounded-700'};
// Space the floating dock takes at the bottom of a tab screen, without the safe area.
export const DOCK_SPACE=92;
