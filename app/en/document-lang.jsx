'use client';
import {useEffect} from 'react';

// The root layout writes <html lang="lv"> for every page: reading the address there would make
// all pages dynamic. The English content sits in its own lang="en" element, and the browser
// sets the document's language to match while an English page is open.
export default function DocumentLang(){
 useEffect(()=>{
  const html=document.documentElement,before=html.lang;
  html.lang='en';
  return()=>{html.lang=before;};
 },[]);
 return null;
}
