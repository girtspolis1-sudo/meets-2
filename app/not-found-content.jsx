import Link from 'next/link';
import {EN} from '../lib/en/texts.js';
export default function NotFoundContent() { return <section className="section empty"><h1>Lapa nav atrasta</h1>
 <nav className="actions not-found-links" aria-label="Kur doties tālāk"><Link className="button" href="/">Uz sākumlapu</Link><Link className="button" href="/pasakumi">Pasākumi</Link><Link className="button" href="/karte">Karte</Link></nav>
 <p className="not-found-en" lang="en">{EN.notFoundTitle}. <Link href="/en">{EN.seeEnglish}</Link></p></section>; }
