import 'server-only';
import {unstable_cache} from 'next/cache';
import {readEventsCached} from './events-server.js';
import {rigaTodayIso} from './event-date.js';
import {YOUTH_DAYS,agesOf,sportGames,sportLeagues,sportsOf,youthLeagues} from './sports-pages.js';
import {gameStage,isLatviaGame} from './sport-highlight.js';

// The games the pages put first (lib/sport-highlight.js): Latvia's national team, then the
// finals and semi-finals; up to HIGHLIGHTS of each, empty when there are none.
const HIGHLIGHTS=6;
const highlights=games=>({latvia:games.filter(isLatviaGame).slice(0,HIGHLIGHTS),finals:games.filter(e=>gameStage(e)).slice(0,HIGHLIGHTS)});

// What the two sports pages show, kept in the shared data cache for two minutes.
//
// The pages render on each visit (force-dynamic), but reading the whole catalogue
// (about 9 MB from Supabase, 1-3 s and sometimes over 20 s when the database is
// busy) on every new server instance made the Sports tab slow to open. The pages
// need only a small part of it: the shown games, the leagues and the sports. That
// part is well under the data cache's 2 MB limit, so every server instance shares
// it, answers from it at once, and refreshes it in the background once it is older
// than two minutes. A failed read is not stored: the next visit tries again.
// The key holds Riga's date, so a new day never shows yesterday's games.
const REVALIDATE_S=120;

const seniorData=unstable_cache(async(today,shown)=>{
 const {events}=await readEventsCached();
 const games=sportGames(events,today);
 return {today,games:games.slice(0,shown),total:games.length,leagues:sportLeagues(events,today),sports:sportsOf(games),highlights:highlights(games)};
},['sports-page-senior-v2'],{revalidate:REVALIDATE_S});

const youthData=unstable_cache(async(today,shown)=>{
 const {events}=await readEventsCached();
 const games=sportGames(events,today,{level:'youth',days:YOUTH_DAYS});
 return {today,games:games.slice(0,shown),total:games.length,leagues:youthLeagues(events,today),sports:sportsOf(games),ages:agesOf(games),highlights:highlights(games)};
},['sports-page-youth-v2'],{revalidate:REVALIDATE_S});

// level: 'senior' | 'youth'; shown: how many games the page lists.
// Returns {today, games (the first `shown`), total, leagues, sports, ages?, highlights: {latvia, finals}}.
export function sportsPageData(level,shown){
 const today=rigaTodayIso();
 return level==='youth'?youthData(today,shown):seniorData(today,shown);
}
