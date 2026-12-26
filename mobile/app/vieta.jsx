import {useMemo,useState} from 'react';
import {Pressable,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import {useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from '../src/icon.jsx';
import {H,T} from '../src/ui.jsx';
import {useStore} from '../src/store.jsx';
import {findEvents} from '../src/lists.js';
import {C,F} from '../src/theme.js';
import {MUNICIPALITIES,REGIONS} from '../../lib/lv-municipalities.js';
import {choiceForMunicipality,isWholeCountry,plainText} from '../../lib/location-choice.js';

export default function Place(){
 const {events,today,clock,choice,setChoice}=useStore(),router=useRouter(),insets=useSafeAreaInsets(),[query,setQuery]=useState('');
 const counts=useMemo(()=>{
  const all=findEvents(events,{today,clock,choice:null}),map=new Map([['',all.length]]);
  for(const e of all)map.set(e.municipality,(map.get(e.municipality)||0)+1);
  return map;
 },[events,today,clock]);
 const close=()=>{if(router.canGoBack())router.back();else router.replace('/');};
 const pick=next=>{setChoice(next);close();};
 const words=plainText(query),whole=!choice||isWholeCountry(choice);
 const row=(key,label,on,next)=><Pressable key={key||'all'} onPress={()=>pick(next())} accessibilityRole="button" accessibilityState={{selected:on}} style={({pressed})=>[s.row,on&&s.on,pressed&&{opacity:.65}]}>
  <T style={[s.name,on&&{color:C.white}]}>{label}</T><T style={[s.count,on&&{color:C.white}]}>{counts.get(key)||0}</T></Pressable>;
 const groups=REGIONS.map(r=>({...r,items:MUNICIPALITIES.filter(m=>m.region===r.key&&plainText(m.name).includes(words))})).filter(r=>r.items.length);
 return <View style={{flex:1,backgroundColor:C.fons,paddingTop:Math.max(insets.top,16)}}>
  <View style={s.head}><H style={{flex:1}}>Kur meklēt?</H><Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Aizvērt" style={s.close}><Icon name="close" size={22}/></Pressable></View>
  <View style={s.search}><Icon name="search" size={20} color={C.teksts2}/><TextInput value={query} onChangeText={setQuery} placeholder="Novads vai pilsēta" placeholderTextColor={C.teksts2} accessibilityLabel="Meklēt novadu vai pilsētu" autoCorrect={false} style={s.input}/></View>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:7,paddingBottom:insets.bottom+24}}>
   <T style={s.hint}>Skaitlis rāda pasākumus nākamajās 7 dienās.</T>
   {!words&&row('','Visa Latvija',whole,()=>null)}
   {groups.map(r=><View key={r.key} style={{gap:7}}><T accessibilityRole="header" style={s.region}>{r.title}</T>{r.items.map(m=>row(m.name,m.name,!whole&&choice.municipality===m.name,()=>choiceForMunicipality(m.name)))}</View>)}
   {!groups.length&&<T style={{textAlign:'center',paddingVertical:30,color:C.teksts2}}>Tādas vietas sarakstā nav.</T>}
  </ScrollView>
 </View>;
}
const s=StyleSheet.create({
 head:{flexDirection:'row',alignItems:'center',paddingLeft:16,paddingRight:6},
 close:{width:48,height:48,alignItems:'center',justifyContent:'center'},
 search:{flexDirection:'row',alignItems:'center',gap:10,marginHorizontal:16,marginTop:6,minHeight:50,borderRadius:15,paddingLeft:15,backgroundColor:C.white,borderWidth:1,borderColor:C.migla},
 input:{flex:1,minWidth:0,height:48,fontFamily:F.semi,fontSize:16,color:C.tinte},
 hint:{fontSize:13,color:C.teksts2},
 region:{fontFamily:F.heavy,fontSize:15,marginTop:12},
 row:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:15,borderRadius:13,backgroundColor:C.white,borderWidth:1,borderColor:C.migla},
 on:{backgroundColor:C.tinte,borderColor:C.tinte},
 name:{fontFamily:F.semi},count:{fontFamily:F.semi,fontSize:14,color:C.teksts2}
});
