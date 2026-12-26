import {useMemo,useState} from 'react';
import {StyleSheet,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import DayList from '../../src/day-list.jsx';
import PlaceButton from '../../src/place-button.jsx';
import {Chip,ChipRow,Empty,H,SourceNote,T} from '../../src/ui.jsx';
import {useStore} from '../../src/store.jsx';
import {findGames,sportsOf} from '../../src/lists.js';
import {C,F} from '../../src/theme.js';
import {PHONE_PERIODS} from '../../../lib/home-picks.js';
import {countLabel} from '../../../lib/map-nearby.js';

export default function Sports(){
 const {events,today,clock,choice}=useStore(),insets=useSafeAreaInsets();
 const [period,setPeriod]=useState('7days'),[sport,setSport]=useState(''),[level,setLevel]=useState('senior');
 const all=useMemo(()=>findGames(events,{today,clock,choice,period,level}),[events,today,clock,choice,period,level]);
 const sports=useMemo(()=>sportsOf(all),[all]);
 const chosen=sports.some(x=>x.label===sport)?sport:'';
 const list=useMemo(()=>chosen?findGames(events,{today,clock,choice,period,level,sport:chosen}):all,[events,today,clock,choice,period,level,chosen,all]);
 return <View style={{flex:1,paddingTop:insets.top+14}}>
  <View style={s.top}><H style={{fontSize:23,lineHeight:30}}>Sports</H><T style={s.count}>{events?countLabel(list.length):''}</T></View>
  <ChipRow><Chip label="Pieaugušie" on={level==='senior'} onPress={()=>setLevel('senior')}/><Chip label="Jaunieši" on={level==='youth'} onPress={()=>setLevel('youth')}/><PlaceButton/>{PHONE_PERIODS.map(([key,label])=><Chip key={key} label={label} on={period===key} onPress={()=>setPeriod(key)}/>)}</ChipRow>
  {sports.length>0&&<ChipRow style={{marginTop:9}}><Chip label={'Visi '+all.length} on={!chosen} onPress={()=>setSport('')}/>{sports.map(x=><Chip key={x.label} label={x.label+' '+x.count} icon={x.icon} on={chosen===x.label} onPress={()=>setSport(x.label)}/>)}</ChipRow>}
  <View style={{marginTop:10}}><SourceNote/></View>
  <DayList list={list} listKey={[period,chosen,level,choice?.label].join()} empty={<Empty icon="sport" title="Spēļu šajā laikā nav." text="Pamēģini citu dienu, vietu vai līmeni." action="Rādīt 7 dienas" onAction={()=>{setPeriod('7days');setSport('');}}/>}/>
 </View>;
}
const s=StyleSheet.create({
 top:{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',paddingHorizontal:16,marginBottom:10},
 count:{fontFamily:F.semi,fontSize:14,color:C.teksts2}
});
