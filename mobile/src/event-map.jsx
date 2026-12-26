import {useEffect,useMemo,useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import MapView,{Marker} from 'react-native-maps';
import {mapGroups} from './map-groups.js';
import {C,F,tone} from './theme.js';
import {isWholeCountry} from '../../lib/location-choice.js';
import {countLabel} from '../../lib/map-nearby.js';

const LATVIA={latitude:56.88,longitude:24.6,latitudeDelta:4.2,longitudeDelta:7.6};

// The phone's own map (Apple Maps on iOS, Google Maps on Android). Both work in Expo Go
// without a key; an Android store build needs a Google Maps key.
export default function EventMap({events,choice,today,picked,onPick,top,bottom}){
 const map=useRef(null),[region,setRegion]=useState(LATVIA);
 const cell=region.latitudeDelta/15;
 const groups=useMemo(()=>{
  const {latitude,longitude,latitudeDelta,longitudeDelta}=region;
  const near=events.filter(e=>Math.abs(e.latitude-latitude)<latitudeDelta&&Math.abs(e.longitude-longitude)<longitudeDelta);
  return mapGroups(near,today,cell);
 },[events,today,region,cell]);
 useEffect(()=>{
  const place=choice&&!isWholeCountry(choice)?{latitude:choice.lat,longitude:choice.lon,latitudeDelta:.7,longitudeDelta:1.2}:LATVIA;
  map.current?.animateToRegion(place,500);
 },[choice]);
 return <MapView ref={map} style={StyleSheet.absoluteFill} initialRegion={LATVIA} onRegionChangeComplete={setRegion} onPress={e=>{if(e.nativeEvent.action!=='marker-press')onPick(null);}}
  mapPadding={{top,bottom,left:0,right:0}} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false}>
  {groups.map(g=>{const on=picked?.key===g.key;
   return <Marker key={g.key+':'+g.events.length+':'+g.tone+(on?':on':'')} coordinate={{latitude:g.lat,longitude:g.lon}} onPress={()=>onPick(g)} tracksViewChanges={false} accessibilityLabel={g.title+', '+countLabel(g.events.length)} zIndex={on?100:1}>
    <View style={[s.pin,{backgroundColor:on?C.tinte:tone(g.tone).pin}]}><Text allowFontScaling={false} style={[s.pinText,!on&&g.tone!=='today'&&{color:C.tinte}]}>{g.events.length}</Text></View>
   </Marker>;})}
 </MapView>;
}
const s=StyleSheet.create({
 pin:{minWidth:34,height:34,borderRadius:17,paddingHorizontal:6,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:C.white},
 pinText:{fontFamily:F.heavy,fontSize:13,color:C.white}
});
