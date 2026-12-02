import test from 'node:test';
import assert from 'node:assert/strict';
import {SITE_SOCIAL,siteSocialLinks} from '../lib/site-social.js';
import {siFacebook,siInstagram} from 'simple-icons';

test('site social accounts: Facebook and Instagram, in that order',()=>{
 assert.deepEqual(SITE_SOCIAL.map(s=>s.network),['facebook','instagram']);
 for(const s of siteSocialLinks())assert.match(s.url,/^https:\/\/(www\.)?(facebook|instagram)\.com\//,s.network);
});

test('site social links: only usable links of the right network are shown',()=>{
 assert.deepEqual(siteSocialLinks([
  {network:'facebook',label:'Facebook',url:'facebook.com/meetslv'},
  {network:'instagram',label:'Instagram',url:'@meets.lv'}
 ]).map(s=>s.url),['https://facebook.com/meetslv','https://instagram.com/meets.lv']);
 assert.deepEqual(siteSocialLinks([
  {network:'facebook',label:'Facebook',url:''},
  {network:'instagram',label:'Instagram',url:'https://example.com/meets'},
  {network:'facebook',label:'Facebook',url:'javascript:alert(1)'}
 ]),[]);
 assert.deepEqual(siteSocialLinks(null),[]);
});

test('brand marks exist for both networks',()=>{
 for(const mark of [siFacebook,siInstagram])assert.match(mark.path,/^M/);
});
