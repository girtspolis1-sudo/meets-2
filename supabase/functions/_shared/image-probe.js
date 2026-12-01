// Pictures of imported events (claude/prompt_fienta_imports.md, 5.1): pure helpers
// shared by supabase/functions/sync-fienta-events and tests/image-probe.test.js.
// No libraries: the edge function runs in Deno and the tests in Node.
//
// A picture is used only when it comes from Fienta's image service, is a real JPEG,
// PNG or WebP file (the first bytes, not only the header the server sends), is at most
// 3 MB, at least 640×240 and not narrower than 0.4 or wider than 4 (width / height).
// The size is read from the file itself: JPEG SOF, PNG IHDR, WebP VP8 / VP8L / VP8X.

export const MAX_IMAGE_BYTES=3*1024*1024;
export const MIN_WIDTH=640;
export const MIN_HEIGHT=240;
export const MIN_RATIO=0.4;
export const MAX_RATIO=4;
export const IMAGE_PREFIX='imports/fienta/';

const EXT={jpeg:'jpg',png:'png',webp:'webp'};
const MIME={jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
export const imageMime=type=>MIME[type]||'';

// Only https://fienta.com/cf/img/… (no other host, port or credentials: the import
// must not be made to fetch anything else).
export function allowedImageUrl(value){
 let url;
 try{url=new URL(String(value||''));}catch{return false;}
 return url.protocol==='https:'&&url.hostname==='fienta.com'&&url.port===''&&!url.username&&!url.password
  &&url.pathname.startsWith('/cf/img/');
}

const at=(b,i)=>i<b.length?b[i]:-1;
const ascii=(b,i,n)=>String.fromCharCode(...Array.from(b.subarray?b.subarray(i,i+n):b.slice(i,i+n)));

export function sniffImage(bytes){
 const b=bytes||[];
 if(at(b,0)===0xFF&&at(b,1)===0xD8&&at(b,2)===0xFF)return 'jpeg';
 if(at(b,0)===0x89&&ascii(b,1,3)==='PNG'&&at(b,4)===0x0D&&at(b,5)===0x0A&&at(b,6)===0x1A&&at(b,7)===0x0A)return 'png';
 if(b.length>=12&&ascii(b,0,4)==='RIFF'&&ascii(b,8,4)==='WEBP')return 'webp';
 return null;
}

// JPEG start-of-frame markers (baseline, progressive, lossless, arithmetic).
const SOF=new Set([0xC0,0xC1,0xC2,0xC3,0xC5,0xC6,0xC7,0xC9,0xCA,0xCB,0xCD,0xCE,0xCF]);
function jpegSize(b){
 let i=2;
 while(i+3<b.length){
  if(b[i]!==0xFF)return null;
  let marker=b[i+1];
  while(marker===0xFF&&i+2<b.length){i++;marker=b[i+1];}
  i+=2;
  // Markers without a length.
  if(marker===0x01||(marker>=0xD0&&marker<=0xD9))continue;
  if(i+1>=b.length)return null;
  const length=(b[i]<<8)|b[i+1];
  if(length<2)return null;
  if(SOF.has(marker)){
   if(i+6>=b.length)return null;
   return {height:(b[i+3]<<8)|b[i+4],width:(b[i+5]<<8)|b[i+6]};
  }
  if(marker===0xDA)return null; // image data before any frame header
  i+=length;
 }
 return null;
}
function pngSize(b){
 if(b.length<24||ascii(b,12,4)!=='IHDR')return null;
 const u32=i=>((b[i]<<24)>>>0)+(b[i+1]<<16)+(b[i+2]<<8)+b[i+3];
 return {width:u32(16),height:u32(20)};
}
function webpSize(b){
 if(b.length<21)return null;
 const chunk=ascii(b,12,4);
 if(chunk==='VP8 '){
  if(b.length<30||b[23]!==0x9D||b[24]!==0x01||b[25]!==0x2A)return null;
  return {width:(b[26]|(b[27]<<8))&0x3FFF,height:(b[28]|(b[29]<<8))&0x3FFF};
 }
 if(chunk==='VP8L'){
  if(b.length<25||b[20]!==0x2F)return null;
  return {width:1+(((b[22]&0x3F)<<8)|b[21]),height:1+(((b[24]&0x0F)<<10)|(b[23]<<2)|((b[22]&0xC0)>>6))};
 }
 if(chunk==='VP8X'){
  if(b.length<30)return null;
  return {width:1+(b[24]|(b[25]<<8)|(b[26]<<16)),height:1+(b[27]|(b[28]<<8)|(b[29]<<16))};
 }
 return null;
}

// {type,width,height} from the first bytes of a file, or null.
export function imageSize(bytes){
 const b=bytes||[];
 const type=sniffImage(b);
 const size=type==='jpeg'?jpegSize(b):type==='png'?pngSize(b):type==='webp'?webpSize(b):null;
 return size&&size.width>0&&size.height>0?{type,...size}:null;
}

const TYPE_OF_MIME={'image/jpeg':'jpeg','image/jpg':'jpeg','image/pjpeg':'jpeg','image/png':'png','image/webp':'webp'};

// The whole check of one download. {ok:true,type,ext,mime,width,height} or {ok:false,reason}.
export function checkImage({status,contentType,bytes,total}){
 if(status!==200)return {ok:false,reason:'http_'+status};
 const size=Number(total??bytes?.length??0);
 if(size>MAX_IMAGE_BYTES)return {ok:false,reason:'too_large'};
 const type=sniffImage(bytes);
 if(!type)return {ok:false,reason:'not_image'};
 const declared=TYPE_OF_MIME[String(contentType||'').split(';')[0].trim().toLowerCase()];
 if(declared!==type)return {ok:false,reason:'type_mismatch'};
 const dims=imageSize(bytes);
 if(!dims)return {ok:false,reason:'no_size'};
 if(dims.width<MIN_WIDTH||dims.height<MIN_HEIGHT)return {ok:false,reason:'too_small'};
 const ratio=dims.width/dims.height;
 if(ratio<MIN_RATIO||ratio>MAX_RATIO)return {ok:false,reason:'bad_ratio'};
 return {ok:true,type,ext:EXT[type],mime:MIME[type],width:dims.width,height:dims.height};
}

// Storage path of an imported picture: one folder per event, the file named by its content.
export function imagePath(eventId,hashHex,ext){
 return IMAGE_PREFIX+String(eventId)+'/'+String(hashHex).slice(0,12)+'.'+ext;
}

// How the cards would show a picture of this width/height (the rule of lib/cover-fit.js,
// repeated here for the dry run; tests/image-probe.test.js keeps them equal).
export const CARD_RATIO=16/9;
export function cardFit(width,height,frame=CARD_RATIO){
 if(!(width>0&&height>0))return 'cover';
 const r=width/height;
 return r>=0.6*frame&&r<=1.6*frame?'cover':'contain';
}
