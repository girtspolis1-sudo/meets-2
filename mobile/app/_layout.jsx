import {useEffect} from 'react';
import {useFonts} from 'expo-font';
import {Stack} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import {StatusBar} from 'expo-status-bar';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {StoreProvider} from '../src/store.jsx';
import {C} from '../src/theme.js';

SplashScreen.preventAutoHideAsync().catch(()=>{});

export default function RootLayout(){
 const [ready,error]=useFonts({
  'Manrope-500':require('../assets/fonts/Manrope-500.ttf'),
  'Manrope-600':require('../assets/fonts/Manrope-600.ttf'),
  'Manrope-700':require('../assets/fonts/Manrope-700.ttf'),
  'Manrope-800':require('../assets/fonts/Manrope-800.ttf'),
  'Unbounded-600':require('../assets/fonts/Unbounded-600.ttf'),
  'Unbounded-700':require('../assets/fonts/Unbounded-700.ttf')
 });
 useEffect(()=>{if(ready||error)SplashScreen.hideAsync().catch(()=>{});},[ready,error]);
 if(!ready&&!error)return null;
 return <SafeAreaProvider><StoreProvider>
  <StatusBar style="auto"/>
  <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:C.fons}}}>
   <Stack.Screen name="(tabs)"/>
   <Stack.Screen name="pasakums/[id]"/>
   <Stack.Screen name="vieta" options={{presentation:'modal'}}/>
  </Stack>
 </StoreProvider></SafeAreaProvider>;
}
