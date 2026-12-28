// Small drawings on the door pages, in the brand's colours (app/meets-theme.css tokens).
const PIN='M0 -60 C-22 -60 -38 -43 -38 -22 C-38 6 0 40 0 40 C0 40 38 6 38 -22 C38 -43 22 -60 0 -60 Z';
function Pin({x,y,size,main=false}){
 return <g transform={`translate(${x} ${y}) scale(${size})`}><path d={PIN} fill={main?'var(--roza)':'white'}/><circle cy="-22" r="13" fill={main?'white':'var(--navy)'}/></g>;
}
// The handbook's pins: three to five, one bigger in rozā, the others white.
export function PinMap(){
 return <svg className="door-map" viewBox="0 0 560 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <g fill="none" stroke="white" strokeLinecap="round">
   <path d="M-20 150C90 120 150 170 260 128S430 60 600 84" strokeOpacity=".3" strokeWidth="13"/>
   <path d="M60 -20C80 60 130 100 128 220M330 -20C318 50 350 120 420 220M-20 44C120 60 220 30 330 52S500 20 600 6M210 220C220 170 200 120 236 -20M480 -20C470 60 500 150 590 200" strokeOpacity=".13" strokeWidth="4"/>
  </g>
  <Pin x={96} y={84} size={.42}/><Pin x={196} y={160} size={.34}/><Pin x={462} y={92} size={.42}/><Pin x={296} y={112} size={.86} main/>
 </svg>;
}
function Qr(){
 return <><g fill="none" stroke="var(--tinte)" strokeWidth="4"><rect x="88" y="104" width="14" height="14"/><rect x="120" y="104" width="14" height="14"/><rect x="88" y="134" width="14" height="14"/></g>
  <path d="M108 104h6v6h-6zM108 116h6v8h-6zM118 126h8v6h-8zM130 126h6v10h-6zM108 132h6v18h-6zM120 138h6v12h-6zM130 142h6v8h-6zM88 124h8v4h-8z" fill="var(--tinte)"/></>;
}
const cells=(list,w,h,fill)=>list.map(([x,y])=><rect key={x+'-'+y} x={x} y={y} width={w} height={h} rx="5" fill={fill}/>);
const PAGE='M0 10A10 10 0 0 1 10 0H260A10 10 0 0 1 270 10V152H0Z',BAR='M0 10A10 10 0 0 1 10 0H260A10 10 0 0 1 270 10V22H0Z';
export function SiteCalendar(){
 return <svg viewBox="0 0 270 152"><path d={PAGE} fill="white"/><path d={BAR} fill="var(--tinte)"/><rect x="16" y="35" width="80" height="8" rx="4" fill="var(--tinte)"/>
  {cells([[16,56],[64,56],[160,56],[208,56],[16,100],[112,100],[160,100]],44,38,'var(--migla)')}{cells([[112,56],[64,100],[208,100]],44,38,'var(--karmins)')}</svg>;
}
export function Flyer(){
 return <svg viewBox="0 0 150 156"><path d="M0 0H150V156H0Z" fill="white"/><rect x="14" y="14" width="122" height="50" rx="4" fill="var(--navy)"/><Pin x={75} y={42} size={.42} main/>
  <rect x="14" y="74" width="96" height="9" rx="4" fill="var(--tinte)"/><rect x="14" y="89" width="60" height="6" rx="3" fill="var(--beidzies)"/><Qr/></svg>;
}
export function PhoneSchedule(){
 return <svg viewBox="0 0 120 156"><path d="M0 18A18 18 0 0 1 18 0H102A18 18 0 0 1 120 18V156H0Z" fill="var(--navy)"/><path d="M7 20A12 12 0 0 1 19 8H101A12 12 0 0 1 113 20V156H7Z" fill="white"/>
  <rect x="18" y="24" width="56" height="8" rx="4" fill="var(--tinte)"/>{cells([[18,46],[18,76],[18,136]],84,24,'var(--migla)')}{cells([[18,106]],84,24,'var(--karmins)')}</svg>;
}
const WEEK=[[12,32],[12,60],[57,32],[57,60],[57,88],[102,32],[147,32],[147,60]];
export function WallSheet(){
 return <svg className="is-sheet" viewBox="0 0 200 142"><path d="M0 0H200V142H0Z" fill="white"/><rect x="12" y="12" width="70" height="8" rx="4" fill="var(--tinte)"/>{cells(WEEK,40,22,'var(--migla)')}
  <g transform="translate(103 40) scale(.62)"><Qr/></g></svg>;
}
export function SiteSchedule(){
 return <svg viewBox="0 0 270 152"><path d={PAGE} fill="white"/><path d={BAR} fill="var(--tinte)"/><rect x="16" y="38" width="66" height="7" rx="3" fill="var(--beidzies)"/>{cells([[16,53],[16,68]],52,7,'var(--migla)')}
  <path d="M104 152V44a8 8 0 0 1 8-8H246a8 8 0 0 1 8 8V152" fill="none" stroke="var(--karmins)" strokeWidth="2.5"/>{cells([[116,50],[160,50],[204,50],[116,82],[204,82],[160,114]],38,24,'var(--migla)')}</svg>;
}
