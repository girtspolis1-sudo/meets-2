// Preload for `next start` (NODE_OPTIONS="--import <this file>"): moves the server's clock by
// CLOCK_SHIFT_MS, so a page can be rendered "an hour later" on the same data (isr-diff.mjs).
const shift=Number(process.env.CLOCK_SHIFT_MS||0);
if(shift){
 const Real=Date,now=Real.now.bind(Real);
 Real.now=()=>now()+shift;
 globalThis.Date=new Proxy(Real,{
  construct(target,args){return args.length?Reflect.construct(target,args):new target(now()+shift);},
  apply(target,self,args){return new target(now()+shift).toString();}
 });
}
