'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import Icon from './components/line-icon.jsx';
import {DOCK_ITEMS,isEmbedPath,navSection} from '../lib/nav-sections.js';

// The map is the site's main goal, so it has its own round button.
const MAP=DOCK_ITEMS.find(item=>item.key==='map');
const BAR=DOCK_ITEMS.filter(item=>item!==MAP);

function hiddenOn(pathname){
 return pathname.startsWith('/admin')||pathname.startsWith('/registre-')||pathname.startsWith('/organizatori/')||pathname.startsWith('/rezultati/')||isEmbedPath(pathname);
}

// The site's main menu on every screen (design M3, 2026-12-02): a glass capsule
// with Sākums, Pasākumi, Sports and Profils, and beside it the round Karmīns
// "Karte" button. Every item shows its name under the icon (UX audit 24.12.2026,
// variant A); the active one is a dark capsule. The visible name names the link,
// so there is no aria-label. Plain rounded shapes only: Safari does not clip a
// backdrop blur to a clip-path, which drew a pale box round the earlier notched bar.
export default function MobileBottomNav(){
 const pathname=usePathname()||'/';
 if(hiddenOn(pathname))return null;
 const section=navSection(pathname);
 const mapOn=section===MAP.key;
 return <nav className="meets-mobile-bottom-nav" aria-label="Galvenā izvēlne">
  <div className="meets-dock-bar">
   {BAR.map(item=>{
    const on=item.key===section;
    return <Link key={item.key} href={item.href} className={'meets-dock-link'+(on?' active':'')} aria-current={on?'page':undefined}>
     <Icon name={item.icon} size={22} strokeWidth={1.9}/>
     <span className="meets-dock-label">{item.label}</span>
    </Link>;
   })}
  </div>
  <Link href={MAP.href} className={'meets-dock-map'+(mapOn?' active':'')} aria-current={mapOn?'page':undefined}>
   <Icon name={MAP.icon} size={24} strokeWidth={2}/>
   <span className="meets-dock-map-label">{MAP.label}</span>
  </Link>
 </nav>;
}
