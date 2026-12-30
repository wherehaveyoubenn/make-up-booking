import {createClient} from 'npm:@supabase/supabase-js@2'
const env=(k:string)=>Deno.env.get(k)!
const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'))
const headers={'Access-Control-Allow-Origin':env('APP_ORIGIN'),'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type'}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers})
 const reply=(status:number)=>Response.json({ok:status===200},{headers,status})
 const token=req.headers.get('authorization')?.replace(/^Bearer /i,'')
 if(!token||req.method!=='POST')return reply(403)
 const {data:{user}}=await db.auth.getUser(token)
 if(!user)return reply(403)
 const {data}=await db.from('profiles').select('id').eq('id',user.id).eq('is_active',true).eq('role','lead').single()
 if(!data)return reply(403)
 const {email,display_name}=await req.json()
 const {count}=await db.from('profiles').select('*',{head:true,count:'exact'})
 if(count===null||count>=5||typeof display_name!=='string'||!display_name.trim()||display_name.length>30)return reply(400)
 const {data:invite,error}=await db.auth.admin.inviteUserByEmail(email,{redirectTo:env('APP_ORIGIN')+'/?welcome=1'})
 if(error)return reply(400)
 const added=await db.from('profiles').insert({id:invite.user.id,display_name,role:'artist'})
 if(added.error){await db.auth.admin.deleteUser(invite.user.id);return reply(409)}
 return reply(200)
})
