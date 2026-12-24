'use client';
import {useRigaToday} from '../components/when-chip.jsx';

// The heading of one day on a listing page: "Šodien, 15. decembrī" for today, otherwise
// "Trešdiena, 16. decembrī". Today comes from the browser, so a cached page (listing pages
// are rebuilt every 6 hours) never calls yesterday "Šodien"; until it hydrates the page
// shows the weekday.
export default function ListingDayTitle({date,weekday,rest}){
 const today=useRigaToday();
 return <h2>{today===date?'Šodien':weekday}, {rest}</h2>;
}
