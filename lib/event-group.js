// The theme (one of the home filters) of an event: the one answer for the card, the
// filters, the map, the calendar, the home page and the listing pages (UX audit
// 24.12.2026, round 1). Before, the card read the title too and the filter only the
// source's labels, so 999 of 1631 events that are not sport had no theme in the filter
// while 783 of them showed one on their card.
//
// sourceGroup (lib/home-category-filters.js) reads only the source's labels. It is used
// directly only by event-map-icons.js, discovery-card.js (cardGroup) and topic-art.js,
// which this file reads in turn (importing this file there would be a cycle).
import {homeCategoryKey,matchesAudience,sourceGroup} from './home-category-filters.js';
import {topicArt} from './topic-art.js';

// When the source's labels name no group, the theme picked from the title and the
// category (topic-art.js) still tells where the event belongs.
export const SCENE_GROUP=Object.freeze({
 basketbols:'sport',volejbols:'sport',futbols:'sport',hokejs:'sport',handbols:'sport',florbols:'sport',
 peldesana:'active',skriesana:'active',veseliba:'active',
 tirdzins:'markets',ziemassvetki:'markets',svetki:'markets','valsts-svetki':'markets',
 koncerts:'music',dejas:'music',teatris:'stage',kino:'stage',izstade:'culture',biblioteka:'culture',
 darbnica:'learning',izglitiba:'learning',viktorina:'learning',
 pasvaldiba:'community',senioriem:'community',tiksanas:'community',berniem:'community',atceres:'community'
});
// Word starts, so "interaktīvs" is not active recreation.
export const ACTIVE_WORDS=/(?<![a-zāčēģīķļņšūž])(?:aktīv|vingro|sport|fitnes|joga|pārgājien)/i;

const L='a-zāčēģīķļņšūž';
const stem=stems=>new RegExp('(?<!['+L+'])(?:'+stems.join('|')+')','i');
// Church services: "Svētvakara dievkalpojums", "Ziemassvētku vigīlija", "Svētā Mise".
const WORSHIP=new RegExp('(?<!['+L+'])(?:dievkalpojum|svētbrīd|vigīlij|liturģij|mis(?:e|es|ē|i)(?!['+L+']))','i');
// A holiday theme ("Ziemassvētku …", "… svētki") says when, not what: the form of the
// event in the title decides.
const HOLIDAY_SCENES=new Set(['ziemassvetki','svetki']);
const HOLIDAY_FORMS=[
 [stem(['izrād','filma','filmu','filmas','filmā']),'stage'],
 [stem(['koncert','balle','balli','ballē','balles','disko']),'music'],
 [stem(['tirdziņ','tirdzin','tirgus','tirgū']),'markets'],
 [stem(['darbnīc','lekcij']),'learning'],
 [stem(['izstād']),'culture']
];

function compute(event){
 const source=sourceGroup(event);
 if(source)return source;
 const title=String(event.title||'');
 if(WORSHIP.test(title))return 'community';
 const scene=topicArt(event).scene;
 if(HOLIDAY_SCENES.has(scene)){
  for(const [words,group] of HOLIDAY_FORMS)if(words.test(title))return group;
 }
 if(SCENE_GROUP[scene])return SCENE_GROUP[scene];
 if(ACTIVE_WORDS.test(String(event.primary_category||'')+' '+title))return 'active';
 return '';
}

// Called thousands of times per screen and page: one answer per event object.
const memo=new WeakMap();
export function eventGroup(event){
 if(!event||typeof event!=='object')return '';
 let group=memo.get(event);
 if(group===undefined){group=compute(event);memo.set(event,group);}
 return group;
}

// The home filters ("?category="): the chosen group, or everything but civic events.
// The family choice is an audience, not a group.
export function matchesHomeCategory(e,key){
 if(key==='family')return matchesAudience(e,'family');
 if(!homeCategoryKey(key))return eventGroup(e)!=='civic';
 return eventGroup(e)===key;
}
