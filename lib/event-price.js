// The price of an event as the site shows it (UX audit 24.12.2026, round 3): one label for
// the card, the facts, the invitation and the flyer, and the source's own words once in the
// facts when they say more than the amount. Pure; tests in tests/event-price.test.js.
//
// The label is short (at most 24 characters): "Bezmaksas", "8 €", "no 15,50 €", "10–12 €",
// "bez maksas vai no 35 €", "Maksas". Cents always have two digits, whole euros none.
// "0.00 eiro" reads as "Bezmaksas" on the page only; price_status in the database stays.

export const PRICE_LABEL_MAX=24;
const L='a-zāčēģīķļņšūž';
// Source texts that say nothing about the price.
const SAYS_NOTHING=/^(nav norādīt|nav zinām|nav pārbaudīt|dažādi nosacījumi|skatīt avot)/i;
const FREE=new RegExp('(?<!['+L+'])(?:bez\\s*maksas|bezmaksas|free|tasuta|nemokam)','i');
const FROM=new RegExp('(?<!['+L+'])(?:from|no|sākot|alates|nuo|starting)(?!['+L+'])','i');
const NUM='(\\d{1,5}(?:[.,]\\d{1,2})?)';
const CUR='(?:€|eur(?:o|os)?(?!['+L+'])|eiro(?!['+L+']))';
const DASH='\\s*[-–—]\\s*';
const RANGE_AFTER=new RegExp(NUM+DASH+NUM+'\\s*'+CUR,'gi');
const RANGE_BEFORE=new RegExp(CUR+'\\s*'+NUM+DASH+NUM,'gi');
const AFTER=new RegExp(NUM+'\\s*'+CUR,'gi');
const BEFORE=new RegExp(CUR+'\\s*'+NUM,'gi');

const number=text=>Number(String(text).replace(',','.'));
const finite=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))&&Number(value)>=0;

// "15,50", "9", "0,75": cents with two digits, whole euros without.
export function euroAmount(value){
 const n=Math.round(Number(value)*100)/100;
 return Number.isInteger(n)?String(n):n.toFixed(2).replace('.',',');
}

// The source text, or '' when it says nothing about the price.
function sourceText(event){
 const text=String(event?.price_text??'').replace(/\s+/g,' ').trim();
 return text&&!SAYS_NOTHING.test(text)?text:'';
}

// What the text says: the amounts it names, a range ("10–12 €"), whether it says "free" or "from".
export function readPriceText(text){
 let rest=String(text||'');
 const amounts=[];let range=null;
 for(const re of [RANGE_AFTER,RANGE_BEFORE]){
  rest=rest.replace(re,(_,a,b)=>{const x=number(a),y=number(b);if(!range)range=[Math.min(x,y),Math.max(x,y)];amounts.push(x,y);return ' ';});
 }
 for(const re of [AFTER,BEFORE])rest=rest.replace(re,(_,a)=>{amounts.push(number(a));return ' ';});
 return {amounts:amounts.filter(Number.isFinite),range,free:FREE.test(text||''),from:FROM.test(text||''),rest};
}

function fit(label,low){
 if(label.length<=PRICE_LABEL_MAX)return label;
 const short='no '+euroAmount(low)+' €';
 return short.length<=PRICE_LABEL_MAX?short:euroAmount(low)+' €';
}

// The label for the card, the facts and the invitation; '' when nothing is known.
export function priceLabel(event){
 if(!event)return '';
 if(event.price_status==='free')return 'Bezmaksas';
 const text=sourceText(event);
 const read=readPriceText(text);
 const all=[event.price_min,event.price_max].filter(finite).map(Number).concat(read.amounts);
 const positive=all.filter(n=>n>0);
 if(!positive.length){
  if(all.length||read.free)return 'Bezmaksas';
  return text?'Maksas':'';
 }
 const low=Math.min(...positive),high=Math.max(...positive);
 if(read.free||all.some(n=>n===0))return fit('bez maksas vai no '+euroAmount(low)+' €',low);
 if(read.range&&read.range[0]===low&&read.range[1]===high&&high>low)return fit(euroAmount(low)+'–'+euroAmount(high)+' €',low);
 if(high>low||read.from)return fit('no '+euroAmount(low)+' €',low);
 return euroAmount(low)+' €';
}

// The source's own words, once, as a line in the facts: only when they say more than the
// amount ("Dalības maksa – 9,00 EUR, skolēniem bez maksas"); '' otherwise.
export function priceDetail(event){
 const text=sourceText(event);
 if(!text)return '';
 const rest=readPriceText(text).rest
  .replace(new RegExp('(?<!['+L+'])(?:from|no|sākot|alates|nuo|starting|cena|price|hind|kaina|ieeja|biļete|biļetes)(?!['+L+'])','gi'),' ')
  .replace(new RegExp('(?<!['+L+'])(?:bez\\s*maksas|bezmaksas|free)(?!['+L+'])','gi'),' ')
  .replace(/[^\p{L}]+/gu,'');
 if(rest.length<3)return '';
 return text.length>300?text.slice(0,297).replace(/\s+\S*$/,'')+'…':text;
}

// Free or paid as the label shows it, for counts and filters that must agree with the card:
// 'free', 'paid' or '' (unknown).
export function priceKind(event){
 const label=priceLabel(event);
 if(label==='Bezmaksas')return 'free';
 if(label)return 'paid';
 return event?.price_status==='paid'||event?.price_status==='mixed'?'paid':'';
}

// A price choice in the filters (?price=), so the filter never contradicts the card:
// "free" is what the card shows as "Bezmaksas"; "paid" what it shows with an amount or "Maksas"
// (on the map also partly paid); "unknown" no price at all.
export function matchesPriceChoice(event,choice,{paidIncludesMixed=false}={}){
 if(!choice)return true;
 const kind=priceKind(event);
 if(choice==='free')return kind==='free';
 if(choice==='paid')return kind==='paid'&&(paidIncludesMixed||event?.price_status!=='mixed');
 if(choice==='mixed')return event?.price_status==='mixed'&&kind!=='free';
 if(choice==='unknown')return kind==='';
 return event?.price_status===choice;
}
