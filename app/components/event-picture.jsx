'use client';
import {useEffect,useRef,useState} from 'react';
import {cardImage} from '../../lib/discovery-card.js';
import {coverSize,pageWhole} from '../../lib/cover-fit.js';
import {topicArt} from '../../lib/topic-art.js';
import './event-card.css';

// The event's own picture shown whole on its page, when it would not fill the low
// strip at the top (a poster, a square, a wide banner; lib/cover-fit.js pageWhole).
// The space is reserved from the stored width and height, so nothing moves while it
// loads; a picture that fails to load takes no space.
export default function EventPicture({event}){
 const [broken,setBroken]=useState(false),imgRef=useRef(null);
 useEffect(()=>{const img=imgRef.current;if(img&&img.complete&&!img.naturalWidth)setBroken(true);},[]);
 const image=cardImage(event),size=image?coverSize(event):null;
 if(broken||!size||!pageWhole(size.width,size.height))return null;
 return <figure className="meets-event-picture" style={{'--ec-fill':topicArt(event).color}}>
  <img ref={imgRef} src={image} alt="" width={size.width} height={size.height} loading="lazy" decoding="async" onError={()=>setBroken(true)}
   style={{aspectRatio:size.width+' / '+size.height,width:'min(100%, calc(min(78vh, 720px) * '+(size.width/size.height).toFixed(4)+'))'}}/>
 </figure>;
}
