const cacheName='amee-shell-8'
const assets=['./','./style.css','./app.js','./192.png','./512.png','./manifest.webmanifest']
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets).then(()=>self.skipWaiting()))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k==='amee1'||k.startsWith('amee-shell-')&&k!==cacheName).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!assets.some(a=>new URL(a,self.registration.scope).href===e.request.url))return
 e.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  const hit=await cache.match(e.request)
  if(hit)return hit
  try{const r=await fetch(e.request);if(r.ok)await cache.put(e.request,r.clone());return r}
  catch{return await cache.match(e.request)||Response.error()}
 })())
})
self.addEventListener('push',e=>e.waitUntil(self.registration.showNotification('Amee Bookings',{body:e.data?.text()||'Mở ứng dụng để xem lịch.',icon:'192.png'})))
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil((async()=>{
  const windows=await clients.matchAll({type:'window',includeUncontrolled:true})
  const existing=windows.find(w=>w.url.startsWith(self.registration.scope))
  const match=e.notification.body.match(/(\d{2})\/(\d{2})\/(\d{4})/)
  const day=match?[match[3],match[2],match[1]].join('-'):''
  if(existing){
   existing.postMessage(day?{day}:'inbox')
   return existing.focus()
  }
  return clients.openWindow(day?'./?day='+day:'./?inbox=1')
 })())
})
