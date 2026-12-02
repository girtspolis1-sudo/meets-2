// meets.lv's own social accounts: the icons in the footer of every page and sameAs of
// the Organization data on the home page. An account without a link is not shown.
import {normalizeSocialLink} from './social-links.js';

export const SITE_SOCIAL=[
 {network:'facebook',label:'Facebook',url:'https://www.facebook.com/profile.php?id=61596995395110'},
 {network:'instagram',label:'Instagram',url:'https://www.instagram.com/meets.lv/'}
];

// [{network,label,url}] with a clean https link, in the order above.
export function siteSocialLinks(list=SITE_SOCIAL){
 return (Array.isArray(list)?list:[])
  .map(s=>({...s,url:normalizeSocialLink(s?.network,s?.url)}))
  .filter(s=>s.url);
}
