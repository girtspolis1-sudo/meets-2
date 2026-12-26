import Svg,{Circle,Path,Rect} from 'react-native-svg';
import {ICONS,iconName} from '../../lib/icon-paths.js';

const TAGS={path:Path,circle:Circle,rect:Rect};
const PROPS={'stroke-dasharray':'strokeDasharray','fill-rule':'fillRule','stroke-width':'strokeWidth'};

// The website's line icons (lib/icon-paths.js) drawn with react-native-svg.
export default function Icon({name,size=22,color='#1b2430',strokeWidth=1.9,fill='none'}){
 return <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
  {ICONS[iconName(name)].map(([tag,attrs],i)=>{
   const Tag=TAGS[tag];
   if(!Tag)return null;
   const props={};
   for(const [key,value] of Object.entries(attrs))props[PROPS[key]||key]=value==='currentColor'?color:value;
   return <Tag key={i} {...props}/>;
  })}
 </Svg>;
}
