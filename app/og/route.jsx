import {ImageResponse} from 'next/og';
import {OG_SIZE,SLOGAN,ogCard,ogFonts} from '../../lib/og-card.jsx';

// Default share image for pages without their own picture: the one slogan.
export async function GET(){
 return new ImageResponse(ogCard({kicker:'Pasākumi tuvumā',title:SLOGAN,
  line:'Viss, kas notiek tev blakus, vienā kartē: meets.lv'}),{...OG_SIZE,fonts:await ogFonts(),headers:{'Cache-Control':'public, max-age=86400, s-maxage=86400'}});
}
