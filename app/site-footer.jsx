'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import AdminFooterControl from './admin-footer-control.jsx';
import SiteSocialLinks from './components/site-social-links.jsx';
import {ConsentSettingsLink} from './components/analytics-consent.jsx';
import {CONTROLLER} from '../lib/legal.js';
import {SPORTS_PATH} from '../lib/nav-sections.js';
import {isEnPath} from '../lib/en/paths.js';
import {EN} from '../lib/en/texts.js';
import {DOOR_PAGES} from '../lib/doors.js';

export function Wordmark(){
  return <span className="meets-wordmark">meets<span>.</span>lv</span>;
}

// The parts of the root layout that have an English form (/en): the layout itself cannot read
// the address without making every page dynamic.
export function SkipLink(){
  return isEnPath(usePathname())?<a className="skip" href="#saturs" lang="en">{EN.skip}</a>:<a className="skip" href="#saturs">Pāriet uz saturu</a>;
}
export function Brand(){
  const en=isEnPath(usePathname());
  return <Link className="brand" href={en?'/en':'/'} aria-label={en?EN.brand:'meets.lv sākumlapa'}>
    <Wordmark/>
  </Link>;
}

export default function SiteFooter(){
  const en=isEnPath(usePathname());
  if(en)return <footer lang="en">
    <Wordmark/>
    <p>{EN.footer}</p>
    <nav className="footer-links" aria-label={EN.footerLinks}>
      <Link href="/en">{EN.home}</Link>
      <Link href="/en/weekend">{EN.weekend}</Link>
      <a href="/karte" hrefLang="lv">{EN.map}</a>
      <a href="/privatums" hrefLang="lv">{EN.privacy}</a>
      <ConsentSettingsLink/>
    </nav>
    <div className="footer-side">
      <SiteSocialLinks labels={EN.social}/>
    </div>
    <p className="footer-contact-row"><a className="footer-contact" href={'mailto:'+CONTROLLER.email}>{EN.contact} <strong>{CONTROLLER.email}</strong></a></p>
  </footer>;
  return <footer>
    <Wordmark/>
    <p>Pasākumi tev blakus: Latvijā, Igaunijā un Lietuvā.</p>
    <nav className="footer-links" aria-label="Kājenes saites">
      <Link href="/karte">Karte</Link>
      <Link href="/pasakumi">Pasākumi</Link>
      <Link href={SPORTS_PATH}>Sports</Link>
      <Link href="/pasakumi?period=weekend">Brīvdienās</Link>
      <Link href="/registre-pasakumu">Pievienot pasākumu</Link>
      {DOOR_PAGES.map(d=><Link key={d.key} href={d.href}>{d.label}</Link>)}
      <Link href="/privatums">Privātums</Link>
      <ConsentSettingsLink/>
    </nav>
    <div className="footer-side">
      <SiteSocialLinks/>
      <span>Latvija</span>
      <AdminFooterControl/>
    </div>
    {/* The last line of every page. */}
    <p className="footer-contact-row"><a className="footer-contact" href={'mailto:'+CONTROLLER.email}>Kontakti: <strong>{CONTROLLER.email}</strong></a></p>
  </footer>;
}
