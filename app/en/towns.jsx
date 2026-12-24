import Link from 'next/link';
import {EN_PLACES} from '../../lib/en/paths.js';
import {EN} from '../../lib/en/texts.js';

// The 11 towns that have an English page, and the map.
export default function Towns({current=''}){
 return <nav className="en-towns" aria-labelledby="en-towns-title">
  <h2 id="en-towns-title">{EN.towns}</h2>
  <ul>{Object.entries(EN_PLACES).filter(([slug])=>slug!==current).map(([slug,[,name]])=><li key={slug}><Link href={'/en/'+slug} lang="lv">{name}</Link></li>)}</ul>
  <p><a href="/karte" hrefLang="lv">{EN.map}</a></p>
 </nav>;
}
