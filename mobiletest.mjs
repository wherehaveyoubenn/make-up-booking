import {webkit} from 'playwright'
import assert from 'node:assert/strict'
const browser=await webkit.launch()
try{
const p=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:2,locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'})
p.setDefaultTimeout(3500)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.clock.setFixedTime(new Date('2026-12-30T12:19:00+07:00'))
await p.goto(new URL('Amee Bookings.html',import.meta.url).href)
const tap=a=>p.locator('[data-a="'+a+'"]').first().tap()
for(const [width,height] of [[320,568],[375,667],[390,844],[393,852],[430,932],[844,390]]){
 await p.setViewportSize({width,height})
 const check=async screen=>{
  const overflow=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('article,section,nav,dialog[open],form,.cell,.log,.card,.tools,.scopes,.pair')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>[e.tagName,e.className,e.scrollWidth,e.clientWidth]))
  assert.deepEqual(overflow,[],screen+' '+width+' '+JSON.stringify(overflow))
 }
 await tap('page:0');await tap('filter:');await check('month')
 await tap('page:3');await tap('theme');await tap('mode:dark');await tap('page:0')
 await check('dark month')
 assert.equal(await p.locator('.grid').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(51, 40, 49)')
 await tap('page:3');await tap('theme');await tap('mode:light');await tap('page:0')
 await tap('date:2026-12-29');await check('past')
 await tap('today');await tap('new');await check('edit')
 await tap('close');await tap('page:1');await check('history')
 await p.selectOption('#historyDate','custom');await check('custom dates')
 await tap('page:2');await check('inbox')
 const circle=await p.locator('nav .active svg').evaluate(el=>[getComputedStyle(el).borderRadius,el.clientWidth,el.clientHeight])
 assert.equal(circle[0],'50%')
 assert.equal(circle[1],circle[2])
 await tap('bell');await check('notification settings')
 if(width===390)await p.screenshot({path:'local/reminder-grid.png'})
 await tap('toggleReminder');await tap('bell');await check('notification setting toggled')
 await tap('close')
 await tap('page:3');await check('settings')
 await tap('palette');await check('palette');await tap('close')
 console.log(width,height,'OK')
}
assert.deepEqual(errors,[])
}finally{await browser.close()}
