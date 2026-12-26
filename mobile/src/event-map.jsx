import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Linking,StyleSheet,View,useWindowDimensions} from 'react-native';
import {WebView} from 'react-native-webview';
import page from './map-page.generated.js';
import SystemMap,{LATVIA} from './system-map.jsx';
import {mapGroups} from './map-groups.js';
import {C,tone} from './theme.js';
import {eventTopicIcon} from '../../lib/event-map-icons.js';
import {iconSvg} from '../../lib/icon-paths.js';
import {isWholeCountry} from '../../lib/location-choice.js';
import {countLabel} from '../../lib/map-nearby.js';

const PIN_GAP=42,CLOSE=.06,WAIT=12000;
const COUNTRY=[[20.9,55.65],[28.3,58.1]];
// JSON inside a script: these two characters end a line in older engines.
const code=value=>JSON.stringify(value).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');

// The website's map (MapLibre with OpenFreeMap's OpenStreetMap tiles) in a web view, which
// works in Expo Go too. When it cannot start, the phone's own map takes its place.
export default function EventMap(props){
 const [broken,setBroken]=useState(false);
 const fail=useCallback(()=>setBroken(true),[]);
 return broken?<SystemMap {...props}/>:<SiteMap {...props} onFail={fail}/>;
}

function SiteMap({events,choice,today,picked,onPick,top,bottom,onFail}){
 const web=useRef(null),{width}=useWindowDimensions(),[region,setRegion]=useState(LATVIA),[booted,setBooted]=useState(false),[ready,setReady]=useState(false);
 const call=useCallback((name,...args)=>web.current?.injectJavaScript('window.meetsMap&&window.meetsMap.'+name+'('+args.map(code).join(',')+');true;'),[]);
 const groups=useMemo(()=>{
  const {latitude,longitude,longitudeDelta}=region,reach=longitudeDelta*1.2;
  return mapGroups(events.filter(e=>Math.abs(e.latitude-latitude)<reach&&Math.abs(e.longitude-longitude)<reach),today,PIN_GAP*longitudeDelta*.545/width);
 },[events,today,region,width]);
 useEffect(()=>{if(ready)return;const timer=setTimeout(onFail,WAIT);return()=>clearTimeout(timer);},[ready,onFail]);
 useEffect(()=>{if(booted)call('pad',{top,bottom});},[booted,call,top,bottom]);
 useEffect(()=>{
  if(!booted)return;
  if(choice&&!isWholeCountry(choice))call('fit',[[choice.lon-.5,choice.lat-.27],[choice.lon+.5,choice.lat+.27]]);
  else call('fit',COUNTRY);
 },[booted,call,choice]);
 useEffect(()=>{
  if(!booted)return;
  call('pins',groups.map(g=>{
   const on=picked?.key===g.key,n=g.events.length,color=!on&&g.tone!=='today'?C.tinte:C.white;
   return {key:g.key,lat:g.lat,lon:g.lon,n,on,color,bg:on?C.tinte:tone(g.tone).pin,label:g.title+', '+countLabel(n),svg:n===1?iconSvg(eventTopicIcon(g.events[0]).icon,18):''};
  }));
 },[booted,call,groups,picked?.key]);
 function press(key){
  const g=groups.find(x=>x.key===key);
  if(!g)return;
  if(!g.spread||region.longitudeDelta<=CLOSE){onPick(g);return;}
  onPick(null);
  const lats=g.events.map(e=>Number(e.latitude)),lons=g.events.map(e=>Number(e.longitude));
  call('fit',[[Math.min(...lons),Math.min(...lats)],[Math.max(...lons),Math.max(...lats)]],16);
 }
 function message(event){
  let m;try{m=JSON.parse(event.nativeEvent.data);}catch{return;}
  if(m.type==='boot')setBooted(true);
  else if(m.type==='ready')setReady(true);
  else if(m.type==='error')onFail();
  else if(m.type==='region')setRegion({latitude:m.latitude,longitude:m.longitude,latitudeDelta:m.latitudeDelta,longitudeDelta:m.longitudeDelta});
  else if(m.type==='pin')press(m.key);
  else if(m.type==='tap')onPick(null);
 }
 return <View style={s.back}><WebView ref={web} source={{html:page,baseUrl:'https://meets.lv/'}} originWhitelist={['*']} onMessage={message} onError={onFail} onContentProcessDidTerminate={onFail} onRenderProcessGone={onFail}
  // The map's own page stays; the links of its credits open in the browser.
  onShouldStartLoadWithRequest={r=>{if(r.navigationType!=='click')return true;Linking.openURL(r.url).catch(()=>{});return false;}}
  scrollEnabled={false} bounces={false} overScrollMode="never" setSupportMultipleWindows={false} style={s.web}/></View>;
}
const s=StyleSheet.create({back:{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:'#f2f3f0'},web:{flex:1,backgroundColor:'transparent'}});
