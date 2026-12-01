import test from 'node:test';
import assert from 'node:assert/strict';
import {allowedImageUrl,cardFit,checkImage,imagePath,imageSize,sniffImage,MAX_IMAGE_BYTES} from '../supabase/functions/_shared/image-probe.js';
import {FRAMES,coverFit} from '../lib/cover-fit.js';

const u16be=n=>[(n>>8)&255,n&255];
const u32be=n=>[(n>>>24)&255,(n>>16)&255,(n>>8)&255,n&255];
const u24le=n=>[n&255,(n>>8)&255,(n>>16)&255];
const text=s=>[...s].map(c=>c.charCodeAt(0));

// Smallest headers that carry a size: enough for the reader, not real pictures.
function jpeg(width,height,{progressive=false,fill=false}={}){
 const app0=[0xFF,0xE0,...u16be(16),...text('JFIF'),0,1,1,0,0,1,0,1,0,0];
 const exif=[0xFF,0xE1,...u16be(8),...text('Exif'),0,0];
 const sof=[0xFF,...(fill?[0xFF]:[]),progressive?0xC2:0xC0,...u16be(17),8,...u16be(height),...u16be(width),3,1,0x22,0,2,0x11,1,3,0x11,1];
 return new Uint8Array([0xFF,0xD8,...app0,...exif,...sof,0xFF,0xDA,0,2]);
}
function png(width,height){
 return new Uint8Array([0x89,...text('PNG'),0x0D,0x0A,0x1A,0x0A,...u32be(13),...text('IHDR'),...u32be(width),...u32be(height),8,6,0,0,0]);
}
function webpX(width,height){
 return new Uint8Array([...text('RIFF'),...u32be(0),...text('WEBP'),...text('VP8X'),10,0,0,0,0,0,0,0,...u24le(width-1),...u24le(height-1)]);
}
function webpLossy(width,height){
 return new Uint8Array([...text('RIFF'),0,0,0,0,...text('WEBP'),...text('VP8 '),0,0,0,0,0,0,0,0x9D,0x01,0x2A,width&255,(width>>8)&0x3F,height&255,(height>>8)&0x3F]);
}
function webpLossless(width,height){
 const w=width-1,h=height-1;
 const b0=w&255,b1=((w>>8)&0x3F)|((h&3)<<6),b2=(h>>2)&255,b3=(h>>10)&0x0F;
 return new Uint8Array([...text('RIFF'),0,0,0,0,...text('WEBP'),...text('VP8L'),0,0,0,0,0x2F,b0,b1,b2,b3,0]);
}

test('file type from the first bytes',()=>{
 assert.equal(sniffImage(jpeg(10,10)),'jpeg');
 assert.equal(sniffImage(png(10,10)),'png');
 assert.equal(sniffImage(webpX(10,10)),'webp');
 assert.equal(sniffImage(new Uint8Array(text('<!DOCTYPE html><html>'))),null);
 assert.equal(sniffImage(new Uint8Array([])),null);
});

test('size from JPEG, PNG and the three WebP kinds',()=>{
 assert.deepEqual(imageSize(jpeg(1070,600)),{type:'jpeg',width:1070,height:600});
 assert.deepEqual(imageSize(jpeg(1070,1513,{progressive:true})),{type:'jpeg',width:1070,height:1513});
 assert.deepEqual(imageSize(jpeg(800,300,{fill:true})),{type:'jpeg',width:800,height:300},'fill bytes before a marker');
 assert.deepEqual(imageSize(png(1070,1070)),{type:'png',width:1070,height:1070});
 assert.deepEqual(imageSize(webpX(1070,300)),{type:'webp',width:1070,height:300});
 assert.deepEqual(imageSize(webpLossy(1000,562)),{type:'webp',width:1000,height:562});
 assert.deepEqual(imageSize(webpLossless(1070,601)),{type:'webp',width:1070,height:601});
});

test('broken files give no size',()=>{
 assert.equal(imageSize(jpeg(1070,600).slice(0,30)),null,'cut before the frame header');
 assert.equal(imageSize(new Uint8Array([0xFF,0xD8,0xFF,0xDA,0,2,1,2,3])),null,'image data before any frame header');
 assert.equal(imageSize(png(1070,600).slice(0,20)),null);
 assert.equal(imageSize(new Uint8Array([...text('RIFF'),0,0,0,0,...text('WEBP'),...text('ALPH')])),null);
});

test('the whole check: status, type, size, limits',()=>{
 const ok=checkImage({status:200,contentType:'image/jpeg',bytes:jpeg(1070,600)});
 assert.deepEqual(ok,{ok:true,type:'jpeg',ext:'jpg',mime:'image/jpeg',width:1070,height:600});
 assert.equal(checkImage({status:404,contentType:'text/html',bytes:new Uint8Array()}).reason,'http_404');
 assert.equal(checkImage({status:200,contentType:'image/jpeg',bytes:new Uint8Array(text('<html>not a picture</html>'))}).reason,'not_image','HTML sent as image/jpeg');
 assert.equal(checkImage({status:200,contentType:'image/png',bytes:jpeg(1070,600)}).reason,'type_mismatch');
 assert.equal(checkImage({status:200,contentType:'image/jpeg',bytes:jpeg(1070,600),total:MAX_IMAGE_BYTES+1}).reason,'too_large');
 assert.equal(checkImage({status:200,contentType:'image/jpeg',bytes:jpeg(400,300)}).reason,'too_small');
 assert.equal(checkImage({status:200,contentType:'image/jpeg',bytes:jpeg(1070,200)}).reason,'too_small');
 assert.equal(checkImage({status:200,contentType:'image/jpeg',bytes:jpeg(3000,700)}).reason,'bad_ratio','wider than 4:1');
 assert.equal(checkImage({status:200,contentType:'image/png',bytes:png(700,1800)}).reason,'bad_ratio','narrower than 0.4');
 assert.equal(checkImage({status:200,contentType:'image/webp; charset=binary',bytes:webpX(1070,1070)}).ok,true);
 assert.equal(checkImage({status:200,contentType:'image/jpeg',bytes:jpeg(1070,600).slice(0,30)}).reason,'no_size');
});

test('only Fienta image service addresses are fetched',()=>{
 assert.equal(allowedImageUrl('https://fienta.com/cf/img/?width=1070&format=jpeg&gcs=true&file=/org/565/a.jpg'),true);
 assert.equal(allowedImageUrl('http://fienta.com/cf/img/?file=a.jpg'),false);
 assert.equal(allowedImageUrl('https://fienta.com.evil.lv/cf/img/a.jpg'),false);
 assert.equal(allowedImageUrl('https://evil.lv/cf/img/a.jpg'),false);
 assert.equal(allowedImageUrl('https://fienta.com:8443/cf/img/a.jpg'),false);
 assert.equal(allowedImageUrl('https://user:pw@fienta.com/cf/img/a.jpg'),false);
 assert.equal(allowedImageUrl('https://fienta.com/api/v1/public/events'),false);
 assert.equal(allowedImageUrl('not a url'),false);
 assert.equal(allowedImageUrl(null),false);
});

test('storage path: one folder per event, the file named by its content',()=>{
 assert.equal(imagePath('7f0e2a4c-0d5b-4c43-9a8e-2f6a1f0b9c11','0123456789abcdef0123','jpg'),
  'imports/fienta/7f0e2a4c-0d5b-4c43-9a8e-2f6a1f0b9c11/0123456789ab.jpg');
});

test('the dry run uses the same fit rule as the cards',()=>{
 for(const [w,h] of [[1070,600],[1070,1070],[1070,1513],[1070,300],[1070,801],[1070,340],[640,640],[0,0]]){
  assert.equal(cardFit(w,h),coverFit(w,h,FRAMES.card),w+'×'+h);
 }
});
