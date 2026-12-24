import {Suspense} from 'react';
import ScheduleEditor from './schedule-editor.jsx';

export const metadata={title:'Nodarbību grafiks'};
export default function VenueSchedulePage(){return <Suspense fallback={<p role="status">Ielādē grafiku…</p>}><ScheduleEditor/></Suspense>;}
