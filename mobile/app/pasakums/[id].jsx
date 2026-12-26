import {useEffect,useState} from 'react';
import {ActivityIndicator,Linking,Platform,Pressable,ScrollView,Share,StyleSheet,Text,View} from 'react-native';
import {Image} from 'expo-image';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from '../../src/icon.jsx';
import {Button,Empty,Heart,T,WhenChip} from '../../src/ui.jsx';
import {SITE,fetchFullEvent,useStore} from '../../src/store.jsx';
import {C,F} from '../../src/theme.js';
import {dateLabel,timeLabel} from '../../../lib/catalog.js';
import {cardImage,cardPlace} from '../../../lib/discovery-card.js';
import {eventTopicIcon} from '../../../lib/event-map-icons.js';
import {priceDetail,priceLabel} from '../../../lib/event-price.js';
import {eventPath} from '../../../lib/seo.js';
import {sportHighlight} from '../../../lib/sport-highlight.js';
import {sportLine} from '../../../lib/sport-line.js';
import {topicArt} from '../../../lib/topic-art.js';
import {isApproximatePlace} from '../../../lib/map-nearby.js';

const plain=html=>String(html||'').replace(/<br\s*\/?>|<\/p>/gi,'\n').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n\n').trim();

// A link out of the app; on the web a real link, since a page in a frame may not open windows.
function OutLink({url,label,icon}){
 const web=Platform.OS==='web'?{href:url,hrefAttrs:{target:'_blank',rel:'noopener'}}:{onPress:()=>Linking.openURL(url).catch(()=>{})};
 return <Pressable {...web} accessibilityRole="link" style={({pressed})=>[s.out,pressed&&{opacity:.65}]}><Icon name={icon} size={19} color={C.karmins}/><T style={s.outText} numberOfLines={1}>{label}</T></Pressable>;
}
function Fact({icon,title,text}){
 return <View style={s.fact}><View style={s.factIcon}><Icon name={icon} size={20} color={C.navy}/></View><View style={{flex:1,minWidth:0}}><T style={s.factTitle}>{title}</T>{text?<T style={s.factText}>{text}</T>:null}</View></View>;
}

export default function EventScreen(){
 const {id}=useLocalSearchParams(),router=useRouter(),insets=useSafeAreaInsets(),{byId,saved,events}=useStore();
 const key=String(id),listed=byId.get(key)||saved[key]||null;
 const [full,setFull]=useState(null),[tried,setTried]=useState(false),[noImage,setNoImage]=useState(false);
 useEffect(()=>{let live=true;fetchFullEvent(key).then(e=>{if(live&&e)setFull(e);}).catch(()=>{}).finally(()=>{if(live)setTried(true);});return()=>{live=false;};},[key]);
 const back=()=>{if(router.canGoBack())router.back();else router.replace('/');};
 const event=listed||full?{...listed,...full}:null;
 if(!event)return <View style={{flex:1,justifyContent:'center'}}>{tried&&events?<Empty title="Pasākums nav atrasts." text="Tas, iespējams, jau ir beidzies." action="Uz sākumu" onAction={()=>router.replace('/')}/>:<ActivityIndicator color={C.karmins}/>}</View>;
 const art=topicArt(event),topic=eventTopicIcon(event),hl=sportHighlight(event),line=sportLine(event);
 const image=Platform.OS==='web'?'':cardImage(event),price=priceLabel(event),description=plain(event.description);
 const dates=dateLabel(event.date_from)+(event.date_to&&event.date_to!==event.date_from?' – '+dateLabel(event.date_to):'');
 const time=timeLabel(event),lat=Number(event.latitude),lon=Number(event.longitude);
 const route=lat&&lon&&!isApproximatePlace(event)?'https://www.google.com/maps/dir/?api=1&destination='+lat+','+lon:'';
 const url=SITE+eventPath(event),source=(event.sources||[]).find(x=>/^https?:\/\//.test(x?.url||''));
 return <View style={{flex:1}}>
  <ScrollView contentContainerStyle={{paddingBottom:insets.bottom+32}}>
   <View style={[s.cover,{backgroundColor:art.color,paddingTop:insets.top}]}>
    {image&&!noImage?<Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" onError={()=>setNoImage(true)} accessible={false}/>
     :<Icon name={topic?.icon||'event'} size={92} color="rgba(255,255,255,.9)" strokeWidth={1.2}/>}
   </View>
   <View style={s.main}>
    <View style={s.tags}><WhenChip event={event}/><T style={s.topic}>{art.label}</T></View>
    <Text accessibilityRole="header" style={s.title}>{hl.title||event.title}</Text>
    {line?<T style={s.line}>{line}</T>:null}
    {event.status==='cancelled'&&<T style={{fontFamily:F.bold,color:C.karmins}}>Pasākums ir atcelts.</T>}
    <View style={s.facts}>
     <Fact icon="calendar" title={dates} text={time==='Nav norādīts'?'Laiks nav norādīts':time}/>
     <Fact icon="pin" title={cardPlace(event)} text={event.address_raw&&!cardPlace(event).includes(event.address_raw)?event.address_raw:''}/>
     {price?<Fact icon="ticket" title={price} text={priceDetail(event)}/>:null}
     {event.organizer_name?<Fact icon="user" title={event.organizer_name} text="Rīkotājs"/>:null}
    </View>
    {Platform.OS!=='web'&&<Button label="Dalīties" icon="share" onPress={()=>Share.share(Platform.OS==='ios'?{url,message:event.title}:{message:event.title+'\n'+url}).catch(()=>{})}/>}
    {description?<View style={{gap:6}}><T style={s.about}>Par pasākumu</T><T style={{fontSize:16,lineHeight:24}}>{description}</T></View>:null}
    <View style={{gap:8}}>
     {route?<OutLink url={route} icon="route" label="Norādes uz vietu"/>:null}
     <OutLink url={url} icon="external" label="Atvērt meets.lv"/>
     {source?<OutLink url={source.url} icon="globe" label={'Avots: '+(source.source||'mājaslapa')}/>:null}
    </View>
   </View>
  </ScrollView>
  <View style={[s.bar,{top:insets.top+8}]} pointerEvents="box-none">
   <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Atpakaļ" style={s.round}><View style={{transform:[{rotate:'90deg'}]}}><Icon name="chevron-down" size={24} color={C.white}/></View></Pressable>
   <View style={s.round}><Heart event={listed||event} light/></View>
  </View>
 </View>;
}
const s=StyleSheet.create({
 cover:{minHeight:250,alignItems:'center',justifyContent:'center'},
 bar:{position:'absolute',left:14,right:14,flexDirection:'row',justifyContent:'space-between'},
 round:{width:46,height:46,borderRadius:23,backgroundColor:'rgba(7,23,49,.72)',alignItems:'center',justifyContent:'center'},
 main:{marginTop:-24,borderTopLeftRadius:26,borderTopRightRadius:26,backgroundColor:C.fons,padding:18,gap:14},
 tags:{flexDirection:'row',alignItems:'center',gap:9,flexWrap:'wrap'},
 topic:{fontFamily:F.semi,fontSize:13.5,color:C.teksts2},
 title:{fontFamily:F.head,fontSize:22,lineHeight:30,letterSpacing:-.4,color:C.tinte},
 line:{fontFamily:F.semi,color:C.priede,marginTop:-6},
 facts:{gap:14,backgroundColor:C.white,borderRadius:18,borderWidth:1,borderColor:C.migla,padding:14},
 fact:{flexDirection:'row',gap:12,alignItems:'center'},
 factIcon:{width:40,height:40,borderRadius:12,backgroundColor:'#e9edf4',alignItems:'center',justifyContent:'center'},
 factTitle:{fontFamily:F.bold},factText:{fontSize:14,lineHeight:20,color:C.teksts2},
 about:{fontFamily:F.heavy,fontSize:16},
 out:{flexDirection:'row',alignItems:'center',gap:11,minHeight:50,paddingHorizontal:15,borderRadius:14,backgroundColor:C.white,borderWidth:1,borderColor:C.migla},
 outText:{flex:1,fontFamily:F.bold,color:C.tinte}
});
