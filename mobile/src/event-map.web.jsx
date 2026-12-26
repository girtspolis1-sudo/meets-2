import {useMemo,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {mapGroups} from './map-groups.js';
import {C,F,tone} from './theme.js';
import {LV_OUTLINE,LV_VIEWBOX,lvPoint} from '../../lib/lv-outline.js';
import {countLabel} from '../../lib/map-nearby.js';

// The web demo cannot load map tiles, so it draws Latvia's outline. Phones get the real map
// (event-map.jsx).
export default function EventMap({events,today,picked,onPick,top,bottom}){
 const [size,setSize]=useState(null);
 const width=size?Math.min(size.width-24,(size.height-top-bottom-60)*LV_VIEWBOX.width/LV_VIEWBOX.height,900):0,scale=width/LV_VIEWBOX.width;
 // A pin is about 34 px wide: the grid cell follows the drawing's scale (100 units per degree).
 const groups=useMemo(()=>scale>0?mapGroups(events.filter(e=>!e.country_code||e.country_code==='LV'),today,38/(100*scale)):[],[events,today,scale]);
 return <View style={s.back} onLayout={e=>setSize(e.nativeEvent.layout)}>
  {size?<View style={{position:'absolute',left:(size.width-width)/2,top:top+Math.max(10,(size.height-top-bottom-width*LV_VIEWBOX.height/LV_VIEWBOX.width)*(picked?.02:.34)),width,height:width*LV_VIEWBOX.height/LV_VIEWBOX.width}}>
   <Svg width="100%" height="100%" viewBox={`0 0 ${LV_VIEWBOX.width} ${LV_VIEWBOX.height}`}><Path d={LV_OUTLINE} fill={C.white} stroke="#aebbc9" strokeWidth={1.2}/></Svg>
   {groups.map(g=>{const p=lvPoint(g.lon,g.lat),on=picked?.key===g.key,d=on?42:g.events.length>9?36:30;
    return <Pressable key={g.key} onPress={()=>onPick(g)} accessibilityRole="button" accessibilityLabel={g.title+', '+countLabel(g.events.length)} hitSlop={6}
     style={[s.pin,{left:p.x*scale-d/2,top:p.y*scale-d/2,width:d,height:d,borderRadius:d/2,backgroundColor:on?C.tinte:tone(g.tone).pin,zIndex:on?10:1}]}>
     <Text style={[s.pinText,!on&&g.tone!=='today'&&{color:C.tinte}]}>{g.events.length}</Text></Pressable>;})}
  </View>:null}
 </View>;
}
const s=StyleSheet.create({
 back:{flex:1,backgroundColor:'#e4eaf0'},
 pin:{position:'absolute',alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:C.white},
 pinText:{fontFamily:F.heavy,fontSize:12.5,color:C.white}
});
