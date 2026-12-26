import {useDeferredValue,useEffect,useMemo,useRef,useState} from 'react';
import {Pressable,StyleSheet,TextInput,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from '../../src/icon.jsx';
import DayList from '../../src/day-list.jsx';
import PlaceButton from '../../src/place-button.jsx';
import {Chip,ChipRow,Empty,H,SourceNote,T} from '../../src/ui.jsx';
import {useStore} from '../../src/store.jsx';
import {findEvents} from '../../src/lists.js';
import {C,F} from '../../src/theme.js';
import {PHONE_PERIODS} from '../../../lib/home-picks.js';
import {HOME_CATEGORY_FILTERS,HOME_GROUP_KEYS} from '../../../lib/home-category-filters.js';
import {countLabel} from '../../../lib/map-nearby.js';

export default function Events(){
 const {events,today,clock,choice}=useStore(),insets=useSafeAreaInsets(),params=useLocalSearchParams(),router=useRouter();
 const [query,setQuery]=useState(''),[period,setPeriod]=useState('7days'),[topic,setTopic]=useState(''),[free,setFree]=useState(false);
 const input=useRef(null),search=useDeferredValue(query);
 // The home page opens this tab with its own day and theme, or straight in the search field.
 useEffect(()=>{
  if(params.period){setPeriod(String(params.period));setTopic(String(params.topic||''));setQuery('');setFree(false);}
  if(params.focus){const timer=setTimeout(()=>input.current?.focus(),250);router.setParams({focus:undefined});return()=>clearTimeout(timer);}
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[params.period,params.topic,params.focus]);
 const list=useMemo(()=>findEvents(events,{today,clock,choice,period,topic,free,query:search}),[events,today,clock,choice,period,topic,free,search]);
 const reset=()=>{setQuery('');setPeriod('7days');setTopic('');setFree(false);};
 return <View style={{flex:1,paddingTop:insets.top+14}}>
  <View style={s.top}><H style={{fontSize:23,lineHeight:30}}>Pasākumi</H><T style={s.count}>{events?countLabel(list.length):''}</T></View>
  <View style={s.search}><Icon name="search" size={20} color={C.teksts2}/>
   <TextInput ref={input} value={query} onChangeText={setQuery} placeholder="Nosaukums, vieta vai komanda" placeholderTextColor={C.teksts2} accessibilityLabel="Meklēt pasākumus" returnKeyType="search" autoCorrect={false} style={s.input}/>
   {query?<Pressable onPress={()=>setQuery('')} accessibilityRole="button" accessibilityLabel="Notīrīt meklēšanu" style={s.clear}><Icon name="close" size={18} color={C.teksts2}/></Pressable>:null}</View>
  <ChipRow style={s.chips}><PlaceButton/>{PHONE_PERIODS.map(([key,label])=><Chip key={key} label={label} on={period===key} onPress={()=>setPeriod(key)}/>)}<Chip label="Bezmaksas" on={free} onPress={()=>setFree(!free)}/></ChipRow>
  <ChipRow style={s.chips}>{HOME_GROUP_KEYS.map(key=><Chip key={key} label={HOME_CATEGORY_FILTERS[key].title} icon={key} on={topic===key} onPress={()=>setTopic(topic===key?'':key)}/>)}</ChipRow>
  <View style={{marginTop:10}}><SourceNote/></View>
  <DayList list={list} listKey={[period,topic,free,choice?.label].join()} empty={<Empty icon="search" title="Neko neatradām." text="Pamēģini citu vārdu, dienu, tēmu vai vietu." action="Notīrīt filtrus" onAction={reset}/>}/>
 </View>;
}
const s=StyleSheet.create({
 top:{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',paddingHorizontal:16,marginBottom:10},
 count:{fontFamily:F.semi,fontSize:14,color:C.teksts2},
 search:{flexDirection:'row',alignItems:'center',gap:10,marginHorizontal:16,minHeight:50,borderRadius:15,paddingLeft:15,backgroundColor:C.white,borderWidth:1,borderColor:C.migla},
 input:{flex:1,minWidth:0,height:48,fontFamily:F.semi,fontSize:16,color:C.tinte},
 clear:{width:46,height:46,alignItems:'center',justifyContent:'center'},
 chips:{marginTop:9}
});
