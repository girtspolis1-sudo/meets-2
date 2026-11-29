'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

const FOCUSABLE='a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

// A sheet that rises from the bottom of a phone screen, over a dimmed page.
// Focus stays inside it (Tab and Shift+Tab go round), Escape, the dimmed page and
// a downward swipe on its top edge close it, and focus then goes back to the
// button that opened it. With `label` the sheet is the dialog itself; without it
// the child carries role="dialog" (WherePanel does).
export default function BottomSheet({open,onClose,label='',className='',children}){
 const sheetRef=useRef(null),returnRef=useRef(null),startRef=useRef(null);
 const [drag,setDrag]=useState(0);
 const closeRef=useRef(onClose);closeRef.current=onClose;
 useEffect(()=>{
  if(!open)return;
  returnRef.current=document.activeElement;
  const sheet=sheetRef.current;
  // The first button (usually "Aizvērt") takes focus: a search field would open the keyboard at once.
  const first=sheet?[...sheet.querySelectorAll(FOCUSABLE)].find(el=>el.tagName!=='INPUT'&&el.offsetParent!==null):null;
  (first||sheet)?.focus({preventScroll:true});
  const root=document.documentElement,overflow=root.style.overflow;
  root.style.overflow='hidden';
  function key(e){
   // Escape closes this sheet only, not a panel it was opened from.
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeRef.current();return;}
   if(e.key!=='Tab'||!sheet)return;
   const items=[...sheet.querySelectorAll(FOCUSABLE)].filter(el=>el.offsetParent!==null);
   if(!items.length)return;
   const firstItem=items[0],last=items[items.length-1];
   if(e.shiftKey&&(document.activeElement===firstItem||document.activeElement===sheet)){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();firstItem.focus();}
  }
  document.addEventListener('keydown',key,true);
  return()=>{
   document.removeEventListener('keydown',key,true);
   root.style.overflow=overflow;
   const back=returnRef.current;
   if(back&&document.contains(back))back.focus({preventScroll:true});
  };
 },[open]);
 if(!open||typeof document==='undefined')return null;
 // A swipe that starts on the grab bar or the sheet's heading row.
 const down=e=>{if(e.target.closest('button,input,select,a'))return;startRef.current=e.clientY;e.currentTarget.setPointerCapture?.(e.pointerId);};
 const move=e=>{if(startRef.current!==null)setDrag(Math.max(0,e.clientY-startRef.current));};
 const up=()=>{if(startRef.current===null)return;startRef.current=null;if(drag>80)onClose();setDrag(0);};
 const dialog=label?{role:'dialog','aria-modal':'true','aria-label':label}:{};
 return createPortal(<div className="msheet-layer">
  <button type="button" className="msheet-backdrop" aria-label="Aizvērt" tabIndex={-1} onClick={onClose}/>
  <div ref={sheetRef} tabIndex={-1} className={'msheet'+(className?' '+className:'')+(drag?' is-dragging':'')} style={drag?{transform:`translateY(${drag}px)`}:undefined} {...dialog}>
   <div className="msheet-grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-hidden="true"><span/></div>
   {children}
  </div>
 </div>,document.body);
}

// One choice out of a few (the period, the theme): a list of buttons in a sheet.
export function ChoiceSheet({open,onClose,title,options,value,onChoose}){
 return <BottomSheet open={open} onClose={onClose} label={title} className="msheet-choice">
  <div className="msheet-head"><strong>{title}</strong><button type="button" className="msheet-close" onClick={onClose} aria-label={'Aizvērt: '+title}>
   <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
  <div className="msheet-options" role="group" aria-label={title}>
   {options.map(option=><button key={option.key} type="button" aria-pressed={value===option.key} className={value===option.key?'on':''}
    onClick={()=>{onChoose(option.key);onClose();}}>{option.icon}<span>{option.label}</span>{option.count!=null&&<small>{option.count}</small>}</button>)}
  </div>
 </BottomSheet>;
}
