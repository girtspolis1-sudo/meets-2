import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import Icon from './icon.jsx';
import {C,F,tone} from './theme.js';
import {useStore} from './store.jsx';
import {eventTopicIcon} from '../../lib/event-map-icons.js';
import {cardPlace} from '../../lib/discovery-card.js';
import {priceKind} from '../../lib/event-price.js';
import {sportHighlight} from '../../lib/sport-highlight.js';
import {sportLine} from '../../lib/sport-line.js';
import {whenChipView} from '../../lib/when-chip.js';
import {eventDistanceKm,formatDistance,isWholeCountry} from '../../lib/location-choice.js';

export function T({style,...props}){return <Text style={[s.text,style]} {...props}/>;}
export function Brand({size=28,color=C.tinte,dot=C.karmins}){
 return <Text accessibilityRole="header" accessibilityLabel="meets.lv" style={{fontFamily:F.brand,fontSize:size,letterSpacing:-size*.04,color}}>meets<Text style={{color:dot}}>.lv</Text></Text>;
}
export function H({children,style}){return <Text accessibilityRole="header" style={[s.h,style]}>{children}</Text>;}

export function Chip({label,on,onPress,icon}){
 return <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{selected:Boolean(on)}} style={({pressed})=>[s.chip,on&&s.chipOn,pressed&&s.pressed]}>
  {icon?<Icon name={icon} size={17} color={on?C.white:C.tinte}/>:null}
  <Text style={[s.chipText,on&&{color:C.white}]}>{label}</Text>
 </Pressable>;
}
export function ChipRow({children,style}){
 return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[{flexGrow:0,flexShrink:0},style]} contentContainerStyle={s.chipRow} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}

export function WhenChip({event}){
 const {today,clock}=useStore();
 const view=whenChipView(event,today,clock),t=tone(view.tone);
 return <View style={[s.when,{backgroundColor:t.bg}]}><Text style={[s.whenText,{color:t.text}]} numberOfLines={1}>{view.label}</Text></View>;
}

export function Heart({event,size=22,light=false}){
 const {saved,toggleSaved}=useStore(),on=Boolean(saved[String(event.id)]);
 const color=on?(light?C.roza:C.karmins):light?C.white:C.teksts2;
 return <Pressable onPress={()=>toggleSaved(event)} accessibilityRole="button" accessibilityLabel={on?'Noņemt no saglabātajiem':'Saglabāt pasākumu'} accessibilityState={{selected:on}} style={({pressed})=>[s.heart,pressed&&s.pressed]}>
  <Icon name="heart" size={size} color={color} fill={on?color:'none'}/>
 </Pressable>;
}

// One event as a row, as on the website's phone lists (app/components/compact-event-row.jsx).
export function EventRow({event}){
 const router=useRouter(),{choice}=useStore();
 const topic=eventTopicIcon(event),hl=sportHighlight(event);
 const km=choice&&!isWholeCountry(choice)?eventDistanceKm(event,choice):null;
 const place=(Number.isFinite(km)?formatDistance(km)+' · ':'')+cardPlace(event),line=sportLine(event);
 // The heart is beside the link, not inside it: a button within a button is not valid.
 return <View style={s.row}>
  <Pressable onPress={()=>router.push('/pasakums/'+encodeURIComponent(event.id))} accessibilityRole="link" style={({pressed})=>[s.rowLink,pressed&&s.pressed]}>
   <View style={[s.rowIcon,hl.latvia&&{backgroundColor:C.karmins}]}><Icon name={topic?.icon||'event'} size={22} color={C.white} strokeWidth={1.7}/></View>
   <View style={s.rowMain}>
    <View style={s.rowTop}><WhenChip event={event}/>{priceKind(event)==='free'&&<T style={s.free}>Bezmaksas</T>}</View>
    <T style={s.rowTitle} numberOfLines={2}>{hl.title||event.title}</T>
    {line?<T style={s.rowLine} numberOfLines={1}>{line}</T>:null}
    <T style={s.rowPlace} numberOfLines={1}>{place}</T>
   </View>
  </Pressable>
  <Heart event={event}/>
 </View>;
}

export function Empty({title,text,action,onAction,icon='calendar'}){
 return <View style={s.empty}><Icon name={icon} size={30} color={C.teksts2}/><T style={s.emptyTitle}>{title}</T>{text?<T style={s.emptyText}>{text}</T>:null}
  {action?<Button label={action} onPress={onAction} secondary/>:null}</View>;
}
export function Button({label,onPress,icon,secondary,style}){
 return <Pressable onPress={onPress} accessibilityRole="button" style={({pressed})=>[s.button,secondary&&s.buttonSecondary,pressed&&s.pressed,style]}>
  {icon?<Icon name={icon} size={19} color={secondary?C.tinte:C.white}/>:null}<Text style={[s.buttonText,secondary&&{color:C.tinte}]}>{label}</Text>
 </Pressable>;
}

// Says when the events on screen are not the live list.
export function SourceNote(){
 const {source,fetchedDay,reload,loading}=useStore();
 if(!source||source==='live')return null;
 const [,m,d]=fetchedDay.split('-').map(Number);
 const day=d?d+'.'+m+'.':'';
 return <View style={s.note}><Icon name="alert" size={18} color={C.ritText}/>
  <T style={s.noteText}>{source==='demo'?'Demo dati no meets.lv, nolasīti '+day:'Nav savienojuma. Rādām '+day+' saglabātos datus'}</T>
  {source==='saved'&&!loading?<Pressable onPress={reload} accessibilityRole="button" hitSlop={12}><T style={s.noteLink}>Mēģināt vēlreiz</T></Pressable>:null}</View>;
}

const s=StyleSheet.create({
 text:{fontFamily:F.body,fontSize:15,lineHeight:21,color:C.tinte},
 h:{fontFamily:F.head,fontSize:19,lineHeight:26,letterSpacing:-.4,color:C.tinte},
 pressed:{opacity:.65},
 chip:{flexDirection:'row',alignItems:'center',gap:7,minHeight:44,paddingHorizontal:15,borderRadius:22,backgroundColor:C.white,borderWidth:1,borderColor:C.migla},
 chipOn:{backgroundColor:C.tinte,borderColor:C.tinte},
 chipText:{fontFamily:F.semi,fontSize:14,color:C.tinte},
 chipRow:{gap:8,paddingHorizontal:16},
 when:{borderRadius:8,paddingHorizontal:8,paddingVertical:2,flexShrink:1},
 whenText:{fontFamily:F.bold,fontSize:12.5,lineHeight:18,fontVariant:['tabular-nums']},
 heart:{width:44,height:44,alignItems:'center',justifyContent:'center'},
 row:{flexDirection:'row',alignItems:'center',backgroundColor:C.white,borderRadius:16,borderWidth:1,borderColor:C.migla,paddingRight:4},
 rowLink:{flex:1,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:11,paddingLeft:12},
 rowIcon:{width:46,height:46,borderRadius:13,backgroundColor:C.navy,alignItems:'center',justifyContent:'center'},
 rowMain:{flex:1,minWidth:0,gap:2},
 rowTop:{flexDirection:'row',alignItems:'center',gap:8},
 free:{fontFamily:F.bold,fontSize:12.5,lineHeight:18,color:C.priede},
 rowTitle:{fontFamily:F.bold,fontSize:15,lineHeight:20},
 rowLine:{fontFamily:F.semi,fontSize:13,lineHeight:18,color:C.priede},
 rowPlace:{fontSize:13,lineHeight:18,color:C.teksts2},
 empty:{alignItems:'center',gap:8,paddingVertical:36,paddingHorizontal:24},
 emptyTitle:{fontFamily:F.bold,fontSize:16,textAlign:'center'},
 emptyText:{color:C.teksts2,textAlign:'center',marginBottom:6},
 button:{minHeight:50,borderRadius:14,backgroundColor:C.karmins,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,paddingHorizontal:18},
 buttonSecondary:{backgroundColor:C.white,borderWidth:1,borderColor:C.migla},
 buttonText:{fontFamily:F.bold,fontSize:15,color:C.white},
 note:{flexDirection:'row',alignItems:'center',gap:8,marginHorizontal:16,paddingHorizontal:12,paddingVertical:9,borderRadius:12,backgroundColor:C.ritSoft},
 noteText:{flex:1,fontSize:13,lineHeight:18,color:C.ritText},
 noteLink:{fontFamily:F.bold,fontSize:13,color:C.ritText,textDecorationLine:'underline'}
});
