const release=new URL(self.location.href).searchParams.get('v')||'bridge'
const cacheName='amee-shell-9-'+release
const root=new URL('./',self.registration.scope).href
const assets=['style.css','app.js','192.png','512.png','manifest.webmanifest']
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 const page=await fetch(root,{cache:'no-store'})
 if(!page.ok)throw Error('Missing app shell')
 const html=await page.clone().text()
 const version=html.match(/app\.js\?v=([a-z0-9]+)/)?.[1]
 if(release!=='bridge'&&version!==release)throw Error('Release changed')
 const urls=assets.map(file=>root+file+(version&&/\.(css|js)$/.test(file)?'?v='+version:''))
 await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))
 await cache.put(root,page)
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim()
 const keys=await caches.keys()
 await Promise.all(keys.filter(k=>k==='amee1'||k.startsWith('amee-shell-')&&k!==cacheName).map(k=>caches.delete(k)))
})()))
self.addEventListener('fetch',event=>{
 const request=event.request
 const url=new URL(request.url)
 if(request.method!=='GET'||url.origin!==self.location.origin)return
 const path=url.origin+url.pathname
 if(path===root&&request.mode==='navigate'){
  event.respondWith(fetch(request,{cache:'no-store'}).catch(async()=>await (await caches.open(cacheName)).match(root)||Response.error()))
 }else if(assets.some(file=>root+file===path)){
  event.respondWith((async()=>{
   const cache=await caches.open(cacheName)
   return await cache.match(request)||fetch(request,{cache:'reload'})
  })())
 }
})
self.addEventListener('push',event=>{
 const message=event.data?.text()||'Mở ứng dụng để xem lịch.'
 const body=message.replace(/(\d{1,2}:\d{2} \d{2}\/\d{2})\/\d{4}/,'$1')
 event.waitUntil(self.registration.showNotification('Amee Bookings',{body,data:{message},icon:'192.png'}))
})
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil((async()=>{
  const windows=await clients.matchAll({type:'window',includeUncontrolled:true})
  const existing=windows.find(w=>w.url.startsWith(self.registration.scope))
  const match=(e.notification.data?.message||e.notification.body).match(/(\d{2})\/(\d{2})\/(\d{4})/)
  const day=match?[match[3],match[2],match[1]].join('-'):''
  if(existing){
   existing.postMessage(day?{day}:'inbox')
   return existing.focus()
  }
  return clients.openWindow(day?'./?day='+day:'./?inbox=1')
 })())
})
