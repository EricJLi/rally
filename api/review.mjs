import {schema,instructions,assess} from '../lib/coaching.mjs'
import https from 'node:https'
import {createHmac,timingSafeEqual} from 'node:crypto'
const key=process.env.OPENAI_API_KEY
const secret=process.env.RALLY_ACCESS
function equal(a,b){
 const x=Buffer.from(a),y=Buffer.from(b)
 return x.length===y.length&&timingSafeEqual(x,y)
}
function sign(t){return createHmac('sha256',secret).update('phone:'+t).digest('hex')}
function review({frames,focus,hand,pose}){
 const content=[{type:'input_text',text:`Badminton training footage. Focus: ${focus}. Hitting hand: ${hand}. Frames are in time order, numbered 1 to 12.`}]
 if(focus==='Shadow Training'&&pose){
 const phases=['Preparation','Loading','Acceleration','Maximum reach','Follow-through','Recovery']
 const metrics=['Reach height','Elbow extension','Elbow opening','Follow-through','Elbow preparation']
 const events=Array.isArray(pose.phases)?pose.phases.slice(0,6).map((n,i)=>Number.isInteger(n)&&n>=1&&n<=12&&phases.includes(pose.names?.[i])?pose.names[i]+' at frame '+n:null).filter(Boolean):[]
 const values=Array.isArray(pose.metrics)?pose.metrics.slice(0,metrics.length).filter(m=>Array.isArray(m)&&metrics.includes(m[0])&&Number.isFinite(m[1])).map(m=>m[0]+' '+m[1]+(m[0].startsWith('Elbow')?' degrees':' torso lengths')):[]
 content.push({type:'input_text',text:'Approximate 2D pose estimates. Samples are unevenly spaced. Check against images, prioritize visible evidence, never infer true joint angles or speed. Elbow preparation measures upper arm lift from the downward torso axis before acceleration. If visibly low, suggest raising the elbow comfortably during the turn before driving forward and up. Allow personal variation. '+[...events,...values].join(', ')})
 }
 frames.forEach((image_url,i)=>content.push({type:'input_text',text:'Frame '+(i+1)},{type:'input_image',image_url,detail:'high'}))
 const payload={model:process.env.OPENAI_MODEL||'gpt-4.1-mini',store:false,input:[{role:'user',content}],instructions:instructions(focus),text:{format:{type:'json_schema',name:'review',strict:true,schema}}}
 return new Promise((resolve,reject)=>{
 const req=https.request('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'}},res=>{
 let body=''
 res.on('data',c=>body+=c)
 res.on('end',()=>{try{
 if(res.statusCode!==200)throw Error('OpenAI returned '+res.statusCode)
 const result=JSON.parse(JSON.parse(body).output.find(x=>x.type==='message').content[0].text)
 resolve(assess(result,focus))
 }catch(e){reject(e)}})
 })
 req.setTimeout(90000,()=>req.destroy(Error('Timeout')))
 req.on('error',reject);req.end(JSON.stringify(payload))
 })
}

export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 const send=(status,data)=>res.status(status).json(data)
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send(405,{error:'Use POST with JSON.'})
 if(!secret||secret.length<32||!key)return send(503,{error:'AI reviews are not configured on this deployment.'})
 const auth=req.headers.authorization||''
 const owner=equal(auth,'Bearer '+secret)
 const pass=/^Bearer (\d{13})\.([a-f0-9]{64})$/.exec(auth)
 const valid=pass&&Number(pass[1])>Date.now()&&equal(pass[2],sign(pass[1]))
 const data=req.body||{}
 if(data.action==='pair'&&owner){
 const expires=Date.now()+7200000
 return send(200,{expires,token:expires+'.'+sign(expires)})
 }
 if(!owner&&!valid)return send(403,{error:'Open your private Rally link or scan a new code for AI access.'})
 if(data.action==='status')return send(200,{ready:true})
 if(data.action)return send(403,{error:'Only the owner can issue phone passes.'})
 if(!Array.isArray(data.frames)||data.frames.length!==12||!data.frames.every(x=>typeof x==='string'&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(x))||!['Shadow Training','Overall technique','Footwork','Overhead stroke','Net play','Serve'].includes(data.focus)||!['Left','Right','Unsure'].includes(data.hand))return send(400,{error:'Invalid input.'})

 if(new Set(data.frames).size<3)return send(200,{score:null,breakdown:[],moments:[],summary:'Too few distinct frames to assess your form.',limitation:'Choose a moving clip that shows preparation, the action and your return to balance.'})
 try{return send(200,await review(data))}
 catch{return send(502,{error:'Review unavailable. Check OpenAI access and billing or retry shortly.'})}
}
