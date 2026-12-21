import {initialize,foot,flight,rate,clamp,smooth} from './model.js'
import {slots,codes,order} from './training.js'
export const labels=[...slots,...slots.map(s=>'Opp. '+s)]
export const tags=[...codes,...codes.map(s=>'·'+s)]
export const round=x=>Math.round(x*1000)/1000
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export function positions(m,f){
 return (m.roleOrder||order(m.i)).map(j=>{let p=foot(m,f,j);return [round(p.x),round(p.z)]})
}
export function at(m,f){
 const q=flight(m,f)
 return {t:round(f/rate),xy:positions(m,f),ball:[q.x,q.y,q.z].map(round)}
}
export const emptyStep=(xy,t,p=-1,k='P',cue='')=>({xy:structuredClone(xy),t,p,k,cue,jobs:{},ink:[]})
const base=[[1.45,3],[1,0],[1.45,-3],[6,3],[6,0],[6,-3]]
const six=(home=base)=>[...home,...base.map(([x,z])=>[-x,-z])]
export function rallyPlay(m,n,frame){
 const ids=m.roleOrder||order(n)
 const times=new Set(m.ev.map(e=>e.f))
 if(frame>0&&frame<m.d*rate&&m.ev.every(e=>Math.abs(e.f-frame)>5))times.add(frame)
 const steps=[...times].sort((a,b)=>a-b).map(f=>{
  const e=m.ev.find(e=>e.f===f),sample=at(m,f)
  return {...emptyStep(sample.xy,sample.t,e?ids.indexOf(e.p):-1,e?.k||'P'),ball:sample.ball,anchor:e?e.f:undefined}
 })
 return {title:'Clip '+n+' · Coaching version',source:n,steps}
}
export function example(m){
 const steps=[9,25,46].map(f=>emptyStep(positions(m,f),round(f/rate)))
 Object.assign(steps[0],{p:10,k:'S',ball:m.ev[0].q,cue:'Read the serve. Start balanced and agree on the seam before contact.'})
 Object.assign(steps[1],{cue:'If it carries deep, clear the lane early. The deeper passer calls it and the other covers behind.'})
 steps[1].jobs={0:'Call “deep” and open toward the pass target.',3:'Read the line of flight and call early.',5:'Keep a second layer behind the passer.'}
 const s=steps[2]
 s.xy[0]=[2.7,2.7];s.xy[3]=[6.02,2.19];s.xy[5]=[7.35,.55]
 Object.assign(s,{p:3,k:'P',ball:[5.483,.803,2.103],cue:'One possible pass. Left back takes the seam. Left front stays open to support.'})
 const last=emptyStep(s.xy,2.93,1,'H','Move into cover as the pass rises. Reset and prepare for the next touch.')
 last.xy[1]=[1.45,-.65];last.xy[0]=[1.94,3.28];last.xy[3]=[5,2.34]
 steps.push(last)
 return {title:'Clear the passing lane',source:11,steps}
}
export function template(type){
 const a=six(),start=emptyStep(a,0),play={title:type,steps:[start]}
 if(type==='Blank court')return play
 if(type==='Attack coverage'){
  start.p=1;start.k='H';start.cue='As the setter releases, read the direction of the set.'
  play.steps.push(emptyStep(six([[.65,3.35],[1.7,2.3],[2,-.3],[3.2,3.48],[5.7,1.2],[5.9,-2.4]]),1.05,0,'T','Two teammates cover short. Stay low and watch the block.'),
   emptyStep(six(),2.15,10,'D','Release into defense as the ball clears the block.'))
 }else if(type==='Free ball'){
  start.p=9;start.k='P';start.cue='Call free ball and release the setter to target.'
  play.steps.push(emptyStep(six([[2,3.3],[1,-1],[2,-3],[6.5,3],[5.1,.5],[6.8,-2.7]]),1.65,4,'P','Middle back takes this one. The wings stagger in support.'),
  emptyStep(six([[3,4],[1,-1],[3,-3.6],[5,2.8],[5.5,0],[5.8,-2.4]]),3.05,1,'H','Show the setter both pins. Prepare to cover.'))
 }else{
  start.xy[10]=[-9.45,0];start.p=10;start.k='S';start.cue='Read depth and call the seam early.'
  start.xy[3]=[6.7,3];start.xy[4]=[6.7,0];start.xy[5]=[6.7,-3]
  play.steps.push(emptyStep(six([[2.3,3.45],[1,-1],[1.6,-3],[6.15,1.9],[7,.2],[6.5,-2.7]]),1.48,3,'P','Left back calls the seam. Middle back staggers in support.'),
  emptyStep(six([[3.2,4],[1,-1],[2.7,-3.5],[5.6,2.2],[6.25,0],[6.3,-2.7]]),2.93,1,'H','Get off the net and show an approach.'))
 }
 return play
}
export function ballAt(s){
 if(s.ball)return s.ball
 if(s.p<0)return null
 const [x,z]=s.xy[s.p],forward=s.p<6?-1:1,over=['T','B','S','H'].includes(s.k)
 return [x+(over?.26:.53)*forward,({D:.56,H:1.93,T:2.24,B:2.11,S:2.02})[s.k]||.86,z]
}
export function stepAt(play,t){return Math.max(0,play.steps.findLastIndex(s=>s.t<=t+.00001))}
export function interpolate(play,t,src){
 const i=stepAt(play,t),a=play.steps[i],b=play.steps[i+1]
 if(!b||t<=a.t)return a.xy
 const u=smooth((t-a.t)/(b.t-a.t))
 // Keep the underlying estimated motion between two edited frames.
 const delta=src?[t,a.t,b.t].map(tm=>positions(src,tm*rate)):null
 return a.xy.map((v,j)=>v.map((x,k)=>x+(b.xy[j][k]-x)*u+(delta?delta[0][j][k]-delta[1][j][k]*(1-u)-delta[2][j][k]*u:0)))
}
export function compile(play,src){
 const steps=play.steps,d=steps.at(-1).t+.08
 const tracks=Array.from({length:Math.ceil(d*rate/5)+2},(_,i)=>interpolate(play,i*5/rate,src).map(([x,z])=>[x,z,1]))
 const ev=steps.filter(s=>s.p>=0||s.ball&&s.anchor!==undefined).map(s=>({f:s.t*rate,p:s.p,q:ballAt(s),k:s.k,aim:src?.ev.find(e=>e.f===s.anchor)?.aim||[s.p<6?-1:1,0]}))
 if(!ev.length)ev.push({f:-100,p:-1,k:'f',q:[0,1,0],aim:[1,0]})
 const ids=src?.i?order(src.i):labels.map((_,i)=>i)
 const ordered=tracks.map(row=>{const out=[];ids.forEach((id,j)=>out[id]=row[j]);return out})
 for(const e of ev)if(e.p>=0)e.p=ids[e.p]
 const m={ev,d,tracks:ordered,roleOrder:ids,kitIndex:src?.i||0}
 initialize(m,0)
 return m
}
export function checkStep(play,i){
 const s=play.steps[i],b=play.steps[i-1],notices=[]
 for(let j=0;j<6;j++){
  for(let k=j+1;k<6;k++)if(dist(s.xy[j],s.xy[k])<.92)notices.push(tags[j]+' and '+tags[k]+' are within 0.92 m. Check spacing.')
  if(b&&dist(s.xy[j],b.xy[j])/(s.t-b.t)>5)notices.push(tags[j]+' has a fast move. Check timing.')
 }
 return notices.slice(0,3).join(' ')
}
export function diagram(xy,opt={}){
 const {sel=-1,prev,ghost,ink=[],ball,edit=false,heat=[],names=tags}=opt
 const line=(a,b,c,w,d='')=>`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${w}" stroke-dasharray="${d}" stroke-linecap="round"/>`
 const arrow=(a,b,c)=>{let r=Math.atan2(b[1]-a[1],b[0]-a[0])
 return line(a,b,c,.09)+[.5,-.5].map(v=>line(b,[b[0]-.45*Math.cos(r+v),b[1]-.45*Math.sin(r+v)],c,.09)).join('')}
 let art=`<rect x="-11" y="-6.3" width="22" height="12.6" fill="#142644"/>
 <rect x="-9" y="-4.5" width="18" height="9" fill="#24476b"/><path d="M0 -4.5H9V4.5H0Z" fill="#3c3976"/>
 <path d="M-3 -4.5H3V4.5H-3Z" fill="white" opacity=".06"/>
 <g fill="none" stroke="#cadcf5" stroke-width=".06"><rect x="-9" y="-4.5" width="18" height="9"/><path d="M-3 -4.5V4.5M3 -4.5V4.5"/></g>
 <path d="M0 -5V5" stroke="#ffffff" stroke-width=".115"/>
 <g fill="#bacbe6" font-family="Arial" font-weight="bold" font-size=".44" letter-spacing=".07" text-anchor="middle"><text x="-4.5" y="-5.2">OPPONENT</text><text x="4.5" y="-5.2">OUR TEAM</text></g>`
 if(heat.length){
  const cells=Array(72).fill(0)
  heat.forEach(([x,z])=>{if(Math.abs(x)<9&&Math.abs(z)<4.5)cells[Math.floor((x+9)/1.5)+12*Math.floor((z+4.5)/1.5)]++})
  cells.forEach((n,i)=>{if(n)art+=`<rect x="${-9+(i%12)*1.5}" y="${-4.5+Math.floor(i/12)*1.5}" width="1.5" height="1.5" fill="#ffad50" opacity="${.16+.76*n/Math.max(...cells)}"/>`})
 }
 if(ghost)ghost.forEach(([x,y],i)=>{if(dist([x,y],xy[i])>.2)art+=`<circle cx="${x}" cy="${y}" r=".53" fill="#fff3" stroke="#fff" stroke-dasharray=".16 .12" stroke-width=".07"/>`})
 if(prev)xy.forEach((p,i)=>{if(dist(p,prev[i])>.4)art+=line(prev[i],p,i<6?'#79f1db':'#aac5dc',.072,'.15 .13')})
 ink.forEach(([a,b])=>art+=arrow(a,b,'#ffe075'))
 const ids=xy.map((_,j)=>j).sort((a,b)=>(a===sel)-(b===sel))
 for(const i of ids){
  const [x,y]=xy[i]
  art+=`<g transform="translate(${x} ${y})" data-player="${i}">${i===sel?'<circle r=".76" fill="none" stroke="#ffdf6e" stroke-width=".09"/>':''}<circle r=".56" fill="${i<6?'#82ebdf':'#16243a'}" stroke="${i<6?'#172440':'#b5c5dc'}" stroke-width=".065"/><text text-anchor="middle" y=".16" font-weight="bold" font-family="Arial" font-size=".46" fill="${i<6?'#102138':'white'}">${names[i]}</text>${edit?'<circle r=".72" fill="transparent"/>':''}</g>`
 }
 if(ball)art+=`<circle cx="${ball[0]}" cy="${ball[2]}" r=".215" fill="#ffe04d" stroke="#0d1a34" stroke-width=".06" pointer-events="none"/>`
 return art
}
// Links carry only bounded court geometry and public rally references.
export function pack(play){
 const data=[play.source||0,play.steps.map(s=>[s.t,s.p,s.k,s.xy,s.ball||null,s.ink,s.anchor??null])]
 return btoa(JSON.stringify(data)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function unpack(str){
 if(!str||str.length>48000)throw Error('Invalid play length')
 const [source,rows]=JSON.parse(atob(str.replaceAll('-','+').replaceAll('_','/')))
 const ok=(n,m)=>Number.isFinite(n)&&Math.abs(n)<=m
 const point=p=>Array.isArray(p)&&p.length===2&&ok(p[0],14)&&ok(p[1],10)
 if(!Number.isInteger(source)||source<0||source>40||!Array.isArray(rows)||!rows.length||rows.length>50)throw Error('Invalid play')
 let last=-1
 const steps=rows.map(([t,p,k,xy,ball,ink,anchor])=>{
  if(!ok(t,120)||t<0||t<=last||!Number.isInteger(p)||p< -1||p>11||typeof k!=='string'||!/^[A-Za-z]$/.test(k)||!Array.isArray(xy)||xy.length!==12||!xy.every(point)||!Array.isArray(ink)||ink.length>20||!ink.every(a=>Array.isArray(a)&&a.length===2&&a.every(point))||!(anchor===null||ok(anchor,4000))||!(ball===null||Array.isArray(ball)&&ball.length===3&&ball.every(n=>ok(n,20))))throw Error('Invalid positions')
  last=t
  return {...emptyStep(xy,t,p,k),ink,ball,anchor:anchor??undefined}
 })
 return {source,title:'Shared play',steps}
}
