// The three doors of the site for people who make something happen: tournament makers,
// organizers and venues with classes (claude/prompt_durvis.md). One place for their addresses
// and names; the footer, the end of each door page and the sitemap read them from here.
export const DOOR_PAGES=[
 {key:'turniri',href:'/turniri',label:'Turnīri',text:'Grafiks, tabulas un rezultāti',icon:'trophy'},
 {key:'rikotajiem',href:'/rikotajiem',label:'Rīkotājiem',text:'Atrodi un papildini savus pasākumus',icon:'calendar'},
 {key:'vietam',href:'/vietam',label:'Vietām ar nodarbībām',text:'Nedēļas grafiks vienuviet',icon:'pin'}
];
export const MAP_DOOR={key:'karte',href:'/karte',label:'Karte',text:'Viss, kas notiek tev blakus',icon:'map'};
// The way on from a door page: the other two doors and the map.
export function otherDoors(key){return [...DOOR_PAGES.filter(d=>d.key!==key),MAP_DOOR];}

// The addresses written with Latvian letters, as people say them, lead to the plain ones.
export const DOOR_REDIRECTS=[['/turnīri','/turniri'],['/rīkotājiem','/rikotajiem'],['/vietām','/vietam']]
 .map(([source,destination])=>({source:encodeURI(source),destination,permanent:true}));
