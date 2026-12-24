import Link from 'next/link';
export default function NotFound() { return <section className="section empty"><h1>Lapa nav atrasta</h1>
 <nav className="actions not-found-links" aria-label="Kur doties tālāk"><Link className="button" href="/">Uz sākumlapu</Link><Link className="button" href="/pasakumi">Pasākumi</Link><Link className="button" href="/karte">Karte</Link></nav></section>; }
