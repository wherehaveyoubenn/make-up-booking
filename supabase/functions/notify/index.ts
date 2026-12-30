import {createClient} from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'
const env=(k:string)=>Deno.env.get(k)!
const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'))
webpush.setVapidDetails(env('VAPID_SUBJECT'),env('VAPID_PUBLIC_KEY'),env('VAPID_PRIVATE_KEY'))
Deno.serve(async req=>{
 if(req.method!=='POST'||!env('NOTIFY_SECRET')||req.headers.get('x-amee-key')!==env('NOTIFY_SECRET'))return new Response(null,{status:403})
 const {recipient,message}=await req.json()
 const {data:who}=await db.from('profiles').select('role').eq('id',recipient).eq('is_active',true).single()
 if(!who||!['lead','artist'].includes(who.role))return new Response(null,{status:403})
 const {data,error}=await db.from('push_subscriptions').select('endpoint,keys').eq('user_id',recipient)
 if(error)return new Response(null,{status:500})
 const tasks=data.map(async sub=>{
  try{await webpush.sendNotification(sub,message,{TTL:14400,urgency:'high'})}
  catch(e){if([404,410].includes(e.statusCode))await db.from('push_subscriptions').delete().eq('endpoint',sub.endpoint)
  else throw e}
 })
 const token=env('TELEGRAM_TOKEN'),chat=JSON.parse(env('TELEGRAM_CHATS')||'{}')[recipient]
 if(token&&chat)tasks.push(fetch('https://api.telegram.org/bot'+token+'/sendMessage',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chat_id:chat,text:message})}).then(r=>{if(!r.ok)throw Error('Telegram')}))
 const results=await Promise.allSettled(tasks)
 return Response.json({channels:tasks.length},{status:results.some(r=>r.status==='rejected')?502:200})
})
