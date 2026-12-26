import {Tabs} from 'expo-router';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from '../../src/icon.jsx';
import {C,F} from '../../src/theme.js';

const ITEMS={
 index:{label:'Sākums',icon:'home'},
 pasakumi:{label:'Pasākumi',icon:'calendar'},
 sports:{label:'Sports',icon:'sport'},
 saglabatie:{label:'Saglabātie',icon:'heart'},
 karte:{label:'Karte',icon:'pin'}
};

// The website's phone menu (app/mobile-bottom-nav.jsx): a capsule and the round "Karte" button.
function Dock({state,emitter,navigateToTab}){
 const insets=useSafeAreaInsets();
 const item=(route,index)=>{
  const on=state.index===index,view=ITEMS[route.name],map=route.name==='karte';
  const press=()=>{
   const event=emitter.emit({type:'tabPress',target:route.key,canPreventDefault:true});
   if(!on&&!event.defaultPrevented)navigateToTab(route.key);
  };
  return <Pressable key={route.key} onPress={press} accessibilityRole="tab" accessibilityLabel={view.label} accessibilityState={{selected:on}}
   style={({pressed})=>[map?s.map:s.item,on&&(map?s.mapOn:s.itemOn),pressed&&{opacity:.7}]}>
   <Icon name={view.icon} size={map?24:22} color={map||on?C.white:C.tinte}/>
   <Text allowFontScaling={false} numberOfLines={1} style={[s.label,(map||on)&&{color:C.white}]}>{view.label}</Text>
  </Pressable>;
 };
 const routes=state.routes.map((route,index)=>({route,index})).filter(x=>ITEMS[x.route.name]);
 return <View pointerEvents="box-none" style={[s.dock,{bottom:Math.max(insets.bottom,12)}]}>
  <View style={s.bar}>{routes.filter(x=>x.route.name!=='karte').map(x=>item(x.route,x.index))}</View>
  {routes.filter(x=>x.route.name==='karte').map(x=>item(x.route,x.index))}
 </View>;
}

export default function TabsLayout(){
 return <Tabs tabBar={props=><Dock {...props}/>} screenOptions={{headerShown:false,sceneStyle:{backgroundColor:C.fons}}}>
  {Object.entries(ITEMS).map(([name,{label}])=><Tabs.Screen key={name} name={name} options={{title:label}}/>)}
 </Tabs>;
}

const shadow={shadowColor:'#071731',shadowOpacity:.18,shadowRadius:16,shadowOffset:{width:0,height:6},elevation:8};
const s=StyleSheet.create({
 dock:{position:'absolute',left:12,right:12,flexDirection:'row',alignItems:'center',gap:8},
 bar:{flex:1,flexDirection:'row',height:66,borderRadius:33,padding:5,backgroundColor:C.white,borderWidth:1,borderColor:C.migla,...shadow},
 item:{flex:1,minWidth:0,borderRadius:28,alignItems:'center',justifyContent:'center',gap:2},
 itemOn:{backgroundColor:C.tinte},
 map:{width:66,height:66,borderRadius:33,alignItems:'center',justifyContent:'center',gap:1,backgroundColor:C.karmins,...shadow},
 mapOn:{backgroundColor:C.tinte},
 label:{fontFamily:F.bold,fontSize:10.5,lineHeight:14,color:C.tinte}
});
