import {createClient} from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'
const env=(k:string)=>Deno.env.get(k)!
const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'))
const encode=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
async function createKeys(){
 const key=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
 const priv=await crypto.subtle.exportKey('jwk',key.privateKey)
 return {publicKey:encode(new Uint8Array(await crypto.subtle.exportKey('raw',key.publicKey))),privateKey:priv.d}
}
Deno.serve(async req=>{
 const proof=req.headers.get('x-amee-key')
 if(req.method!=='POST'||!proof||proof.length!==64)return new Response(null,{status:403})
 const conf=await db.rpc('amee_push_config',{proof})
 if(conf.error)return new Response(null,{status:403})
 const cfg=conf.data||(await db.rpc('amee_push_config',{proof,candidate:await createKeys()})).data
 if(!cfg)return new Response(null,{status:500})
 const {recipient,message,setup}=await req.json()
 if(setup===true)return Response.json({ready:true})
 const {data:who}=await db.from('profiles').select('role').eq('id',recipient).eq('is_active',true).single()
 if(!who||!['lead','artist'].includes(who.role))return new Response(null,{status:403})
 const {data,error}=await db.from('push_subscriptions').select('endpoint,keys').eq('user_id',recipient)
 if(error)return new Response(null,{status:500})
 webpush.setVapidDetails('https://prrasivfautakzbpjzjf.supabase.co',cfg.publicKey,cfg.privateKey)
 const results=await Promise.allSettled(data.map(async sub=>{
  try{await webpush.sendNotification(sub,message,{TTL:14400,urgency:'high'})}
  catch(e){if([404,410].includes(e.statusCode))await db.from('push_subscriptions').delete().eq('endpoint',sub.endpoint)
  else throw e}
 }))
 return Response.json({channels:data.length},{status:results.some(r=>r.status==='rejected')?502:200})
})
