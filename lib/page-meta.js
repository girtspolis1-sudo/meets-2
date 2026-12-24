// Canonical address and Open Graph for one page. Next.js replaces the layout's openGraph
// as a whole, so the site name, locale and default picture are repeated here.
import {isEnPath,languageAlternates} from './en/paths.js';

export const SITE_NAME='meets.lv';
export const DEFAULT_OG_IMAGE={url:'/og',width:1200,height:630};

export function pageMeta(path,{title,description,images,type='website'}={}){
 const openGraph={type,siteName:SITE_NAME,locale:isEnPath(path)?'en_GB':'lv_LV',url:path,images:images||[DEFAULT_OG_IMAGE]};
 if(title)openGraph.title=title;
 if(description)openGraph.description=description;
 // hreflang, both ways, for the pages that exist in Latvian and in English.
 const languages=languageAlternates(path);
 return {alternates:{canonical:path,...(languages?{languages}:{})},openGraph};
}
