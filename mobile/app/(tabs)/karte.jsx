import {useMemo,useState} from 'react';
import {FlatList,Pressable,StyleSheet,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import EventMap from '../../src/event-map';
import Icon from '../../src/icon.jsx';
import PlaceButton from '../../src/place-button.jsx';
import {Chip,ChipRow,EventRow,SourceNote,T} from '../../src/ui.jsx';
import {useStore} from '../../src/store.jsx';
import {findEvents} from '../../src/lists.js';
import {C,DOCK_SPACE,F} from '../../src/theme.js';
import {PHONE_PERIODS} from '../../../lib/home-picks.js';
import {countLabel} from '../../../lib/map-nearby.js';

export default function MapScreen(){
 const {events,today,clock,choice}=useStore(),insets=useSafeAreaInsets();
 const [period,setPeriod]=useState('today'),[picked,setPicked]=useState(null);
 const list=useMemo(()=>findEvents(events,{today,clock,choice,period,withLong:false}).filter(e=>Number(e.latitude)&&Number(e.longitude)),[events,today,clock,choice,period]);
 const choose=next=>{setPeriod(next);setPicked(null);};
 return <View style={{flex:1}}>
  <EventMap events={list} choice={choice} today={today} picked={picked} onPick={setPicked} top={insets.top+110} bottom={insets.bottom+DOCK_SPACE}/>
  <ChipRow style={[s.chips,{top:insets.top+12}]}>{PHONE_PERIODS.map(([key,label])=><Chip key={key} label={label} on={period===key} onPress={()=>choose(key)}/>)}<PlaceButton/></ChipRow>
  <View pointerEvents="box-none" style={[s.chips,{top:insets.top+64}]}><SourceNote/></View>
  {picked?<View style={[s.sheet,{bottom:insets.bottom+DOCK_SPACE}]}>
    <View style={s.head}><View style={{flex:1}}><T style={s.title} numberOfLines={1}>{picked.title}</T><T style={s.count}>{countLabel(picked.events.length)}</T></View>
     <Pressable onPress={()=>setPicked(null)} accessibilityRole="button" accessibilityLabel="Aizvērt" style={s.close}><Icon name="close" size={20}/></Pressable></View>
    <FlatList key={picked.key} data={picked.events} keyExtractor={e=>String(e.id)} contentContainerStyle={{gap:8,paddingBottom:12}} style={{maxHeight:290}} initialNumToRender={4} renderItem={({item})=><EventRow event={item}/>}/>
   </View>
   :<View pointerEvents="none" style={[s.hint,{bottom:insets.bottom+DOCK_SPACE+24}]}><T style={s.hintText}>{events?(list.length?countLabel(list.length)+' kartē. Pieskaries punktam.':'Šajā laikā kartē pasākumu nav.'):'Ielādējam pasākumus…'}</T></View>}
 </View>;
}
const s=StyleSheet.create({
 chips:{position:'absolute',left:0,right:0},
 sheet:{position:'absolute',left:12,right:12,backgroundColor:C.fons,borderRadius:22,paddingHorizontal:12,paddingTop:8,borderWidth:1,borderColor:C.migla,shadowColor:C.navyDeep,shadowOpacity:.18,shadowRadius:18,shadowOffset:{width:0,height:6},elevation:8},
 head:{flexDirection:'row',alignItems:'center',paddingLeft:6,paddingBottom:6},
 title:{fontFamily:F.heavy,fontSize:16},
 count:{fontSize:13,lineHeight:18,color:C.teksts2},
 close:{width:44,height:44,alignItems:'center',justifyContent:'center'},
 hint:{position:'absolute',alignSelf:'center',backgroundColor:C.tinte,borderRadius:18,paddingHorizontal:15,paddingVertical:8},
 hintText:{fontFamily:F.semi,fontSize:13.5,color:C.white}
});
