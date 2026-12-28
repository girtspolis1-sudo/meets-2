import {Suspense} from 'react';
import {NOINDEX} from '../../lib/seo.js';
import Register from './register.jsx';

export const metadata={title:'Treniņu reģistrs',robots:NOINDEX};
export default function TrainingRegisterPage(){return <Suspense fallback={<p role="status">Ielādē reģistru…</p>}><Register/></Suspense>;}
