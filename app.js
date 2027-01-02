import {createClient} from '@supabase/supabase-js'
const [url,key,vapid]=CONFIG,db=!DEMO&&url&&key?createClient(url,key):null
const $=s=>document.querySelector(s),main=$('main'),modal=$('dialog')
const paths={cal:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1',history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l3 2',people:'M16 21v-2a7 5 0 0 0-14 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0m4-4a4 4 0 0 1 0 8m1 4q5 1 4 6',bell:'M3 17q3-3 3-8a6 6 0 0 1 12 0q0 5 3 8ZM10 20q2 3 4 0',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',plus:'M12 4v16M4 12h16',close:'M5 5l14 14M19 5L5 19',down:'M5 9l7 7 7-7',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',check:'M4 12l5 5L20 6'}
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]}"/></svg>`
const brand='<div class="brand">Amee Bookings</div>'
Object.assign(paths,{settings:'M10 2h4l1 3 3-1 3 4-2 3 2 3-2 5-4-1-1 4h-4l-1-4-4 1-2-5 2-3-2-3 3-4 3 1ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',theme:'M21 14A9 9 0 1 1 10 3a8 8 0 0 0 11 11',report:'M3 4h18v13H9l-6 4ZM12 8v3m0 3v.1'})
document.documentElement.dataset.theme=localStorage.ameeTheme||'light'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const btn=(a,s,c='',title='')=>`<button type="button" data-a="${a}" class="${c}" ${title?'aria-label="'+title+'"':''}>${s}</button>`
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'})
const date=d=>new Date(d+'T12:00:00Z'),shift=(d,n)=>new Date(+date(d)+n*86400000).toISOString().slice(0,10),month=d=>d.slice(0,7),day=d=>+d.slice(8),fmt=d=>d.split('-').reverse().join('/'),week=d=>(date(d).getUTCDay()+6)%7
const days=['Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy','Chủ nhật'],states={pending:'Chờ xác nhận',confirmed:'Đã xác nhận',completed:'Hoàn thành',cancelled:'Đã hủy'}
let dismissedFor=''
let selected=today(),scope=0,offset=0,page=0,filter='',rows=[],team=[],me,channel,timer
const lead=()=>me.role==='lead',person=id=>team.find(x=>x.id===id),name=id=>esc(person(id)?.display_name||'Đã khóa'),color=id=>person(id)?.role==='lead'?'rose':'mint'
const demoTeam=[{id:'1',display_name:'Thợ 1',role:'lead',is_active:true},{id:'2',display_name:'Thợ 2',role:'artist',is_active:true}]
const samples=[['02','08','Hà My'],['05','14','Linh'],['08','10','Mai Anh'],['11','08','Quỳnh'],['14','09','Linh'],['18','13','Hà My'],['22','11','Trang'],['24','09','Mai Anh'],['26','09','Hà My'],['28','13','Ngọc'],['30','14','Minh Anh'],['31','14','Thảo Vy']]
function demo(){
 team=JSON.parse(localStorage.ameeTeam||'null')||demoTeam
 me=team[0];filter=me.id;selected=today();inbox=JSON.parse(localStorage.ameeInbox||'[]');reports=JSON.parse(localStorage.ameeReports||'[]')
 rows=JSON.parse(localStorage.ameeData||'null')||[...HISTORY.map(r=>({...r,id:String(r.source_id),assigned_to:'2'})),...samples.map(([d,h,n],i)=>({id:'m'+i,sample:true,booking_date:'2026-12-'+d,start_time:h+':00',end_time:(+h+2)+':00',entry_type:'booking',assigned_to:'1',customer_name:n,quantity:2,status:+d<30?'completed':'confirmed',phone_masked:'******6789',customer_request:'Trang điểm dự tiệc',notes:''}))]
 for(const r of rows)if(r.source_id&&r.customer_request===undefined){const h=HISTORY.find(x=>x.source_id===r.source_id);if(h){r.customer_request=h.customer_request;r.notes=(r.notes||'').replace(h.customer_request,'').trim()}}
 render()
}
function toast(s){if(modal.open){alert(s);return}clearTimeout(timer);$('output').textContent=s;timer=setTimeout(()=>$('output').textContent='',4000)}
modal.onclose=()=>{if(!modal.open)modal.innerHTML=''};function popup(title,html){modal.innerHTML=`<div class="line"><h2>${title}</h2>${btn('close',icon('close'),'','Đóng')}</div>${html}`;modal.showModal()}
async function check(query){let {data,error}=await query;if(error)throw Error(error.message);return data}
async function rpc(fn,p){return check(db.rpc(fn,p))}
function login(){modal.close();
 main.innerHTML=`<section class="login">${brand}<h1>Đăng nhập</h1><p>Chỉ dành cho email đã được mời.</p><form id="login"><label>Email<input type=email name=email required autocomplete=username></label><label>Mật khẩu<input type=password name=password required autocomplete=current-password></label><button class="primary">Đăng nhập</button></form>${DEMO?btn('demo','Mở lại bản mẫu','border'):''}</section>`
}
let pushDay=''
let revision=0,loadedMonth='',syncTimer
function scheduleSync(){
 clearTimeout(syncTimer)
 syncTimer=setTimeout(()=>{if(me&&!document.hidden)refresh().catch(fail)},160)
}
async function refresh(){
 clearTimeout(syncTimer)
 const rev=++revision
 if(!db)return render()
 const session=(await db.auth.getSession()).data.session
 if(!session){me=null;rows=[];team=[];return login()}
 if(me?.id!==session.user.id){filter=session.user.id;dismissedFor=''}
 if(pushDay){selected=pushDay;filter='';page=0;pushDay=''}
 let m=month(selected)+'-01',start=shift(m,-week(m))
 const inHistory=page===1
 let members,data,messages=inbox,bugs=[]
 if(inHistory){
  const snapshot=await rpc('history_snapshot')
  members=snapshot.members
  data=snapshot.entries
 }else{
  const tomorrow=shift(today(),1),end=shift(start,42)
  const bookings=db.from('bookings').select('*')
  const calendarQuery=tomorrow<start||tomorrow>=end
   ?bookings.or(`and(booking_date.gte.${start},booking_date.lt.${end}),and(booking_date.eq.${tomorrow},assigned_to.eq.${session.user.id})`)
   :bookings.gte('booking_date',start).lt('booking_date',end)
  ;[members,data,messages,bugs]=await Promise.all([
   check(db.from('profiles').select('*').order('role',{ascending:false}).order('display_name')),
   check(calendarQuery),
   page===2?loadFeed():inbox,
   page===3?check(db.from('bug_reports').select('*').order('created_at',{ascending:false}).limit(30)):[]
  ])
 }
 if(rev!==revision||month(m)!==month(selected))return
 me=members.find(x=>x.id===session.user.id&&x.is_active)
 if(!me){rows=[];team=[];login();await db.auth.signOut({scope:'local'});throw Error('Tài khoản chưa được cấp quyền')}
 loadedMonth=inHistory?'all':month(m);team=members;rows=data;inbox=messages;reports=bugs
 if(!channel){
  syncDevice().catch(()=>toast('Chưa đồng bộ được thông báo. Mở Cài đặt → Thông báo để thử lại.'))
  channel=db.channel('changes')
  for(const table of ['bookings','profiles','inbox'])channel.on('postgres_changes',{event:'*',schema:'public',table},scheduleSync)
  channel.subscribe()
 }
 render()
}
const isBooking=r=>r.entry_type==='booking',time=r=>r.start_time?.slice(0,5)||'Cả ngày',qty=r=>r.quantity?r.quantity+' khách':'Chưa rõ số khách',label=r=>isBooking(r)?esc(r.customer_name)||'Chi tiết lịch hẹn':r.entry_type==='off'?'Ngày nghỉ':'Nghỉ trưa'
const dotColor=id=>person(id)?.dot_color||(color(id)==='rose'?'#ca5285':'#239987')
const statusText=r=>r.status==='cancelled'&&(r.cancel_kind==='boom'||(!r.cancel_kind&&/\bboom\b/i.test(r.notes)))?'Boom':states[r.status]
const ranges=['Tất cả','Hoàn thành','Chưa làm','Hủy/Boom','Chưa xác nhận','Đã xác nhận']
function logView(history){
 const stats={
  total:history.filter(r=>r.status==='completed').length,
  cancelled:history.filter(r=>r.status==='cancelled').length
 }
 const filtered=history.filter(r=>[true,r.status==='completed',['confirmed','pending'].includes(r.status),r.status==='cancelled',r.status==='pending',r.status==='confirmed'][scope]).reverse()
 const pages=Math.ceil(filtered.length/5)
 offset=Math.max(0,Math.min(offset,pages-1))
 const entries=filtered.slice(offset*5,offset*5+5)
 return `<div class="numbers"><section>Hoàn thành<b>${stats.total}</b></section><section>Tổng số ca<b>${history.length}</b></section><section>Hủy/Boom<b>${stats.cancelled}</b></section></div>

 <section class="history">${entries.map(r=>btn('open:'+r.id,`<div><b>${fmt(r.booking_date)}</b> <span class="range">${time(r)} – ${r.end_time.slice(0,5)}</span><div class="row">${bar(r.assigned_to)}${name(r.assigned_to)} · ${qty(r)}</div></div><small class="${r.status}">${statusText(r)}</small>`,'log')).join('')||'<p>Không có lịch hẹn phù hợp.</p>'}
 ${pages>1?`<div class="pager"><button data-a="turn:-1" aria-label="Trang trước" ${offset?'':'disabled'}>${icon('left')}</button><span>Trang ${offset+1} / ${pages} · ${filtered.length} lịch</span><button data-a="turn:1" aria-label="Trang sau" ${offset+1<pages?'':'disabled'}>${icon('right')}</button></div>`:''}</section>
 ${DEMO&&(!historyWorker||historyWorker==='1')?'<p>Ca minh họa của Thợ 1 không tính vào lịch sử và thống kê.</p>':''}`
}
function chooseColor(){
 const palette=['#ca5285','#239987','#4276dc','#9355d0','#e17a1b','#bc3539']
 popup('Màu chấm của tôi',`<form id="dot"><div class="palette">${palette.map((c,i)=>btn('swatch:'+c,`<i style="--dot:${c}"></i>`,'',['Hồng','Xanh ngọc','Xanh dương','Tím','Cam','Đỏ'][i])).join('')}</div><label class="custom">Màu tùy chọn<input type="color" name="hex" value="${dotColor(me.id)}"></label><button class="primary">Lưu màu</button></form>`)
}
const bar=(id)=>`<i style="--dot:${dotColor(id)}"></i>`
function card(r){
 const title=isBooking(r)?qty(r):label(r)
 return btn('open:'+r.id,`<div class="line"><b>${time(r)}${r.end_time?' – '+r.end_time.slice(0,5):''}</b><strong>${title}</strong></div><div class="line"><span class="row">${bar(r.assigned_to)}${name(r.assigned_to)}${r.customer_name?' · '+esc(r.customer_name):''}${r.sample?' (mẫu)':''}</span>${isBooking(r)?`<small class="${r.status}">${statusText(r)}</small>`:''}</div>`,'card '+color(r.assigned_to))
}
const tabs=['Lịch','Lịch sử','Thông báo','Cài đặt']
let inbox=[],reports=[]
const past=d=>d<today()
const clock=()=>new Date().toLocaleTimeString('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit'})
function settings(){
 const items=[['account','people','Tài khoản'],['palette','theme','Màu chấm của tôi '+bar(me.id)],['theme','theme','Giao diện'],['bell','bell','Thông báo'],['report','report','Báo lỗi']]
 return `<section class="settings">${items.map(([a,i,t])=>btn(a,icon(i)+t+icon('right'))).join('')}</section>
 ${release?btn('upgrade','Kiểm tra cập nhật · '+release,'border'):''}
 ${lead()?`<div class="line subtitle"><h2>Thành viên</h2>${btn('invite','Mời thợ','border')}</div>${team.map(t=>`<section class="member line"><b>${name(t.id)} · ${t.role==='lead'?'Quản trị viên':'Thợ'}</b>${btn('rename:'+t.id,'Đổi tên','border')}${t.role==='artist'?btn('toggle:'+t.id,t.is_active?'Khóa tài khoản':'Kích hoạt','border'):''}</section>`).join('')}${reports.length?'<h2>Báo lỗi đã nhận</h2>'+reports.map(x=>'<section class="member">'+name(x.author)+' · '+esc(x.body)+'</section>').join(''):''}`:''}`
}
let feedPage=0,readFilter='all'
function loadFeed(){
 let query=db.from('inbox').select('*').order('id',{ascending:false})
 if(readFilter==='new')query=query.is('read_at',null)
 if(readFilter==='read')query=query.not('read_at','is',null)
 return check(query.range(feedPage*5,feedPage*5+5))
}
function reminderTime(){return (me.reminder_time||'20:00').slice(0,5)}
function notices(){
 const own=inbox.filter(x=>x.recipient===me.id)
 const feed=DEMO?own.filter(x=>readFilter==='all'||Boolean(x.read_at)===(readFilter==='read')).slice(feedPage*5):own
 const items=feed.slice(0,5).map(x=>{
  const stamp=new Date(x.created_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'})
  const formatted=x.message
   .replace(/(\d{2}\/\d{2})(?:\/\d{4})? lúc (\d{2}):(\d{2})/,(_,day,h,m)=>Number(h)+':'+m+' '+day)
   .replace(/(\d{2}\/\d{2}) lúc (\d{2})\b/,(_,day,h)=>Number(h)+'h '+day)
   .replace(/(\d{1,2}:\d{2} \d{2}\/\d{2})\/\d{4}/,'$1')
  const message=esc(formatted.replace(/\. (Mở Amee|Bấm|Bấm vào app) để xem chi tiết\.$/,''))
  return btn('notice:'+x.id,`<small>${x.read_at?'Đã đọc':'● Chưa đọc'} · ${stamp}</small><span>${message}</span>${x.event_date?'<small>Xem lịch '+fmt(x.event_date)+' ›</small>':''}`,x.read_at?'notice':'notice unread')
 }).join('')
 return `<section class="member line"><b>Nhắc lịch ngày mai · ${me.reminder_enabled===false?'Tắt':reminderTime()}</b>${btn('bell','Cài đặt','border')}</section>
 <div class="scopes">${[['all','Tất cả'],['new','Chưa đọc'],['read','Đã đọc']].map(([key,label])=>btn('feed:'+key,label,readFilter===key?'chosen':'')).join('')}</div>
 ${btn('readall','Đánh dấu tất cả đã đọc','readall')}
 <section>${items||'<p>Không có thông báo phù hợp.</p>'}
 <div class="pager">${feedPage?btn('feedpage:-1','‹ Trước'):''}<span>Trang ${feedPage+1}</span>${feed.length>5?btn('feedpage:1','Sau ›'):''}</div></section>`
}
async function syncDevice(){
 if(!db||!me||!navigator.serviceWorker||window.Notification?.permission!=='granted')return null
 const reg=await navigator.serviceWorker.getRegistration()
 const sub=await reg?.pushManager?.getSubscription()
 if(sub){
  const {endpoint,keys}=sub.toJSON()
  await rpc('register_device',{ep:endpoint,k:keys})
 }
 return sub
}
async function reminderSettings(){
 const enabled=me.reminder_enabled!==false
 const subscribed=await syncDevice()
 const deviceActions=DEMO?'<small>Bản mẫu</small>':subscribed
  ?btn('selftest','Gửi tin thử','border')+btn('unpush','Tắt trên máy này','border')
  :btn('push','Bật thông báo','primary')
 popup('Thông báo',`<div class="notificationSettings">
 <form id="reminder">
 <h3>Nhắc lịch ngày mai</h3>
 <label for="reminderTime">Giờ nhắc<small>Giờ Việt Nam</small></label>
 <input id="reminderTime" name="at_time" type="time" required value="${reminderTime()}">
 <div class="reminderState">Trạng thái<strong>${enabled?'Đang bật':'Đang tắt'}</strong></div>
 ${btn('toggleReminder',enabled?'Tắt nhắc lịch':'Bật nhắc lịch','border')}
 <button class="primary">Lưu giờ nhắc</button></form>
 <div class="deviceSettings">
 <h3>Thông báo trên iPhone</h3>
 <p>Mở Amee từ Màn hình chính để nhận thông báo về ca và lịch ngày mai.</p>
 ${deviceActions}
 </div></div>`)
}
async function updateReminder(enabled){
 const form=$('#reminder')
 if(!form.reportValidity())return
 const at_time=form.at_time.value.slice(0,5)
 if(DEMO){
  Object.assign(me,{reminder_enabled:enabled,reminder_time:at_time})
  localStorage.ameeTeam=JSON.stringify(team)
 }else await rpc('set_reminder',{enabled,at_time})
 modal.close()
 await refresh()
 toast(enabled?'Đã bật nhắc lịch lúc '+at_time:'Đã tắt nhắc lịch')
}
async function readNotice(id){
 const entry=inbox.find(x=>String(x.id)===id&&x.recipient===me.id)
 if(id&&!entry)return
 if(DEMO){
  for(const x of inbox)if(x.recipient===me.id&&(!id||x===entry))x.read_at=new Date().toISOString()
  localStorage.ameeInbox=JSON.stringify(inbox)
 }else if(!entry?.read_at)await rpc('read_alert',{alert_id:id||null})
 feedPage=0
 if(entry?.event_date){
  selected=entry.event_date
  page=0
  filter=''
  window.scrollTo(0,0)
 }
 await refresh()
 if(!id)toast('Đã đánh dấu tất cả đã đọc')
}
let historyDate='',historyWorker='',historyFrom='',historyTo=''
const historyPeriods=[
 ['','Tất cả'],['lastMonth','Tháng trước'],['lastWeek','Tuần trước'],['today','Hôm nay'],
 ['thisWeek','Tuần này'],['thisMonth','Tháng này'],['nextMonth','Tháng sau'],['custom','Tùy chỉnh']
]
function historyBounds(){
 const current=today()
 switch(historyDate){
  case 'today':return [current,current]
  case 'thisWeek':
  case 'lastWeek':{
   const monday=shift(current,(historyDate==='thisWeek'?0:-7)-week(current))
   return [monday,shift(monday,6)]
  }
  case 'thisMonth':
  case 'nextMonth':{
   const first=date(month(current)+'-01')
   first.setUTCMonth(first.getUTCMonth()+(historyDate==='nextMonth'?1:0))
   const start=first.toISOString().slice(0,10)
   first.setUTCMonth(first.getUTCMonth()+1,0)
   return [start,first.toISOString().slice(0,10)]
  }
  case 'lastMonth':{
   const end=shift(month(current)+'-01',-1)
   return [month(end)+'-01',end]
  }
  case 'custom':return [historyFrom,historyTo]
  default:return ['','']
 }
}
function historyResults(){
 const [from,to]=historyBounds()
 if(historyDate==='custom'){
  if(!from||!to)return '<p role="status">Chọn ngày bắt đầu và ngày kết thúc.</p>'
  if(from>to)return '<p role="alert">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p>'
 }
 const matches=rows.filter(r=>!r.sample&&isBooking(r)
  &&(!historyWorker||r.assigned_to===historyWorker)
  &&(!from||r.booking_date>=from)&&(!to||r.booking_date<=to))
 matches.sort((a,b)=>(a.booking_date+time(a)).localeCompare(b.booking_date+time(b)))
 const caption=from&&from!==to&&historyDate!=='custom'?`<div class="periodCaption">${fmt(from)} – ${fmt(to)}</div>`:''
 return caption+logView(matches)
}
function historyView(){
 if(!DEMO&&loadedMonth!=='all')return '<p role="status">Đang tải lịch sử…</p>'
 const option=(value,label,current)=>`<option value="${value}" ${value===current?'selected':''}>${label}</option>`
 return `<div class="historyFilters">
 <label>Trạng thái<select id="historyStatus">${ranges.map((s,i)=>option(i,s,scope)).join('')}</select></label>
 <label>Thợ<select id="historyWorker"><option value="">Tất cả</option>${team.map(t=>option(t.id,name(t.id),historyWorker)).join('')}</select></label>
 <label>Ngày<select id="historyDate">${historyPeriods.map(([key,label])=>option(key,label,historyDate)).join('')}</select></label>
 ${historyDate==='custom'?`<div class="pair historyBounds">
 <label>Từ ngày<span class="boundDate"><input id="historyFrom" type="date" value="${historyFrom}"><span aria-hidden="true">${fmt(historyFrom)||"Chọn ngày"}</span></span></label>
 <label>Đến ngày<span class="boundDate"><input id="historyTo" type="date" value="${historyTo}"><span aria-hidden="true">${fmt(historyTo)||"Chọn ngày"}</span></span></label>
 </div>`:''}</div><div id="historyResults">${historyResults()}</div>`
}
document.addEventListener('input',event=>{
 const {id,value}=event.target
 if(id==='historyFrom')historyFrom=value
 else if(id==='historyTo')historyTo=value
 else return
 offset=0
 event.target.nextElementSibling.textContent=fmt(value)||'Chọn ngày'
 $('#historyResults').innerHTML=historyResults()
})
document.addEventListener('change',event=>{
 const {id,value}=event.target
 if(id==='historyDate')historyDate=value
 else if(id==='historyWorker')historyWorker=value
 else if(id==='historyStatus')scope=Number(value)
 else return
 offset=0
 render()
})
function render(){
 let m=month(selected),first=m+'-01',start=shift(first,-week(first)),list=rows.filter(r=>!filter||r.assigned_to===filter).sort((a,b)=>(a.booking_date+time(a)).localeCompare(b.booking_date+time(b))),allOn=d=>list.filter(r=>r.booking_date===d),on=d=>allOn(d).filter(r=>r.status!=='cancelled')
 let nav=tabs.map((n,i)=>(i===2&&lead()?btn('new',icon('plus'),'add','Tạo ca'):'')+btn('page:'+i,icon(['cal','history','bell','settings'][i])+n,i===page?'active':'')).join('')
 let period='Tháng '+Number(m.slice(5))+' năm '+m.slice(0,4)
 const agenda=d=>`<aside><div class="banner"><h2>${days[week(d)]}, ${day(d)} tháng ${+d.slice(5,7)}</h2><span>${on(d).reduce((n,r)=>n+r.quantity,0)} khách</span></div><div class="stack">${allOn(d).map(card).join('')||'<p>Không có ca hẹn</p>'}</div></aside>`
 const current=today()
 const tomorrow=shift(current,1)
 const times=!page&&filter===me.id&&dismissedFor!==me.id+tomorrow
  ?on(tomorrow).filter(r=>isBooking(r)&&r.start_time&&['pending','confirmed'].includes(r.status)).map(time):[]
 let grid=page?'':Array.from({length:month(shift(start,35))===m?42:35},(_,i)=>{
 let d=shift(start,i)
 const entries=on(d)
 const off=entries.some(r=>r.entry_type==='off')
 const ids=[...new Set(entries.filter(isBooking).map(r=>r.assigned_to))].sort()
 const description=[fmt(d),off?'Ngày nghỉ':'',...ids.map(name)].filter(Boolean).join(', ')
 return `<button class="cell ${off?'off':''} ${month(d)!==m?'muted':''} ${d===selected?'picked':''} ${d===current?'today':''}" data-a="date:${d}" aria-label="${description}" aria-pressed="${d===selected}"><span>${day(d)}</span><div>${ids.map(bar).join('')}</div></button>`
 }).join('')
 const sorted=[me,...team.filter(t=>t.id!==me.id)]
 main.innerHTML=`<header><section>${brand}<div class="row">${DEMO?'<small class="demo">Bản mẫu</small>':''}${btn('account',`<b class="avatar ${color(me.id)}">${esc(me.display_name.slice(0,1)+me.display_name.slice(-1))}</b><span>${name(me.id)}</span>${icon('down')}`,'profile','Tài khoản')}</div></section></header><nav>${nav}</nav>
 <article>${page?'<div class="title"><h1>'+tabs[page]+'</h1></div>':''}
 ${page===3?settings():page===2?notices():page===1?historyView():`
 <div><div class="line tools"><div class="row">${btn('prev',icon('left'),'border','Trước')}<h2>${period}</h2>${btn('next',icon('right'),'border','Sau')}${btn('today','Hôm nay','border now')}</div></div>
 <div class="filters">${sorted.map(t=>btn('filter:'+t.id,bar(t.id)+name(t.id),filter===t.id?'selected':'')).join('')+btn('filter:','Tất cả',!filter?'selected':'')}</div>
 ${times.length?`<div class="tomorrow"><span role="status">Mai bạn sẽ có ca lúc ${times.map(esc).join(', ')}.</span>${btn('dismissTomorrow','×','','Đóng nhắc lịch')}</div>`:''}
 </div>
 ${db&&loadedMonth!==m?'<p role="status">Đang tải lịch…</p>':`<div class="layout"><section class="grid">${days.map((x,i)=>'<div class="weekday">'+(i===6?'CN':'T'+(i+2))+'</div>').join('')}${grid}</section>${agenda(selected)}</div>`}`}
 </article>`

}
const field=(l,n,v='',type='text',attrs='')=>`<label>${l}<input type="${type}" name="${n}" value="${esc(v)}" ${attrs}></label>`
function syncTimes(f,r){
 const slots=Array.from({length:48},(_,i)=>String(Math.floor(i/2)).padStart(2,'0')+(i%2?':30':':00'))
 const sameDay=f.booking_date.value===r.booking_date
 function options(select,times,original,preferred){
  if(sameDay&&original&&!times.includes(original))times.push(original)
  times.sort()
  const value=select.value||original
  select.replaceChildren(...times.map(t=>new Option(t,t)))
  select.value=times.includes(value)?value:times.find(t=>t>=preferred)||times.at(-1)||''
 }
 const min=f.booking_date.value===today()?clock():''
 options(f.start_time,slots.slice(0,-1).filter(t=>t>min),r.start_time?.slice(0,5),'08:00')
 function updateEnd(){
  const start=f.start_time.value
  const ends=slots.filter(t=>t>start)
  const old=r.end_time?.slice(0,5)
  options(f.end_time,ends,old>start?old:null,ends[3]||ends.at(-1))
 }
 f.start_time.onchange=updateEnd
 updateEnd()
}
function edit(r={}){
 let d=r.booking_date||(page===0?selected:today())
 if(past(d))d=today()
 if(!r.id&&d===today()&&clock()>='23:00')d=shift(d,1)
 popup(r.id?'Chỉnh ca':'Tạo ca',`<form id="edit" data-id="${r.id||''}">
 ${field('Ngày hẹn','booking_date',d,'date','required min="'+today()+'"')}
 <div class="pair"><label>Bắt đầu<select name="start_time" required></select></label><label>Kết thúc<select name="end_time" required></select></label></div>
 <div class="pair">${field('Tên khách','customer_name',r.customer_name,'text','maxlength=80')+field('SĐT','phone','','tel','inputmode=numeric pattern="[0-9]{9,15}" autocomplete=off placeholder="'+(r.phone_masked||'Không bắt buộc')+'"')}</div>
 <div class="pair">${field('Số khách','quantity',r.quantity||1,'number','required min=1 max=100')}<label>Phụ trách<select name="assigned_to">${team.filter(t=>t.is_active).map(t=>`<option value="${t.id}" ${t.id===(r.assigned_to||filter||team[1]?.id)?'selected':''}>${name(t.id)}</option>`).join('')}</select></label></div>
 <label id="statusField">Trạng thái<select name="status">${Object.entries(states).map(([k,v])=>`<option value="${k}" ${k===r.status?'selected':''}>${v}</option>`).join('')}</select></label>
 <label>Yêu cầu của khách<textarea rows="1" name="customer_request" maxlength="1500" placeholder="Tone, loại da, kiểu tóc, mã mi">${esc(r.customer_request)}</textarea></label><label>Ghi chú nội bộ<textarea rows="1" name="notes" maxlength="2000" placeholder="Khách trễ 30 phút, lời nhắn giữa hai thợ">${esc(r.notes)}</textarea></label><button class="primary">Lưu ca</button></form>`)
 const f=$('#edit');syncTimes(f,r);f.booking_date.onchange=()=>{
  if(f.booking_date.value===today()&&clock()>='23:00'&&!r.id){f.booking_date.value=shift(today(),1);toast('Hôm nay đã hết khung giờ. Đã chọn ngày mai.')}
  syncTimes(f,r)
 }
 const status=f.elements.status
 const hint=document.createElement('div')
 hint.className='hint'
 $('#statusField').after(hint)
 function showAssignment(){
  const moved=r.id&&(
   r.booking_date!==f.booking_date.value||r.assigned_to!==f.assigned_to.value||
   time(r)!==f.start_time.value||r.end_time.slice(0,5)!==f.end_time.value
  )
  const reconfirm=moved&&['confirmed','pending'].includes(r.status)
  const delegated=f.assigned_to.value!==me.id
  f.phone.classList.toggle('masked',delegated)
  status.disabled=delegated||reconfirm
  $('#statusField').hidden=delegated||reconfirm
  hint.hidden=!delegated&&!reconfirm
  hint.textContent=reconfirm?'Đổi lịch · Cần xác nhận lại':r.assigned_to===f.assigned_to.value?statusText(r):'Chờ xác nhận · Gửi thông báo khi lưu'
 }
 f.addEventListener('change',showAssignment)
 showAssignment()
}
let opened
function detail(r){
 opened=r
 let mine=me.id===r.assigned_to&&r.status!=='cancelled'&&isBooking(r)
 popup(label(r),`<p>${days[week(r.booking_date)]}, ${fmt(r.booking_date)} · ${time(r)} ${r.end_time?'– '+r.end_time.slice(0,5):''}</p>
 <p>${name(r.assigned_to)} ${isBooking(r)?' · '+qty(r)+' · '+statusText(r):''}</p>
 ${isBooking(r)?'<p id="phone">'+(esc(r.phone_masked)||'Chưa có SĐT')+(lead()&&r.phone_masked?btn('phone:'+r.id,'Xem số','border'):'')+'</p>':''}
 <b>Yêu cầu của khách</b><div class="note">${esc(r.customer_request)||"Chưa có yêu cầu"}</div><b>Ghi chú nội bộ</b><div class="note">${esc(r.notes)||'Không có ghi chú'}${r.full_day?'\nĐánh dấu kín ngày trong file gốc':''}</div>
 <div class="actions">${lead()&&isBooking(r)&&!past(r.booking_date)&&(r.booking_date!==today()||time(r)>clock())?btn('edit:'+r.id,'Chỉnh ca','primary'):''}${(lead()&&isBooking(r)&&['pending','confirmed'].includes(r.status))?btn('cancel:'+r.id,'Hủy / Boom','border'):''}
 ${lead()&&isBooking(r)?btn('delete:'+r.id,'Xóa ca','border danger'):''}
 ${mine?(r.status==='pending'?btn('confirmed:'+r.id,icon('check')+'Xác nhận','primary'):r.status==='confirmed'?btn('completed:'+r.id,icon('check')+'Hoàn thành','primary')+(!lead()?btn('cancel:'+r.id,'Hủy / Boom','border'):''):'')+(!lead()?btn('note:'+r.id,'Thêm ghi chú','border'):''):''}</div>`)
}
async function save(data){
 if(data.booking_date&&(past(data.booking_date)||(data.booking_date===today()&&data.start_time<=clock())))throw Error('Vui lòng chọn giờ hẹn trong tương lai')
 if(/(?:\d[\s.()+-]*){8}/.test((data.customer_request||'')+' '+(data.notes||'')+' '+(data.customer_name||'')))throw Error('Chỉ nhập SĐT trong ô riêng')
 if(data.start_time&&data.end_time<=data.start_time)throw Error('Giờ kết thúc phải sau giờ bắt đầu')
 if(DEMO){
 let old=rows.find(x=>x.id===data.id)
 if(data.phone)data.phone_masked='******'+data.phone.slice(-4)
 delete data.phone
 let r={entry_type:'booking',...old,...data,id:data.id||crypto.randomUUID()}
 if(data.assigned_to&&data.assigned_to!==me.id)r.status=old?.assigned_to===r.assigned_to?old.status:'pending'
 if(r.status!=='cancelled')r.cancel_kind=null
 const moved=!old||['assigned_to','booking_date','start_time','end_time'].some(k=>old[k]!==r[k])
 if(old&&moved&&['pending','confirmed'].includes(old.status)&&r.status!=='cancelled')r.status='pending'
 if((moved||old?.status==='cancelled')&&r.status!=='cancelled'&&rows.some(x=>x.id!==r.id&&x.assigned_to===r.assigned_to&&x.booking_date===r.booking_date&&x.status!=='cancelled'&&(!x.start_time||time(x)<r.end_time.slice(0,5)&&time(r)<x.end_time.slice(0,5))))throw Error('Trùng lịch hoặc ngày nghỉ của thợ')
 rows=rows.filter(x=>x.id!==r.id).concat(r)
 localStorage.ameeData=JSON.stringify(rows)
 const targets=lead()?[...new Set([old?.assigned_to,r.assigned_to])]:['1']
 for(const recipient of targets)if(recipient&&recipient!==me.id)inbox.unshift({id:crypto.randomUUID(),event_date:r.booking_date,recipient,created_at:new Date().toISOString(),message:(recipient!==r.assigned_to&&lead()?'Đã chuyển ca':!old||old.assigned_to!==r.assigned_to?'Ca mới cần xác nhận':data.status==='cancelled'?(data.cancel_kind==='boom'?'Khách boom ca':'Đã hủy ca'):data.status==='completed'?'Đã hoàn thành ca':data.status==='confirmed'?'Đã xác nhận ca':'Cập nhật ca')+' '+time(r).replace(/^0/,'')+' '+fmt(r.booking_date).slice(0,5)+' · '+qty(r)})
 localStorage.ameeInbox=JSON.stringify(inbox)
 }else {
 if(data.id)data.version=opened?.id===data.id?opened.version:null
 try{await rpc('save_booking',{p:data})}catch(e){
  if(e.message.includes('Lịch vừa thay đổi')){modal.close();await refresh()}
  throw e
 }
 }
 if(data.booking_date){selected=data.booking_date;filter=data.assigned_to;page=0;window.scrollTo(0,0)}
 modal.close();await refresh();toast('Đã lưu thay đổi')
}
function fail(e){if(me&&db&&page<2&&loadedMonth!==month(selected)&&$('article [role=status]'))$('article [role=status]').innerHTML=btn('retry','Tải lại lịch','border');toast(e.message||'Không thể kết nối')}
async function action(a,id){
 let r=modal.open&&opened?.id===id?opened:rows.find(x=>x.id===id)
 if(['filter','today','next','prev','page','scope','switch','logout'].includes(a))offset=0
 if(['whole','page','today','prev','next'].includes(a))historyDate=''
 switch(a){
 case 'whole':offset=0;break
 case 'upgrade':return checkRelease(true)
 case 'retry':return refresh()
 case 'close':return modal.close()
 case 'demo':if(DEMO)return demo();return
 case 'page':historyFrom=historyTo=historyWorker='';feedPage=0;readFilter='all';page=+id;scope=0;window.scrollTo(0,0);break
 case 'dismissTomorrow':dismissedFor=me.id+shift(today(),1);return render()
 case 'date':selected=id;break
 case 'today':selected=today();break
 case 'filter':filter=id;break
 case 'scope':scope=+id;break
 case 'turn':offset+=Number(id);return render()
 case 'palette':return chooseColor()
 case 'swatch':$('#dot input').value=id;return
 case 'prev':case 'next':{
  const next=month(shift(month(selected)+'-15',a==='prev'?-30:30))
  selected=next===month(today())?today():next+'-01';break
 }
 case 'new':return edit()
 case 'open':return detail(r)
 case 'edit':return edit(r)
 case 'rename':if(lead())return popup('Đổi tên',`<form id="rename" data-id="${id}">${field('Tên hiển thị','display_name',person(id).display_name,'text','required maxlength=30')}<button class="primary">Lưu tên</button></form>`)
 return
 case 'delete':
 if(!lead()||!r||!isBooking(r)||!confirm('Xóa ca '+time(r)+' ngày '+fmt(r.booking_date)+' của '+person(r.assigned_to).display_name+'? Ca sẽ biến mất khỏi lịch và thống kê. Chọn Hủy / Boom nếu muốn giữ lịch sử.'))return
 if(DEMO){rows=rows.filter(x=>x.id!==id);localStorage.ameeData=JSON.stringify(rows)}
 else await rpc('delete_booking',{bid:id,expected_version:r.version})
 modal.close();await refresh();return toast('Đã xóa ca')
 case 'phone':if(DEMO)return toast('Bản mẫu không lưu số gốc');else{const el=$('#phone');el.textContent=await rpc('reveal',{bid:id})||'Chưa có SĐT';setTimeout(()=>el.textContent=r.phone_masked,30000);return}
 case 'boom':return save({id,status:'cancelled',cancel_kind:'boom'})
 case 'cancel':return popup('Hủy / Boom',`<p>${fmt(r.booking_date)} · ${time(r)} · ${label(r)}</p>`+'<div class="actions">'+btn('cancelled:'+id,'Xác nhận hủy','primary')+btn('boom:'+id,'Khách boom','border')+'</div>')
 case 'cancelled':return save({id,status:'cancelled',cancel_kind:'cancel'})
 case 'confirmed':case 'completed':return save({id,status:a})
 case 'note':return popup('Thêm ghi chú',`<form id="note" data-id="${id}"><textarea name="notes" required maxlength=500></textarea><button class="primary">Lưu ghi chú</button></form>`)
 case 'theme':return popup('Giao diện','<p>Chọn màu hiển thị trên thiết bị này.</p><div class="actions">'+['light','dark'].map((k,i)=>btn('mode:'+k,['Sáng','Tối'][i],document.documentElement.dataset.theme===k?'primary':'border')).join('')+'</div>')
 case 'mode':document.documentElement.dataset.theme=localStorage.ameeTheme=id;modal.close();return
 case 'report':return popup('Báo lỗi','<form id="report"><label>Mô tả lỗi<textarea required maxlength=1500 name="body" placeholder="Không ghi thông tin khách hàng"></textarea></label><button class="primary">'+(DEMO?'Lưu trên máy':'Gửi cho quản trị viên')+'</button></form>')
 case 'password':return popup('Đổi mật khẩu','<form id="password">'+field('Mật khẩu mới','password','','password','required minlength=14')+'<button class="primary">Lưu</button></form>')
 case 'account':return popup(name(me.id),`<p>${lead()?'Quản trị viên':'Thợ trang điểm'}</p><form id="rename">${field("Tên hiển thị","display_name",me.display_name,"text","required maxlength=30")}<button class="border">Lưu tên</button></form><div class="actions">${DEMO?btn('switch','Thử vai Thợ '+(lead()?2:1),'primary')+btn('reset','Đặt lại mẫu','border'):btn('password','Đổi mật khẩu','border')}${btn('logout','Đăng xuất','border')}</div>`)
 case 'reset':if(confirm('Xóa các chỉnh sửa trong bản mẫu?')){localStorage.removeItem('ameeData');localStorage.removeItem('ameeTeam');localStorage.removeItem('ameeReports');localStorage.removeItem('ameeInbox');location.reload()}return
 case 'switch':if(!DEMO)return;window.scrollTo(0,0);me=team[lead()?1:0];page=0;filter=me.id;modal.close();break
 case 'logout':if(db){if('serviceWorker' in navigator){try{const reg=await navigator.serviceWorker.getRegistration(),sub=await reg?.pushManager?.getSubscription();if(sub){await sub.unsubscribe();await rpc('unregister_device',{ep:sub.endpoint})}}catch{toast('Kiểm tra quyền thông báo trên thiết bị sau khi đăng xuất')}}if(channel)await db.removeChannel(channel);channel=null;await db.auth.signOut({scope:'local'})}revision++;loadedMonth='';inbox=[];reports=[];me=null;rows=[];team=[];page=0;filter='';modal.close();return login()
 case 'invite':if(team.length>=5)return toast('Tối đa 5 tài khoản')
 return popup('Mời thợ',`<form id="invite">${field('Tên hiển thị','display_name','','text','required maxlength=30')+field('Email','email','','email','required')}<button class="primary">${DEMO?'Tạo mẫu':'Gửi lời mời'}</button></form>`)
 case 'toggle':if(DEMO){person(id).is_active=!person(id).is_active;localStorage.ameeTeam=JSON.stringify(team)}else await rpc('toggle_artist',{uid:id});break
 case 'unpush':{
 const reg=await navigator.serviceWorker.getRegistration(),sub=await reg?.pushManager?.getSubscription()
 if(sub){await rpc('unregister_device',{ep:sub.endpoint});await sub.unsubscribe()}
 modal.close();return toast('Đã tắt thông báo trên thiết bị này')}
 case 'selftest':await rpc('test_push');modal.close();return toast('Đã yêu cầu gửi tin. Kiểm tra thông báo trên iPhone.')
 case 'bell':return reminderSettings()
 case 'toggleReminder':return updateReminder(me.reminder_enabled===false)
 case 'feed':readFilter=id;feedPage=0;break
 case 'feedpage':feedPage+=Number(id);break
 case 'notice':return readNotice(id)
 case 'readall':return readNotice()
 case 'push':{
 if(!('serviceWorker' in navigator)||!window.Notification||!vapid)throw Error('Cần cài PWA và cấu hình Web Push')
 if(await Notification.requestPermission()!=='granted')throw Error('Chưa có quyền thông báo')
 const reg=await navigator.serviceWorker.ready
 if(!reg.pushManager)throw Error('Cần mở Amee từ Màn hình chính trên iPhone')
 const keyBytes=Uint8Array.from(atob(vapid.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(vapid.length/4)*4,'=')),c=>c.charCodeAt(0))
 const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes})
 const {endpoint,keys}=sub.toJSON()
 await rpc('register_device',{ep:endpoint,k:keys});modal.close();return toast('Đã bật thông báo')}
 }
 if(db&&['date','today','next','prev','page','scope','filter'].includes(a)){
  if(page===0&&loadedMonth===month(selected))return render()
  render()
 }
 await refresh()
}
document.onclick=e=>{let b=e.target.closest('[data-a]');if(b)action(...b.dataset.a.split(':')).catch(fail)}
document.onsubmit=async e=>{
 e.preventDefault();let f=e.target,p=Object.fromEntries(new FormData(f)),id=f.dataset.id,b=f.querySelector('button');b.disabled=true
 try{
 if(f.id==='reminder')return await updateReminder(me.reminder_enabled!==false)
 if(f.id==='dot'){
 if(DEMO){me.dot_color=p.hex;localStorage.ameeTeam=JSON.stringify(team)}
 else await rpc('set_dot_color',p)
 modal.close();await refresh();toast('Đã lưu màu lịch')
 }
 if(f.id==='rename'){if(!p.display_name.trim())throw Error('Vui lòng nhập tên');if(DEMO){person(id||me.id).display_name=p.display_name.trim();localStorage.ameeTeam=JSON.stringify(team)}else if(id)await rpc('rename_member',{uid:id,n:p.display_name.trim()});else await rpc('rename_me',{n:p.display_name});modal.close();await refresh()}
 if(f.id==='report'){if(!p.body.trim())throw Error('Vui lòng nhập mô tả');if(DEMO){reports.unshift({...p,author:me.id});localStorage.ameeReports=JSON.stringify(reports)}else await check(db.from('bug_reports').insert(p));modal.close();await refresh();toast('Đã lưu báo lỗi')}
 if(f.id==='login'){if(!db)throw Error('Chỉ dùng đăng nhập khi đã kết nối Supabase');await check(db.auth.signInWithPassword(p));await refresh()}
 if(f.id==='password'){await check(db.auth.updateUser(p));modal.close();await refresh()}
 if(f.id==='edit')await save({...p,id:id||null,quantity:+p.quantity})
 if(f.id==='note')await save({id,notes:[opened.notes,p.notes].filter(Boolean).join('\n')})
 if(f.id==='invite'){
 if(DEMO){team.push({id:String(team.length+1),display_name:p.display_name,role:'artist',is_active:true});localStorage.ameeTeam=JSON.stringify(team)}
 else await check(db.functions.invoke('invite',{body:p}))
 modal.close();await refresh();toast(DEMO?'Đã thêm thợ mẫu':'Đã mời thợ')}
 }catch(e){fail(e)}finally{b.disabled=false}
}
const release=new URL(document.currentScript?.src||location.href,location.href).searchParams.get('v')
let checking=false
async function checkRelease(manual=false){
 if(!release||checking||document.hidden)return
 checking=true
 try{
  const response=await fetch('./index.html',{cache:'no-store'})
  if(!response.ok)throw Error()
  const latest=(await response.text()).match(/app\.js\?v=([a-z0-9]+)/)?.[1]
  if(!latest)throw Error()
  if(latest!==release){
   if(modal.open||document.querySelector('#login'))return
   location.reload()
  }else if(manual)toast('Bạn đang dùng bản mới nhất')
 }catch{
  if(manual)toast('Chưa kiểm tra được phiên bản. Vui lòng thử lại.')
 }finally{checking=false}
}
async function init(){
 if(DEMO)return demo()
 const notice=document.createElement('div')
 notice.id='network';notice.className='toastOffline';notice.role='status';document.body.prepend(notice)
 const network=()=>{notice.textContent=navigator.onLine?'':'Đang mất mạng. Lịch chưa cập nhật, thay đổi chưa thể lưu.';if(navigator.onLine&&me)refresh().catch(fail)}
 window.addEventListener('online',network);window.addEventListener('offline',network);network()
 if('serviceWorker'in navigator){
 navigator.serviceWorker.register('./sw.js?v='+release,{updateViaCache:'none'}).catch(()=>toast('Không thể khởi động dịch vụ thông báo'))
 navigator.serviceWorker.addEventListener('message',e=>{
  if(e.data?.day)pushDay=e.data.day
  if(me&&!modal.open)action('page',pushDay?'0':'2').catch(fail)
 })
 }
 const dayParam=new URLSearchParams(location.search).get('day')
 if(/^\d{4}-\d{2}-\d{2}$/.test(dayParam)&&Number.isFinite(+date(dayParam))){
  pushDay=dayParam
  history.replaceState(null,'',location.pathname)
 }
 if(location.search.includes('inbox=1')){page=2;history.replaceState(null,'',location.pathname)}
 if(!db){login();return toast('Chưa cấu hình Supabase cho bản này')}
 const invited=/type=(invite|recovery)/.test(location.hash)||location.search.includes('welcome=1');if(invited)history.replaceState(null,'',location.pathname)
 await refresh()
 window.addEventListener('pageshow',e=>{if(e.persisted){dismissedFor='';if(me)scheduleSync();checkRelease()}})
 if(invited&&me)popup('Đặt mật khẩu',`<form id="password">${field('Ít nhất 14 ký tự','password','','password','required minlength=14')}<button class="primary">Lưu</button></form>`)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&$('#phone'))modal.close();if(!document.hidden&&me){scheduleSync();checkRelease()}})
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&me){
  dismissedFor=''
  if(!page)render()
 }
})
init().catch(e=>{if(!me)login();fail(e)})
