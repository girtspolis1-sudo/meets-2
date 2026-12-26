import {useEffect,useMemo,useRef,useState} from 'react';
import {Platform,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import MapView,{Marker} from 'react-native-maps';
import Icon from './icon.jsx';
import {mapGroups} from './map-groups.js';
import {C,F,tone} from './theme.js';
import {eventTopicIcon} from '../../lib/event-map-icons.js';
import {isWholeCountry} from '../../lib/location-choice.js';
import {countLabel} from '../../lib/map-nearby.js';

// All of Latvia, a little south of its middle so that it sits above the card and the menu.
export const LATVIA={latitude:56.55,longitude:24.6,latitudeDelta:3.2,longitudeDelta:8.1};
const PIN_GAP=42;
// Closer than this a pin with several places opens its list instead of zooming in.
const CLOSE=.06;

// The fallback: the phone's own map (Apple Maps on iOS, Google Maps on Android). Both work in Expo Go
// without a key; an Android store build needs a Google Maps key.
export default function SystemMap({events,choice,today,picked,onPick}){
 const map=useRef(null),{width}=useWindowDimensions(),[region,setRegion]=useState(LATVIA);
 const groups=useMemo(()=>{
  const {latitude,longitude,longitudeDelta}=region,reach=longitudeDelta*1.2;
  const near=events.filter(e=>Math.abs(e.latitude-latitude)<reach&&Math.abs(e.longitude-longitude)<reach);
  return mapGroups(near,today,PIN_GAP*longitudeDelta*.545/width);
 },[events,today,region,width]);
 useEffect(()=>{
  const place=choice&&!isWholeCountry(choice)?{latitude:choice.lat-.08,longitude:choice.lon,latitudeDelta:.7,longitudeDelta:1.2}:LATVIA;
  map.current?.animateToRegion(place,500);
 },[choice]);
 function press(g){
  if(g.spread&&region.longitudeDelta>CLOSE){
   onPick(null);
   const lats=g.events.map(e=>Number(e.latitude)),lons=g.events.map(e=>Number(e.longitude));
   const span=(list,least)=>Math.max(least,(Math.max(...list)-Math.min(...list))*1.7);
   map.current?.animateToRegion({latitude:(Math.max(...lats)+Math.min(...lats))/2,longitude:(Math.max(...lons)+Math.min(...lons))/2,
    latitudeDelta:Math.min(span(lats,.02),region.latitudeDelta/2),longitudeDelta:Math.min(span(lons,.03),region.longitudeDelta/2)},450);
   return;
  }
  onPick(g);
 }
 return <MapView ref={map} style={StyleSheet.absoluteFill} mapType={Platform.OS==='ios'?'mutedStandard':'standard'} showsPointsOfInterests={false} initialRegion={LATVIA}
  onRegionChangeComplete={setRegion} onPress={e=>{if(e.nativeEvent.action!=='marker-press')onPick(null);}} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false}>
  {groups.map(g=>{const on=picked?.key===g.key,n=g.events.length,color=!on&&g.tone!=='today'?C.tinte:C.white;
   return <Marker key={g.key+':'+n+':'+g.tone+(on?':on':'')} coordinate={{latitude:g.lat,longitude:g.lon}} onPress={()=>press(g)} tracksViewChanges={Platform.OS==='android'} accessibilityLabel={g.title+', '+countLabel(n)} zIndex={on?100:1}>
    <View style={[s.pin,{backgroundColor:on?C.tinte:tone(g.tone).pin}]}>{n===1?<Icon name={eventTopicIcon(g.events[0]).icon} size={18} color={color}/>
     :<Text allowFontScaling={false} style={[s.pinText,{color}]}>{n}</Text>}</View>
   </Marker>;})}
 </MapView>;
}
const s=StyleSheet.create({
 pin:{minWidth:34,height:34,borderRadius:17,paddingHorizontal:5,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:C.white},
 pinText:{fontFamily:F.heavy,fontSize:13}
});
