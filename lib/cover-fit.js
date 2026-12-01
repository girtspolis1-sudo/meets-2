// How an event picture sits in its card frame (claude/prompt_fienta_imports.md, 5.2).
// The frame never depends on the picture: the picture is placed inside it.
//   ratio r = width / height of the picture, R = the frame's ratio;
//   0.6·R ≤ r ≤ 1.6·R → 'cover' (fills the frame, centred);
//   otherwise (poster, square, very wide banner) → 'contain' on the event's theme colour;
//   no size known (pictures organisers uploaded before sizes were stored) → 'cover', as before.
// supabase/functions/_shared/image-probe.js repeats the rule for the import's dry run.

// Frame ratios of the places that show the picture.
export const FRAMES={
 card:16/9,        // grid and map cards (.ec-media-below)
 strip:16/5,       // the low map card (.is-small-media)
 pageNarrow:1.7,   // event page top on a phone (about 358×210)
 pageWide:2.8,     // event page top on a wide screen (about 728×260)
 preview:2.05,     // map pin preview (240×116)
 thumb:1,          // saved list thumbnail (49×49)
 og:1200/630       // share picture
};

export function coverFit(width,height,frame){
 const w=Number(width),h=Number(height);
 if(!(w>0&&h>0)||!(frame>0))return 'cover';
 const r=w/h;
 return r>=0.6*frame&&r<=1.6*frame?'cover':'contain';
}

// The fit for every frame, as data attributes for the picture (event-card.css reads them).
export function fitAttributes(width,height){
 return {
  'data-fit-card':coverFit(width,height,FRAMES.card),
  'data-fit-strip':coverFit(width,height,FRAMES.strip),
  'data-fit-page-narrow':coverFit(width,height,FRAMES.pageNarrow),
  'data-fit-page-wide':coverFit(width,height,FRAMES.pageWide)
 };
}

// The top of an event page is a low strip under a title band: a picture that does not
// fill it on a phone or on a wide screen is shown whole further down the page instead.
export function pageWhole(width,height){
 return coverFit(width,height,FRAMES.pageNarrow)==='contain'||coverFit(width,height,FRAMES.pageWide)==='contain';
}

// Storage paths that may become a public picture address: organisers' uploads
// (<uuid>/<uuid>/<uuid>.ext) and imported pictures (imports/fienta/<event uuid>/<hash>.ext).
const UPLOAD=/^[a-f\d-]+\/[a-f\d-]+\/[a-f\d-]+\.(jpg|png|webp)$/;
const IMPORTED=/^imports\/fienta\/[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}\/[a-f\d]{12}\.(jpg|png|webp)$/;
export function isCoverPath(path){
 const value=String(path||'');
 return UPLOAD.test(value)||IMPORTED.test(value);
}
export function coverUrl(supabaseUrl,path){
 return supabaseUrl&&isCoverPath(path)?supabaseUrl+'/storage/v1/object/public/meets-event-images/'+path:'';
}
// Width and height of a picture, when both are known and sane.
export function coverSize(event){
 const w=Number(event?.cover_width),h=Number(event?.cover_height);
 return w>0&&h>0&&w<20000&&h<20000?{width:Math.round(w),height:Math.round(h)}:null;
}
