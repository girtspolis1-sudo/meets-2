import {useMemo,useState} from 'react';
import {ActivityIndicator,Pressable,RefreshControl,ScrollView,StyleSheet,View} from 'react-native';
import {useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from '../../src/icon.jsx';
import {Brand,Chip,ChipRow,Empty,EventRow,H,SourceNote,T} from '../../src/ui.jsx';
import {useStore} from '../../src/store.jsx';
import {C,DOCK_SPACE,F} from '../../src/theme.js';
import {PHONE_PERIODS,emptyListText,homeGames,lastDaysList,nearList} from '../../../lib/home-picks.js';
import {HOME_CATEGORY_FILTERS,HOME_GROUP_KEYS} from '../../../lib/home-category-filters.js';
import {isNovadsChoice,isWholeCountry,locativeOf} from '../../../lib/location-choice.js';
import {countLabel} from '../../../lib/map-nearby.js';

export default function Home(){
 const {events,today,clock,choice,loading,reload}=useStore(),router=useRouter(),insets=useSafeAreaInsets();
 const [chosen,setChosen]=useState(''),[topic,setTopic]=useState('');
 const place=choice&&!isWholeCountry(choice)?choice:null;
 const todayCount=useMemo(()=>events?nearList(events,today,{choice:place,period:'today',topic,clock}).total:0,[events,today,place,topic,clock]);
 const period=chosen||(todayCount?'today':'7days');
 const main=useMemo(()=>events?nearList(events,today,{choice:place,period,topic,limit:6,clock}):null,[events,today,place,period,topic,clock]);
 const last=useMemo(()=>events?lastDaysList(events,today,{choice:place,period,topic,latviaOnly:true}):[],[events,today,place,period,topic]);
 const games=useMemo(()=>events?homeGames(events,today,{choice:null,origin:place?{lat:place.lat,lon:place.lon}:null,limit:4,exclude:new Set((main?.events||[]).map(e=>String(e.id)))}):[],[events,today,place,main]);
 const where=isNovadsChoice(place)?locativeOf(place.municipality):'Visā Latvijā';

 return <ScrollView contentContainerStyle={{paddingBottom:insets.bottom+DOCK_SPACE+16,gap:18}}
  refreshControl={<RefreshControl refreshing={Boolean(events)&&loading} onRefresh={reload} tintColor={C.white}/>}>
  <View style={[s.hero,{paddingTop:insets.top+16}]}>
   <Brand color={C.white} dot={C.roza}/>
   <T style={s.lead}>Kas notiek tev blakus</T>
   <Pressable onPress={()=>router.push('/pasakumi?focus=1')} accessibilityRole="search" style={({pressed})=>[s.search,pressed&&{opacity:.8}]}>
    <Icon name="search" size={20} color={C.teksts2}/><T style={{color:C.teksts2}}>Meklēt pasākumu, vietu, komandu</T>
   </Pressable>
   <Pressable onPress={()=>router.push('/vieta')} accessibilityRole="button" accessibilityLabel={'Vieta: '+(place?place.label:'Visa Latvija')+'. Mainīt'} style={({pressed})=>[s.place,pressed&&{opacity:.7}]}>
    <Icon name="pin" size={18} color={C.white}/><T style={s.placeText}>{place?place.label:'Visa Latvija'}</T><Icon name="chevron-down" size={18} color={C.white}/>
   </Pressable>
  </View>
  <SourceNote/>
  <ChipRow>{PHONE_PERIODS.map(([key,label])=><Chip key={key} label={label} on={period===key} onPress={()=>setChosen(key)}/>)}</ChipRow>
  <ChipRow style={{marginTop:-8}}>{HOME_GROUP_KEYS.map(key=><Chip key={key} label={HOME_CATEGORY_FILTERS[key].title} icon={key} on={topic===key} onPress={()=>setTopic(topic===key?'':key)}/>)}</ChipRow>
  <View style={s.block}>
   <View style={s.head}><View style={{flex:1}}><H>{where}</H>{main?<T style={s.count}>{countLabel(main.total)}</T>:null}</View>
    <Pressable onPress={()=>router.push('/pasakumi?period='+period+(topic?'&topic='+topic:''))} accessibilityRole="link" style={s.all}><T style={s.allText}>Skatīt visus</T></Pressable></View>
   {!main?<ActivityIndicator color={C.karmins} style={{paddingVertical:40}}/>:main.events.length?main.events.map(e=><EventRow key={e.id} event={e}/>)
    :<Empty title={emptyListText(period,topic)} text="Pamēģini citu dienu, tēmu vai vietu." action="Rādīt 7 dienas visās tēmās" onAction={()=>{setChosen('7days');setTopic('');}}/>}
  </View>
  {last.length>0&&<View style={s.block}><H>Pēdējās dienas apskatīt</H>{last.map(e=><EventRow key={e.id} event={e}/>)}</View>}
  {games.length>0&&!topic&&<View style={s.block}><View style={s.head}><H style={{flex:1}}>Tuvākās spēles</H>
   <Pressable onPress={()=>router.push('/sports')} accessibilityRole="link" style={s.all}><T style={s.allText}>Visas spēles</T></Pressable></View>{games.map(e=><EventRow key={e.id} event={e}/>)}</View>}
 </ScrollView>;
}

const s=StyleSheet.create({
 hero:{backgroundColor:C.navy,paddingHorizontal:16,paddingBottom:18,borderBottomLeftRadius:26,borderBottomRightRadius:26,gap:10},
 lead:{fontFamily:F.semi,fontSize:16,color:'#d5dcea',marginBottom:4},
 search:{flexDirection:'row',alignItems:'center',gap:10,minHeight:50,borderRadius:15,paddingHorizontal:15,backgroundColor:C.white},
 place:{flexDirection:'row',alignItems:'center',alignSelf:'flex-start',gap:7,minHeight:44},
 placeText:{fontFamily:F.bold,color:C.white},
 block:{paddingHorizontal:16,gap:9},
 head:{flexDirection:'row',alignItems:'center',gap:10},
 count:{fontSize:13.5,color:C.teksts2},
 all:{minHeight:44,justifyContent:'center'},
 allText:{fontFamily:F.bold,fontSize:14,color:C.karmins}
});
