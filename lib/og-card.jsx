import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

// Share card (1200×630) drawn by next/og, in the brand handbook's dark style:
// navy gradient, the "meets.lv" wordmark (white, pink dot), a pink kicker, the
// title with its last line in pink only when it is the slogan, and a date and
// place line. Fonts are static Unbounded 700 and Manrope 600/800 cut from the
// site's own variable fonts (app/og/fonts, latin + latin-ext), because next/og
// reads neither woff2 nor variable fonts.
export const OG_SIZE={width:1200,height:630};
export const BRAND={navy:'#142543',navyDeep:'#071731',navyLight:'#1D3560',pink:'#D36973',white:'#FFFFFF'};
export const SLOGAN=['Pasākumi tev blakus.','Visā Latvijā.'];

let fonts;
export function ogFonts(){
 const dir=join(process.cwd(),'app/og/fonts');
 fonts??=Promise.all([
  readFile(join(dir,'Unbounded-700.ttf')).then(data=>({name:'Unbounded',data,weight:700,style:'normal'})),
  readFile(join(dir,'Manrope-600.ttf')).then(data=>({name:'Manrope',data,weight:600,style:'normal'})),
  readFile(join(dir,'Manrope-800.ttf')).then(data=>({name:'Manrope',data,weight:800,style:'normal'}))
 ]).catch(error=>{fonts=undefined;throw error;});
 return fonts;
}

// Font size from the title length, so long event names stay within three lines.
export function titleSize(title){
 const n=String(title||'').length;
 return n>70?50:n>40?60:72;
}

// title: a string, or an array of lines whose last line is drawn in pink.
export function ogCard({kicker='',title='',line=''}){
 const lines=Array.isArray(title)?title:[String(title||'').length>110?String(title).slice(0,109)+'…':String(title||'')];
 const size=titleSize(lines.join(' '));
 return <div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column',justifyContent:'space-between',
  padding:'64px 84px',color:BRAND.white,fontFamily:'Manrope',
  backgroundImage:`linear-gradient(160deg, ${BRAND.navyDeep} 0%, ${BRAND.navy} 58%, ${BRAND.navyLight} 100%)`}}>
  <div style={{display:'flex',alignItems:'center',fontFamily:'Unbounded',fontSize:44,fontWeight:700,letterSpacing:-1.8}}>
   meets<span style={{color:BRAND.pink}}>.</span>lv
  </div>
  <div style={{display:'flex',flexDirection:'column'}}>
   {kicker&&<div style={{fontSize:26,fontWeight:800,color:BRAND.pink,marginBottom:22,textTransform:'uppercase',letterSpacing:5}}>{kicker}</div>}
   {lines.map((text,i)=><div key={i} style={{display:'flex',fontFamily:'Unbounded',fontSize:size,lineHeight:1.08,fontWeight:700,letterSpacing:-size*.035,
    color:lines.length>1&&i===lines.length-1?BRAND.pink:BRAND.white}}>{text}</div>)}
  </div>
  <div style={{display:'flex',fontSize:30,fontWeight:600,color:'rgba(255,255,255,.8)'}}>{line}</div>
 </div>;
}
