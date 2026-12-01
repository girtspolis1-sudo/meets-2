import test from 'node:test';
import assert from 'node:assert/strict';
import {FRAMES,coverFit,coverSize,coverUrl,fitAttributes,isCoverPath,pageWhole} from '../lib/cover-fit.js';

test('cover between 0.6 and 1.6 times the frame ratio, otherwise contain',()=>{
 const R=FRAMES.card;
 assert.equal(coverFit(1070,600,R),'cover','16:9 photo');
 assert.equal(coverFit(1070,801,R),'cover','4:3 photo');
 assert.equal(coverFit(1070,1070,R),'contain','square');
 assert.equal(coverFit(1070,1513,R),'contain','poster');
 assert.equal(coverFit(1070,400,R),'cover','2.7:1 wide photo');
 assert.equal(coverFit(1070,300,R),'contain','3.6:1 banner');
 // The edges belong to cover.
 assert.equal(coverFit(0.6*R*1000,1000,R),'cover');
 assert.equal(coverFit(1.6*R*1000,1000,R),'cover');
 assert.equal(coverFit(0.59*R*1000,1000,R),'contain');
});

test('the low map card and the event page have their own frames',()=>{
 assert.equal(coverFit(1070,430,FRAMES.strip),'cover','2.5:1 on 16:5');
 assert.equal(coverFit(1070,600,FRAMES.strip),'contain','16:9 on 16:5 would lose almost half its height');
 assert.equal(coverFit(1070,801,FRAMES.pageNarrow),'cover');
 assert.equal(coverFit(1070,801,FRAMES.pageWide),'contain');
 assert.deepEqual(fitAttributes(1070,600),{'data-fit-card':'cover','data-fit-strip':'contain','data-fit-page-narrow':'cover','data-fit-page-wide':'cover'});
 assert.deepEqual(fitAttributes(1070,1513),{'data-fit-card':'contain','data-fit-strip':'contain','data-fit-page-narrow':'contain','data-fit-page-wide':'contain'});
});

test('no size known: cover, as before',()=>{
 assert.equal(coverFit(null,null,FRAMES.card),'cover');
 assert.equal(coverFit(0,600,FRAMES.card),'cover');
 assert.equal(coverFit('x',600,FRAMES.card),'cover');
 assert.deepEqual(fitAttributes(undefined,undefined),{'data-fit-card':'cover','data-fit-strip':'cover','data-fit-page-narrow':'cover','data-fit-page-wide':'cover'});
 assert.equal(coverSize({}),null);
 assert.equal(coverSize({cover_width:0,cover_height:600}),null);
 assert.deepEqual(coverSize({cover_width:1070,cover_height:600}),{width:1070,height:600});
});

test('public picture paths: uploads and imported pictures only',()=>{
 assert.equal(isCoverPath('2b1f0c9e-1111-4222-8333-444455556666/3c2f0c9e-1111-4222-8333-444455556666/4d3f0c9e-1111-4222-8333-444455556666.jpg'),true);
 assert.equal(isCoverPath('imports/fienta/7f0e2a4c-0d5b-4c43-9a8e-2f6a1f0b9c11/0123456789ab.jpg'),true);
 assert.equal(isCoverPath('imports/fienta/7f0e2a4c-0d5b-4c43-9a8e-2f6a1f0b9c11/../../x.jpg'),false);
 assert.equal(isCoverPath('imports/other/7f0e2a4c-0d5b-4c43-9a8e-2f6a1f0b9c11/0123456789ab.jpg'),false);
 assert.equal(isCoverPath('imports/fienta/7f0e2a4c-0d5b-4c43-9a8e-2f6a1f0b9c11/0123456789ab.gif'),false);
 assert.equal(isCoverPath('https://evil.lv/x.jpg'),false);
 assert.equal(coverUrl('https://x.supabase.co','imports/fienta/7f0e2a4c-0d5b-4c43-9a8e-2f6a1f0b9c11/0123456789ab.webp'),
  'https://x.supabase.co/storage/v1/object/public/meets-event-images/imports/fienta/7f0e2a4c-0d5b-4c43-9a8e-2f6a1f0b9c11/0123456789ab.webp');
 assert.equal(coverUrl('','imports/fienta/7f0e2a4c-0d5b-4c43-9a8e-2f6a1f0b9c11/0123456789ab.webp'),'');
});

test('event page: a picture that does not fill the top on a phone or a wide screen goes whole below',()=>{
 assert.equal(pageWhole(1070,600),false,'16:9 fills both');
 assert.equal(pageWhole(1070,801),true,'4:3 would lose half its height on a wide screen');
 assert.equal(pageWhole(1070,1513),true,'poster');
 assert.equal(pageWhole(1070,300),true,'banner on a phone');
 assert.equal(pageWhole(undefined,undefined),false,'no size: the top, as before');
});
