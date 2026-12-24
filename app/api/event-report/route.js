import {cleanReport} from '../../../lib/event-report.js';

export const dynamic='force-dynamic';
const answer=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const FAILED='Ziņojumu neizdevās nosūtīt. Pamēģini vēlreiz.';

// A visitor's report about an event (lib/event-report.js), without an account. Only this
// site's own pages may send it. Nothing about the visitor is passed on or kept, and no
// e-mail is sent: admins see the reports in Admin → Iesniegumi.
export async function POST(request){
 const fetchSite=request.headers.get('sec-fetch-site');
 if(fetchSite&&fetchSite!=='same-origin')return answer({error:FAILED},403);
 if(!(request.headers.get('content-type')||'').toLowerCase().includes('application/json'))return answer({error:FAILED},415);
 const raw=await request.text();
 // 500 characters of Latvian text take up to 1 KB.
 if(raw.length>2048)return answer({error:'Ziņojums ir par garu.'},413);
 let body;try{body=JSON.parse(raw);}catch{return answer({error:FAILED},400);}
 const report=cleanReport(body);
 if(report.ignored)return answer({ok:true});
 if(report.error)return answer({error:report.error},400);
 const {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY}=process.env;
 if(!SUPABASE_URL||!SUPABASE_PUBLISHABLE_KEY)return answer({error:FAILED},503);
 try{
  const response=await fetch(SUPABASE_URL+'/rest/v1/rpc/meets_report_event',{
   method:'POST',headers:{apikey:SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({p_event:report.event,p_kind:report.kind,p_message:report.message}),
   cache:'no-store',signal:AbortSignal.timeout(8000)
  });
  if(response.ok)return answer({ok:true});
  const problem=await response.json().catch(()=>null);
  // The function's own messages are Latvian and meant for the visitor; others stay in the log.
  const known={P0002:404,'22023':400,'54000':429}[problem?.code];
  if(known)return answer({error:problem.message},known);
  console.error('event_report_failed',{status:response.status,code:problem?.code||null});
 }catch(error){console.error('event_report_failed',{message:error?.message});}
 return answer({error:FAILED},502);
}
