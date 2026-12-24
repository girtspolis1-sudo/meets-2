import {siFacebook,siInstagram} from 'simple-icons';
import {siteSocialLinks} from '../../lib/site-social.js';

// The Facebook and Instagram marks come from the simple-icons package (sourced from
// Meta's brand resources). They are shown unchanged and in one colour, only as links
// to meets.lv's own profiles; they are brand marks, not icons of the line family in
// lib/icon-paths.js.
const MARK={facebook:siFacebook,instagram:siInstagram};

// labels: the words for screen readers in another language ({list,newTab}, lib/en/texts.js).
export default function SiteSocialLinks({labels={list:'meets.lv sociālajos tīklos',newTab:'atveras jaunā cilnē'}}){
 const links=siteSocialLinks().filter(l=>MARK[l.network]);
 if(!links.length)return null;
 return <ul className="footer-social" aria-label={labels.list}>
  {links.map(l=><li key={l.network}>
   <a className="footer-social-link" href={l.url} target="_blank" rel="noopener noreferrer"
    aria-label={'meets.lv '+l.label+' ('+labels.newTab+')'} title={l.label}>
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d={MARK[l.network].path} fill="currentColor"/></svg>
   </a>
  </li>)}
 </ul>;
}
