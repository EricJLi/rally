import {shadowPlayer} from '/shadow.js'
import qrcode from '/qrcode.mjs'
const $=id=>document.getElementById(id), video=document.querySelector('video'), dialog=$('helpDialog')
const start=$('start'), end=$('end'), file=$('file')
const tracker=shadowPlayer(video)
const shadow=$('shadow')
function setMode(value){
 shadow.checked=$('pairShadow').checked=$('captureShadow').checked=value
 $('focusLabel').hidden=value
 $('analyze').textContent=value?'Analyze shadow swing':'Analyze clip'
 tracker.enable(value&&current==='editor')
}
shadow.onchange=()=>setMode(shadow.checked)
$('captureShadow').onchange=()=>setMode($('captureShadow').checked)
$('shadowStart').onclick=()=>{setMode(true);openVideo()}
for(const [id,step] of [['prev',-.05],['next',.05]])$(id).onclick=()=>{
 video.pause();video.currentTime=Math.max(+start.value,Math.min(+end.value,video.currentTime+step))
}
let busy=false, url, current='landing'
function show(page){
 if(busy)return
 if(!['pairing','capture'].includes(page)&&location.hash)window.history.replaceState(null,'',location.pathname)
 current=page
 video.pause()
 for(const id of ['landing','pairing','capture','sessions','editor','report'])$(id).hidden=id!==page
 if(page==='editor')setMode(shadow.checked)
 $('history').classList.toggle('active',page==='sessions')
 $('home').classList.toggle('active',page!=='sessions')
 $('status').textContent=''
 scrollTo(0,0)
}
function add(parent,tag,text,action){
 const el=document.createElement(tag)
 el.textContent=text
 if(action)el.onclick=action
 parent.append(el)
 return el
}
$('home').onclick=$('brand').onclick=()=>show('landing')
$('help').onclick=async()=>{
 dialog.showModal()
 try{await api({action:'status'});$('setup').textContent='AI access enabled. API usage may incur charges.'}catch(e){$('setup').textContent=e.message}
}
$('close').onclick=()=>dialog.close()
const phoneMode=matchMedia('(pointer: coarse)').matches||/Android|iPhone|iPad/.test(navigator.userAgent)
const wantsShadow=location.hash.startsWith('#shadow')
if(wantsShadow){
 setMode(true)
 window.history.replaceState(null,'',location.hash.replace('#shadow','#capture'))
}
const initial=location.hash.match(/^#(access|capture)=(.+)$/)
if(initial){
 sessionStorage.setItem('rallyAccess',initial[2])
 window.history.replaceState(null,'',initial[1]==='access'?'/#upload':'/#capture')
}
async function api(body){
 const res=await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(sessionStorage.getItem('rallyAccess')||'')},body:JSON.stringify(body)})
 if(res.status===413)throw Error('Clip frames too large. Try a lower resolution.')
 const data=await res.json()
 if(!res.ok)throw Error(data.error||'Review failed.')
 return data
}
let timer,requestId=0
$('pairShadow').onchange=()=>{setMode($('pairShadow').checked);pairing()}
async function pairing(){
 const id=++requestId
 show('pairing')
 clearTimeout(timer)
 $('qr').hidden=$('retry').hidden=true
 $('pairInfo').textContent='Preparing code…'
 const prefix=shadow.checked?'#shadow':'#capture'
 let link=location.origin+'/'+prefix
 try{
 const data=await api({action:'pair'})
 if(id!==requestId)return
 link+='='+data.token
 $('pairInfo').textContent='Private AI access until '+new Date(data.expires).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'. Keep the code private. Your computer can go offline.'
 timer=setTimeout(()=>{$('qr').hidden=true;$('retry').hidden=false;$('pairInfo').textContent='Phone pass expired.'},Math.max(0,data.expires-Date.now()))
 }catch(e){if(id!==requestId)return;$('pairInfo').textContent='Video and skeleton tracking available. '+e.message}
 const code=qrcode(0,'M')
 code.addData(link)
 code.make()
 $('qr').src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(code.createSvgTag(6,24))
 $('qr').hidden=false
}
$('retry').onclick=pairing
function openVideo(){
 if(busy)return
 const page=phoneMode?'capture':'upload'
 if(location.hash==='#'+page)route()
 else location.hash=page
}
function route(){
 if(busy)return
 if(location.hash==='#upload'&&!phoneMode)pairing()
 else if(['#capture','#upload'].includes(location.hash))show('capture')
 else show('landing')
}
window.onhashchange=route
for(const button of document.querySelectorAll('.back'))button.onclick=()=>show('landing')
$('upload').onclick=()=>{setMode(false);openVideo()}
$('replace').onclick=openVideo
$('record').onclick=()=>$('camera').click()
$('desktopFile').onclick=$('library').onclick=()=>file.click()
file.onchange=$('camera').onchange=event=>{
 const picker=event.target
 const clip=picker.files[0]
 if(!clip)return
 if(url)URL.revokeObjectURL(url)
 url=URL.createObjectURL(clip)
 video.src=url
 video.load()
 picker.value=''
}
function fail(){
 show(phoneMode?'capture':'landing')
 $('status').textContent='Unable to read that video. Try an H.264 MP4.'
 $('status').scrollIntoView()
}
video.onerror=fail
video.onloadedmetadata=()=>{
 if(!Number.isFinite(video.duration)||video.duration<.2)return fail()
 start.max=end.max=Math.floor(video.duration*100)/100
 start.value=0
 end.value=Math.min(3,Number(end.max))
 show('editor')
 update(start)
 speed(1)
}
function update(source){
 let a=+start.value,b=+end.value
 if(source===start){a=Math.min(a,+end.max-.2);b=Math.max(a+.2,Math.min(b,a+6))}
 else{b=Math.max(.2,b);a=Math.min(b-.2,Math.max(a,b-6))}
 start.value=a;end.value=b
 $('from').textContent=a.toFixed(2)+' s'
 $('to').textContent=b.toFixed(2)+' s'
 video.pause();video.currentTime=source===start?a:b
}
for(const el of [start,end])el.oninput=()=>update(el)
function speed(rate){
 video.playbackRate=rate
 for(const btn of $('speed').children)btn.classList.toggle('chosen',parseFloat(btn.textContent)===rate)
}
for(const btn of $('speed').children)btn.onclick=()=>speed(parseFloat(btn.textContent))
video.onplay=()=>{if(busy)video.pause();else if(video.currentTime>=+end.value-.02||video.currentTime<+start.value)video.currentTime=+start.value}
video.ontimeupdate=()=>{if(!video.paused&&video.currentTime>=+end.value)video.pause()}
function seek(t){
 return new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>{video.onseeked=null;reject(Error('Could not read a frame. Try another MP4.'))},8000)
 video.onseeked=()=>{clearTimeout(timer);video.onseeked=null;resolve()}
 video.currentTime=t
 })
}
function saved(){try{return JSON.parse(localStorage.getItem('rally-reports')||'[]')}catch{return []}}
function lock(value){
 busy=value
 for(const el of document.querySelectorAll('button:not(#help,#close),select,input'))el.disabled=value
 video.controls=!value
}
$('analyze').onclick=async()=>{
 lock(true)
 video.pause()
 const a=+start.value,b=+end.value,focus=shadow.checked?'Shadow Training':$('focus').value,hand=$('hand').value
 const frames=[],times=[],marks=[]
 try{
 if(shadow.checked&&$('overlay').checked)await tracker.ready()
 $('status').textContent='Preparing 12 frames…'
 $('status').scrollIntoView({block:'nearest'})
 const canvas=document.createElement('canvas'),scale=Math.min(1,960/Math.max(video.videoWidth,video.videoHeight))
 canvas.width=video.videoWidth*scale;canvas.height=video.videoHeight*scale
 for(let i=0;i<12;i++){
 const t=a+(b-a)*(i+.5)/12
 await seek(t)
 canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height)
 let jpeg=canvas.toDataURL('image/jpeg',.8)
 for(const quality of [.65,.5,.35])if(jpeg.length>335000)jpeg=canvas.toDataURL('image/jpeg',quality)
 if(jpeg.length>335000)throw Error('Frame too large. Try a lower resolution.')
 frames.push(jpeg);marks.push(tracker.annotate(canvas));times.push(t.toFixed(2))
 }
 $('status').textContent='Reviewing your movement with OpenAI…'
 const data=await api({frames,focus,hand})
 for(const m of data.moments){const mark=marks[m.frame-1];m.image=mark?.image||frames[m.frame-1];m.angle=mark?.angle;m.time=times[m.frame-1]}
 data.title=focus+' · '+new Date().toLocaleString()
 lock(false)
 report(data,true)
 try{localStorage.setItem('rally-reports',JSON.stringify([data,...saved()]))}catch{$('status').textContent='Report shown but storage is full or unavailable. This review was not saved.'}
 }catch(e){$('status').textContent=e.message}finally{lock(false)}
}
function scorecard(box,data){
 const section=add(box,'article','')
 section.className='scorecard'
 const top=add(section,'div','')
 add(top,'small','FORM SCORE')
 add(top,'strong',data.score==null?'Unscored':data.score+' / 100')
 const rows=add(section,'div','')
 for(const row of data.breakdown){
 const line=add(rows,'div','')
 add(line,'span',row.phase)
 add(line,'b',row.rating==null?'Not visible':row.rating+' / 5')
 if(row.reason)add(rows,'small',row.reason)
 }
 const n=data.breakdown.filter(r=>r.rating!=null).length
 add(section,'small',data.score==null?'A score needs three distinct moments, including execution. Film one full movement from setup to recovery.':'AI estimate for this clip · '+n+' of 4 phases rated. Each visible phase counts equally. Hidden phases carry no penalty.')
 const details=add(section,'details','')
 add(details,'summary','How scoring works')
 add(details,'p','Rally divides points earned by available points and rounds the percentage to the nearest whole number. A 0 means the action breaks down, 1 major difficulty, 2 partial execution, 3 functional movement, 4 controlled movement and 5 a clear demonstration of the skill. Compare clips with the same focus, angle and visible phases. This is an informal coaching estimate.')
}
function report(data,live=false){
 show('report')
 const box=$('report')
 box.replaceChildren()
 add(box,'h2',data.title)
 if(data.breakdown)scorecard(box,data)
 add(box,'p',data.summary)
 const priority=data.moments.find(m=>data.priority&&m.phase===data.priority)
 if(priority){
 const tip=add(box,'article','')
 tip.className='priority'
 add(tip,'small','NEXT REP · '+priority.phase.toUpperCase())
 add(tip,'h3',priority.cue)
 add(tip,'p',priority.observation+' '+data.why)
 }
 if(data.limitation)add(box,'p',data.limitation)
 if(data.moments.length)add(box,'h2','Movement breakdown')
 const grid=add(box,'div','');grid.className='grid reviewGrid'
 for(const m of data.moments){
 const card=add(grid,'article','')
 if(m.image){const img=add(card,'img','');img.src=m.image;img.alt='Frame at '+m.time+' seconds'}
 add(card,'h3',(m.phase||m.time+' s')+(m.rating!=null?' · '+m.rating+'/5':''))
 if(m.time&&m.phase){
 if(live)add(card,'button','View at '+m.time+' s',()=>{show('editor');video.currentTime=+m.time;video.scrollIntoView({block:'center'})})
 else add(card,'small',m.time+' s')
 }
 if(m.angle!=null)add(card,'small','Hitting elbow ≈ '+m.angle+'° · 2D estimate')
 add(card,'p',m.observation)
 add(card,'p',m.cue).className='cue'
 }
 if(!data.breakdown||priority){
 add(box,'h2',data.moments.length?'Practice drill':'Try filming again')
 add(box,'p',data.drill)
 if(data.check){add(box,'h3','What to check next');add(box,'p',data.check)}
 }
 add(box,'button',live?'Return to clip':'Analyze a video',()=>live?show('editor'):openVideo()).className='primary'
 add(box,'button','View sessions',sessions)
}
$('example').onclick=()=>{
 const moments=[
 {phase:'Preparation',rating:4,observation:'You turn your hitting shoulder back before your hand rises.',cue:'Keep that early turn.'},
 {phase:'Turn and swing',rating:3,observation:'Your upper arm starts forward while your chest still faces sideways.',cue:'Start opening your chest as your elbow rises.'},
 {phase:'Overhead reach',rating:2,observation:'At the highest visible point, your hand is behind your head and you lean back.',cue:'Reach up just in front of your hitting shoulder.'},
 {phase:'Finish and recovery',rating:4,observation:'You finish upright and return both hands to ready position.',cue:'Keep that balanced finish.'}]
 report({title:'Sample review · Shadow Training',score:65,breakdown:moments,moments,summary:'Illustrative example. Keep the early shoulder turn and balanced finish.',priority:'Overhead reach',why:'Reaching behind you can make it harder to move forward after the swing.',drill:'Do five slow swings without a racket, pausing at the top. Then do five continuous swings with the same reach.',check:'Film from your hitting side. Look for your hand just ahead of your shoulder without leaning back in four of five swings.'})
}
const deleteDialog=$('deleteSession')
$('cancelDelete').onclick=()=>deleteDialog.close()
deleteDialog.onclose=()=>{$('confirmDelete').onclick=null}
function confirmRemoval(items,index){
 $('deleteDetail').textContent='This will permanently remove “'+items[index].title+'” and its saved frames from this browser.'
 $('deleteError').textContent=''
 $('confirmDelete').onclick=()=>{
 try{
 const latest=JSON.parse(localStorage.getItem('rally-reports')||'[]')
 if(JSON.stringify(latest)!==JSON.stringify(items)){
 deleteDialog.close()
 sessions()
 $('status').textContent='Sessions changed. Review the updated list and select the session again.'
 return
 }
 latest.splice(index,1)
 localStorage.setItem('rally-reports',JSON.stringify(latest))
 }catch{
 $('deleteError').textContent='Rally couldn’t delete this session. Check browser storage permissions and try again.'
 return
 }
 deleteDialog.close()
 sessions()
 const rows=$('sessions').querySelectorAll('article button:first-child')
 ;(rows[index]||rows[index-1]||$('sessions').querySelector('.primary')).focus({preventScroll:true})
 }
 deleteDialog.showModal()
}
function sessions(){
 show('sessions')
 const box=$('sessions'),items=saved()
 box.replaceChildren()
 add(box,'h2','Sessions')
 add(box,'p',items.length?'Saved in this browser.':'Your first video review will appear here.')
 items.forEach((item,i)=>{
 const row=add(box,'article','')
 add(row,'button',item.title+(item.score!=null?' · '+item.score+'/100':''),()=>report(item))
 add(row,'button','Delete',()=>confirmRemoval(items,i))
 })
 add(box,'button','Analyze a video',openVideo).className='primary'
}
$('history').onclick=sessions

route()
