import {notFound} from 'next/navigation';
import {cache} from 'react';
import {readEventsCached} from '../../../../lib/events-server.js';
import {municipalityBySlug} from '../../../../lib/event-listings.js';
import ListingPage,{buildListing,listingMetadata} from '../../listing-page.jsx';

// /pasakumi/<municipality> (riga, cesu-novads, …). next.config.mjs rewrites these addresses
// here so that they are rebuilt every 6 hours, like the other listing pages, and not every
// hour like the event pages that share /pasakumi/[id]: a municipality page changes, and is
// stored again (an ISR write), whenever one of its events changes. The address people and
// crawlers see stays /pasakumi/<municipality>; this path is not linked, robots.txt keeps
// crawlers out and the canonical points to the real address. The event route still renders
// a municipality that the rewrite does not match.
export const dynamic='force-static';
export const revalidate=21600;
export async function generateStaticParams(){return [];}

const resolve=cache(async slug=>{
 const {events}=await readEventsCached();
 const municipality=municipalityBySlug(events,String(slug||''));
 return municipality?{events,municipality}:null;
});
export async function generateMetadata({params}){
 const {novads}=await params;
 const found=await resolve(novads).catch(()=>null);
 if(!found)return {title:'Lapa nav atrasta'};
 return listingMetadata(buildListing(found.events,{municipality:found.municipality}));
}
export default async function MunicipalityListing({params}){
 const {novads}=await params;
 const found=await resolve(novads);
 if(!found)notFound();
 return <ListingPage data={buildListing(found.events,{municipality:found.municipality})} allEvents={found.events} municipality={found.municipality}/>;
}
