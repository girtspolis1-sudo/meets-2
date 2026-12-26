import {ActivityIndicator,RefreshControl,SectionList,StyleSheet,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Empty,EventRow,T} from './ui.jsx';
import {useStore} from './store.jsx';
import {sections} from './lists.js';
import {C,DOCK_SPACE,F} from './theme.js';

// Events grouped by day, under the screen's own header.
export default function DayList({list,empty,listKey}){
 const {today,events,loading,reload}=useStore(),insets=useSafeAreaInsets();
 if(!events)return <ActivityIndicator color={C.karmins} style={{paddingVertical:60}}/>;
 return <SectionList key={listKey} style={{flex:1}} sections={sections(list,today)} keyExtractor={e=>String(e.id)} stickySectionHeadersEnabled keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
  initialNumToRender={10} contentContainerStyle={{paddingHorizontal:16,paddingBottom:insets.bottom+DOCK_SPACE+16}}
  ItemSeparatorComponent={()=><View style={{height:9}}/>}
  renderSectionHeader={({section})=><T accessibilityRole="header" style={s.day}>{section.title}<T style={s.count}>{'  '+section.data.length}</T></T>}
  renderItem={({item})=><EventRow event={item}/>} ListEmptyComponent={empty||<Empty title="Pasākumu nav." text="Pamēģini citu dienu, tēmu vai vietu."/>}
  refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={C.karmins}/>}/>;
}
const s=StyleSheet.create({
 day:{fontFamily:F.heavy,fontSize:16,backgroundColor:C.fons,paddingTop:14,paddingBottom:9},
 count:{fontFamily:F.semi,fontSize:14,color:C.teksts2}
});
