// Run locally. No login credentials or server API keys are needed.
import fs from 'node:fs'
import {createECDH,randomBytes} from 'node:crypto'
import {createInterface} from 'node:readline/promises'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const rl=createInterface({input:process.stdin,output:process.stdout})
const dry=process.argv.includes('--check')
const ask=async (q,re,sample)=>{
 if(dry)return sample
 for(;;){const v=(await rl.question(q+' > ')).trim().replace(/\/$/,'');if(re.test(v))return v;console.log('Định dạng không hợp lệ. Kiểm tra lại và không dùng khóa bí mật.')}
}
try{
 const url=await ask('Project URL của Supabase',/^https:\/\/[a-z0-9]{20}\.supabase\.co$/,'https://aaaaaaaaaaaaaaaaaaaa.supabase.co')
 const key=await ask('Publishable key (sb_publishable_...)',/^sb_publishable_[A-Za-z0-9_-]{12,}$/,'sb_publishable_dummyvalueonly')
 const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
 const pair=!dry&&fs.existsSync('local/pilot-users.json')?JSON.parse(fs.readFileSync('local/pilot-users.json','utf8')):null
 if(pair)for(const t of [pair.lead,pair.artist])if(!uuid.test(t.id)||!/^[a-z0-9._+-]+@[a-z0-9.-]+[.][a-z]{2,}$/i.test(t.email))throw Error('Kiểm tra UID và email')
 const lead=pair?.lead.id??await ask('UID của Thợ 1 trong Authentication → Users',uuid,'00000000-0000-4000-8000-000000000001')
 const artist=pair?.artist.id??await ask('UID của Thợ 2',uuid,'00000000-0000-4000-8000-000000000002')
 if(lead.toLowerCase()===artist.toLowerCase())throw Error('Hai tài khoản cần khác nhau')
 const contact=pair?.lead.email??await ask('Email liên hệ Web Push của chủ dự án',/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i,'test@example.org')
 const dir=dry?'local/dry-run':'local/'+new URL(url).hostname.split('.')[0]
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 const envPath=dir+'/private.env'
 if(!fs.existsSync(envPath)){
  const ec=createECDH('prime256v1');ec.generateKeys()
  const env=['VAPID_SUBJECT=mailto:'+contact,'VAPID_PUBLIC_KEY='+ec.getPublicKey().toString('base64url'),'VAPID_PRIVATE_KEY='+ec.getPrivateKey().toString('base64url').padStart(43,'A'),'NOTIFY_SECRET='+randomBytes(32).toString('hex')]
  env[2]='VAPID_PRIVATE_KEY='+Buffer.from(ec.getPrivateKey().toString('hex').padStart(64,'0'),'hex').toString('base64url')
  fs.writeFileSync(envPath,env.join('\n')+'\n',{flag:'wx',mode:0o600})
 }
 const secrets=Object.fromEntries(fs.readFileSync(envPath,'utf8').trim().split('\n').map(v=>v.split('=')))
 if(!/^[a-f0-9]{64}$/.test(secrets.NOTIFY_SECRET)||!/^B[\w-]{86}$/.test(secrets.VAPID_PUBLIC_KEY))throw Error('Kiểm tra private.env')
 const schema=fs.readdirSync('supabase/migrations').filter(x=>x.endsWith('.sql')).sort().map(n=>fs.readFileSync('supabase/migrations/'+n,'utf8')).join('\n')
 fs.writeFileSync(dir+'/install-private.sql',`begin;
${pair?fs.readFileSync('local/verify-users.sql','utf8'):''}
${schema}
select vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'contact_key');
select vault.create_secret('${url}','project_url');
select vault.create_secret('${secrets.NOTIFY_SECRET}','notify_secret');
insert into public.profiles(id,display_name,role) values
('${lead}','Thợ 1','lead'),('${artist}','Thợ 2','artist');
commit;`,{mode:0o600})
 const out=dir+'/web'
 fs.mkdirSync(out,{recursive:true})
 execFileSync(process.execPath,['build.mjs'],{env:{...process.env,PILOT_DIR:out,SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,VAPID_PUBLIC_KEY:secrets.VAPID_PUBLIC_KEY}})
 const files=['index.html','app.js','style.css','sw.js','192.png','512.png','manifest.webmanifest','_headers']
 for(const f of files){
  if(!['index.html','app.js'].includes(f))fs.copyFileSync('public/'+f,out+'/'+f)
  const data=fs.readFileSync(out+'/'+f)
  if([secrets.NOTIFY_SECRET,secrets.VAPID_PRIVATE_KEY,'Khách da khô'].some(x=>data.includes(x))||/sb_secret_[A-Za-z0-9_-]{12,}/ .test(data.toString()))throw Error('Phát hiện dữ liệu riêng trong giao diện')
 }
 const zip='../Amee-Web.zip'
 execFileSync('zip',['-q',zip,...files],{cwd:out})
 console.log('Đã tạo '+dir+'. Chỉ tải Amee-Web.zip lên Cloudflare Pages. Giữ kín private.env và install-private.sql.')
}finally{rl.close()}
