'use client';
import Link from 'next/link';
import {useEffect} from 'react';
import {trackStep} from '../../lib/analytics.js';

// The measured steps of a door page (lib/analytics.js STEPS), only with consent.
export function StepView({name,params}){
 const key=JSON.stringify(params||{});
 useEffect(()=>{trackStep(name,params);},[name,key]);
 return null;
}
export function StepLink({name,params,children,...link}){
 return <Link {...link} onClick={()=>trackStep(name,params)}>{children}</Link>;
}
// A plain search form (works without JavaScript).
export function StepForm({name,params,children,...form}){
 return <form {...form} onSubmit={()=>trackStep(name,params)}>{children}</form>;
}
