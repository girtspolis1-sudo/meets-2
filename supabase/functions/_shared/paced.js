// Requests to one site, one after another and at least delayMs apart, as its robots.txt asks (Crawl-delay).
// paced(5000) gives a function that takes a request and starts it when its turn comes; without a delay the
// request starts at once. A request that fails does not hold up the next ones.
export function paced(delayMs,{now=Date.now,wait=ms=>new Promise(done=>setTimeout(done,ms))}={}){
 if(!delayMs)return start=>start();
 let turn=Promise.resolve(),last=-Infinity;
 return start=>{
  turn=turn.then(async()=>{
   const left=last+delayMs-now();
   if(left>0)await wait(left);
   last=now();
  });
  return turn.then(start);
 };
}
