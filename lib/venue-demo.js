import {readSchedule} from './venue-schedule.js';

// The sample class schedule on /vietam, in the shape of a published one.
const item=(key,hall,days,from,to,title,reserved=false)=>({key,hall,days,from,to,title,description:'',person:'',reserved});
export const DEMO_SCHEDULE=readSchedule({
 step:30,days:[1,2,3,4,5,6],hours:{mode:'all',all:['08:00','21:00'],each:{}},holidays:true,closed:[],
 halls:[{key:'h1',name:'Lielā zāle'},{key:'h2',name:'Baseins'}],people:[],
 items:[
  item('i1','h1',[1,3],'10:00','11:00','Mazuļu rīts'),item('i2','h1',[1],'15:00','17:00','',true),item('i3','h1',[1],'18:30','20:00','Volejbols'),
  item('i4','h1',[2,4],'09:00','10:00','Vingrošana'),item('i5','h1',[2],'18:00','19:00','Pilates'),item('i6','h1',[2],'19:30','21:00','Basketbols'),
  item('i7','h1',[3],'17:00','18:00','Bērnu dejas'),item('i8','h1',[3],'18:30','19:30','Joga'),
  item('i9','h1',[4],'16:00','18:00','',true),item('i10','h1',[4],'19:00','21:00','Florbols'),
  item('i11','h2',[1,3],'09:30','10:15','Ūdens aerobika'),item('i12','h2',[2,4],'16:00','16:45','Bērnu peldēšana'),
  item('i13','h2',[1,4],'18:00','20:00','Brīvā peldēšana'),item('i14','h2',[2],'19:00','20:00','Peldēšana iesācējiem'),
  item('i15','h2',[3],'17:00','19:00','',true),
  // Days the hero of /vietam does not show, so the editor is never empty on them.
  item('i16','h1',[5],'17:30','19:00','Tautas dejas'),item('i17','h1',[6],'10:00','12:00','Ģimeņu sporta rīts'),item('i18','h2',[5,6],'11:00','13:00','Brīvā peldēšana')
 ]
});
