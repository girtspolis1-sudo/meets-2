// Every English word of the site in one place (British spelling, no exclamation marks).
// No imports: the header and the footer of every page load this file. Dates and prices are
// put together in lib/en/format.js.

export const EN={
 homeTitle:'What’s on in Latvia today and this weekend',
 homeHeading:'What’s on in Latvia',
 homeLead:'Concerts, theatre, markets and exhibitions, today and this weekend.',
 weekendTitle:'What’s on in Latvia this weekend',
 weekendHeading:'This weekend in Latvia',
 placeHeading:name=>'What’s on in '+name,
 placeLead:name=>'Concerts, theatre, markets and exhibitions in '+name+'.',
 language:'Event names and descriptions are in the organiser’s own words, usually Latvian.',
 periods:{all:'All dates',today:'Today',tomorrow:'Tomorrow',weekend:'This weekend',week:'Next 7 days'},
 allTopics:'All topics',
 onNow:'On now',
 towns:'Towns',
 elsewhere:'Elsewhere in Latvia',
 allIn:name=>'All events in '+name,
 empty:'No events here at the moment. Try a nearby town.',
 emptyChoice:'No events match. Try another day or topic.',
 homeSample:'A selection from all of Latvia. Choose a town to see everything there.',
 firstShown:n=>'The next '+n+' events. The full list is on the map (in Latvian).',
 map:'Map (in Latvian)',mapShort:'Map',
 home:'Home',weekend:'This weekend',menu:'Main menu',
 skip:'Skip to content',brand:'meets.lv home',
 footer:'Events near you in Latvia.',footerLinks:'Footer links',contact:'Contact:',
 social:{list:'meets.lv on social media',newTab:'opens in a new tab'},
 privacy:'Privacy (in Latvian)',cookies:'Cookie settings',
 path:'Path',languageNav:'Language',switchToLv:'Latviešu valodā',
 consentTitle:'May we count visits?',
 consentText:'Google Analytics cookies are used only if you agree, never for advertising.',
 consentPolicy:'Privacy policy (in Latvian)',accept:'Accept',decline:'Decline',
 when:'When',where:'Where',price:'Price',topic:'Topic',about:'About',organiser:'Organiser',
 directions:'Directions',calendar:'Add to calendar',share:'Share',copied:'Link copied',copyFailed:'The link could not be copied.',
 organiserPage:'Organiser’s page',joinOnline:'Join online',online:'Online',hybrid:'In person and online',
 ended:'This event has ended.',back:'What’s on in Latvia',
 notFoundTitle:'Page not found',seeEnglish:'See what’s on in Latvia in English',
 noPlace:'The organiser has not named the place.',
 stage:{final:'Final',semifinal:'Semi-final'},nationalTeam:'National teams',
 report:{
  question:'Something wrong?',open:'Report it',what:'What is wrong?',right:'What would be right?',privacy:'Please leave out personal details.',
  send:'Send',sending:'Sending…',thanks:'Thank you. We will check it.',failed:'This could not be sent. Please write to',needText:'Please say what is wrong.',choose:'Please choose what is wrong.',
  kinds:{time:'Wrong date or time',place:'Wrong place',cancelled:'Cancelled or moved',price:'Wrong price or description',duplicate:'Listed twice',other:'Something else'}
 }
};

// The site's topics (lib/event-group.js) in English.
export const TOPICS={music:'Music and dance',stage:'Theatre and film',culture:'Exhibitions and culture',sport:'Sports',
 active:'Outdoors and wellness',markets:'Markets and festivals',learning:'Workshops and talks',community:'Community'};
