import Link from 'next/link';
import {EN} from '../../lib/en/texts.js';

export default function EnglishNotFound(){
 return <section className="section empty"><h1>{EN.notFoundTitle}</h1>
  <nav className="actions not-found-links" aria-label={EN.menu}><Link className="button" href="/en">{EN.homeHeading}</Link><Link className="button" href="/en/weekend">{EN.weekend}</Link></nav></section>;
}
