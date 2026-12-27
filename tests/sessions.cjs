// From the project root with Chrome and playwright-core installed, run node tests/sessions.cjs.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true})
try{
for(const width of [375,1280]){
const p=await b.newPage({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600})
p.setDefaultTimeout(3500)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.route('https://rally.test/**',r=>{
 const f=new URL(r.request().url()).pathname
 return r.fulfill({path:'public'+(f==='/'?'/index.html':f),...(f.endsWith('mjs')?{contentType:'text/javascript'}:{})})
})
await p.goto('https://rally.test/')
const seed=[{title:'Old',moments:[]},{title:'New',score:70,moments:[]}]
const save=items=>p.evaluate(x=>localStorage.setItem('rally-reports',JSON.stringify(x)),items)
const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('rally-reports')||'[]'))
await save(seed)
await p.click('#history')
const del=()=>p.locator('#sessions article').first().getByText('Delete',{exact:true}).click()
await del()
await p.click('#cancelDelete')
assert.deepEqual(await read(),seed)
await del()
await p.keyboard.press('Escape')
assert.deepEqual(await read(),seed)
await del()
await p.click('#confirmDelete')
await p.reload()
await p.click('#history')
assert.deepEqual(await read(),seed.slice(1))
await del()
await save(seed)
await p.click('#confirmDelete')
assert.deepEqual(await read(),seed)
assert.match(await p.innerText('#status'),/changed/)
await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('Storage unavailable')}})
await del()
await p.click('#confirmDelete')
assert.match(await p.innerText('#deleteError'),/couldn’t delete/)
assert.deepEqual(await read(),seed)
await p.reload()
await p.click('#history')
for(let i=0;i<2;i++){await del();await p.click('#confirmDelete')}
assert.deepEqual(await read(),[])
assert.match(await p.innerText('#sessions'),/first video review/)
assert.deepEqual(errors,[])
console.log('passed',width)
}
}finally{await b.close()}
})()
