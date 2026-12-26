import {useRouter} from 'expo-router';
import {Chip} from './ui.jsx';
import {useStore} from './store.jsx';
import {isWholeCountry} from '../../lib/location-choice.js';

export default function PlaceButton(){
 const {choice}=useStore(),router=useRouter();
 return <Chip icon="pin" label={choice&&!isWholeCountry(choice)?choice.label:'Visa Latvija'} onPress={()=>router.push('/vieta')}/>;
}
