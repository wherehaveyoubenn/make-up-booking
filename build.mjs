import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import fs from 'node:fs'
import {PNG} from 'pngjs'
const read=p=>fs.readFileSync(p,'utf8')
const shell=`<!doctype html><html lang="vi"><meta charset=utf-8><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Amee Bookings</title><meta name="theme-color" content="#792e50"><link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="192.png"><link rel="stylesheet" href="style.css"><body><main><section class="login" role="status"><div class="brand">Amee Bookings</div><p>Đang tải lịch…</p></section></main><dialog></dialog><output></output><script src="app.js"></script></body></html>`
for(const size of [192,512]){
 const png=new PNG({width:size,height:size})
 for(let i=0;i<size*size;i++){
 let x=i%size/size-.5,y=Math.floor(i/size)/size-.5,r=Math.hypot(x,y)
 png.data.set(r<.26+.082*Math.cos(6*Math.atan2(y,x))&&r>.063?[255,223,228,255]:[121,46,80,255],i*4)
 }
 fs.writeFileSync('public/'+size+'.png',PNG.sync.write(png))
}
for(const demo of [false,true]){
 if(demo&&(process.env.PILOT_DIR||!fs.existsSync('local/history.json')))continue
 const folder=process.env.PILOT_DIR||'public';if(process.env.SUPABASE_PUBLISHABLE_KEY&&!/^sb_publishable_[a-z0-9_-]+$/i.test(process.env.SUPABASE_PUBLISHABLE_KEY))throw Error('Chỉ dùng publishable key');const result=await build({entryPoints:['app.js'],bundle:true,write:false,minify:true,define:{DEMO:String(demo),HISTORY:demo?read('local/history.json'):'[]',CONFIG:JSON.stringify([process.env.SUPABASE_URL,process.env.SUPABASE_PUBLISHABLE_KEY,process.env.VAPID_PUBLIC_KEY])}})
 if(demo)fs.writeFileSync('Amee Bookings.html',shell.replace(/<link.*?<body>/,'<style>'+read('public/style.css')+'</style><body>').replace('<script src="app.js">',()=>'<script>'+result.outputFiles[0].text))
 else{
  const js=result.outputFiles[0].contents
  const release=createHash('sha256').update(shell).update(js).update(read('public/style.css')).update(read('public/sw.js')).digest('hex').slice(0,12)
  const html=shell.replace('style.css','style.css?v='+release).replace('app.js','app.js?v='+release)
  fs.writeFileSync(folder+'/index.html',html)
  fs.writeFileSync(folder+'/app.js',js)
 }
}
