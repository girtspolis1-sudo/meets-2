import {cardGroup} from './discovery-card.js';
import {HOME_CATEGORY_FILTERS,HOME_GROUP_KEYS} from './home-category-filters.js';
import {topicArt} from './topic-art.js';

// The one event card standard (brand handbook, "Kartīšu standarti"; variant A
// chosen on 30.11.2026). Every card shows one of the 8 home filters with its
// Lucide icon; an event without its own picture gets the standard picture: the
// navy gradient with that icon in a rose ring. The finer theme ("Basketbols",
// "Koncerts") goes on the card's meta line, not on the chip.

// Lucide outline icons (lucide.dev, 24 px grid), as element lists so React
// renders real elements. Names follow the handbook's category table.
export const LUCIDE={
 music:[['path',{d:'M9 18V5l12-2v13'}],['circle',{cx:'6',cy:'18',r:'3'}],['circle',{cx:'18',cy:'16',r:'3'}]],
 drama:[['path',{d:'M10 11h.01'}],['path',{d:'M14 6h.01'}],['path',{d:'M18 6h.01'}],['path',{d:'M6.5 13.1h.01'}],['path',{d:'M22 5c0 9-4 12-6 12s-6-3-6-12c0-2 2-3 6-3s6 1 6 3'}],['path',{d:'M17.4 9.9c-.8.8-2 .8-2.8 0'}],['path',{d:'M10.1 7.1C9 7.2 7.7 7.7 6 8.6c-3.5 2-4.7 3.9-3.7 5.6 4.5 7.8 9.5 8.4 11.2 7.4.9-.5 1.9-2.1 1.9-4.7'}],['path',{d:'M9.1 16.5c.3-1.1 1.4-1.7 2.4-1.4'}]],
 image:[['rect',{width:'18',height:'18',x:'3',y:'3',rx:'2'}],['circle',{cx:'9',cy:'9',r:'2'}],['path',{d:'m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21'}]],
 trophy:[['path',{d:'M6 9H4.5a2.5 2.5 0 0 1 0-5H6'}],['path',{d:'M18 9h1.5a2.5 2.5 0 0 0 0-5H18'}],['path',{d:'M4 22h16'}],['path',{d:'M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22'}],['path',{d:'M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22'}],['path',{d:'M18 2H6v7a6 6 0 0 0 12 0V2Z'}]],
 mountain:[['path',{d:'m8 3 4 8 5-5 5 15H2L8 3z'}]],
 store:[['path',{d:'m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7'}],['path',{d:'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8'}],['path',{d:'M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4'}],['path',{d:'M2 7h20'}],['path',{d:'M22 7v3a2 2 0 0 1-2 2 2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7'}]],
 lightbulb:[['path',{d:'M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5'}],['path',{d:'M9 18h6'}],['path',{d:'M10 22h4'}]],
 users:[['path',{d:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2'}],['circle',{cx:'9',cy:'7',r:'4'}],['path',{d:'M22 21v-2a4 4 0 0 0-3-3.87'}],['path',{d:'M16 3.13a4 4 0 0 1 0 7.75'}]],
 pin:[['path',{d:'M20 10c0 4.99-5.54 10.19-7.4 11.8a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 0 1 16 0'}],['circle',{cx:'12',cy:'10',r:'3'}]],
 bell:[['path',{d:'M10.27 21a2 2 0 0 0 3.46 0'}],['path',{d:'M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33'}]],
 calendar:[['path',{d:'M8 2v4'}],['path',{d:'M16 2v4'}],['rect',{width:'18',height:'18',x:'3',y:'4',rx:'2'}],['path',{d:'M3 10h18'}]]
};

// The 8 home filters and their icons. Council meetings and other civic events
// belong to "Tikšanās un kopiena"; an event no group recognises keeps a neutral
// calendar and the word "Pasākums".
const GROUP_ICON={music:'music',stage:'drama',culture:'image',sport:'trophy',active:'mountain',markets:'store',learning:'lightbulb',community:'users'};
const GROUP_ALIAS={civic:'community',family:'community'};

// When the source's labels name no group, the theme picked from the title and
// category (topic-art.js) still tells where the event belongs.
const SCENE_GROUP={
 basketbols:'sport',volejbols:'sport',futbols:'sport',hokejs:'sport',handbols:'sport',florbols:'sport',
 peldesana:'active',skriesana:'active',veseliba:'active',
 tirdzins:'markets',ziemassvetki:'markets',svetki:'markets','valsts-svetki':'markets',
 koncerts:'music',dejas:'music',teatris:'stage',kino:'stage',izstade:'culture',biblioteka:'culture',
 darbnica:'learning',izglitiba:'learning',viktorina:'learning',
 pasvaldiba:'community',senioriem:'community',tiksanas:'community',berniem:'community',atceres:'community'
};
const ACTIVE_WORDS=/aktīv|vingro|sport|fitnes|joga|pārgājien/i;
function groupOf(event){
 const raw=cardGroup(event);
 const group=GROUP_ALIAS[raw]||raw;
 if(HOME_GROUP_KEYS.includes(group))return group;
 const scene=SCENE_GROUP[topicArt(event).scene];
 if(scene)return scene;
 return ACTIVE_WORDS.test(String(event.primary_category||'')+' '+String(event.title||''))?'active':'other';
}

export function cardCategoryInfo(event){
 const group=groupOf(event||{});
 if(!HOME_GROUP_KEYS.includes(group))return {group:'other',label:'Pasākums',icon:'calendar'};
 return {group,label:HOME_CATEGORY_FILTERS[group].title,icon:GROUP_ICON[group]};
}

// The finer theme for the meta line ("Basketbols", "Koncerts"), or '' when it
// would only repeat the category.
export function cardTopic(event){
 const label=topicArt(event||{}).label||'';
 return label&&label!==cardCategoryInfo(event).label?label:'';
}
