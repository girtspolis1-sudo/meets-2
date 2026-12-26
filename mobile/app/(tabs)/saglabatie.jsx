import {useMemo} from 'react';
import {View} from 'react-native';
import {useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import DayList from '../../src/day-list.jsx';
import {Empty,H,T} from '../../src/ui.jsx';
import {useStore} from '../../src/store.jsx';
import {C} from '../../src/theme.js';
import {hasEventEnded} from '../../../lib/event-date.js';

export default function Saved(){
 const {saved,byId,today}=useStore(),router=useRouter(),insets=useSafeAreaInsets();
 // The newest copy of each event; ended ones are left out.
 const list=useMemo(()=>Object.entries(saved).map(([id,e])=>byId.get(id)||e).filter(e=>!hasEventEnded(e,today)).sort((a,b)=>String(a.date_from).localeCompare(String(b.date_from))),[saved,byId,today]);
 return <View style={{flex:1,paddingTop:insets.top+14}}>
  <View style={{paddingHorizontal:16,gap:4}}><H style={{fontSize:23,lineHeight:30}}>Saglabātie</H><T style={{color:C.teksts2}}>Glabājas šajā ierīcē, konts nav vajadzīgs.</T></View>
  <DayList list={list} empty={<Empty icon="heart" title="Vēl nekas nav saglabāts." text="Pieskaries sirsniņai pie pasākuma, un tas parādīsies šeit." action="Atrast pasākumu" onAction={()=>router.navigate('/pasakumi')}/>}/>
 </View>;
}
