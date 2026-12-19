import {V,flight,foot,clamp,rate} from './model.js'
import {order,slot,codes,label,side} from './training.js'
const hit=(m,f,j)=>m.tracks[clamp(Math.round(f/5),0,m.tracks.length-1)][j][2]
const xy=p=>[186+16*p.x,92+16*p.z]
const palette=['#68e8db','#e2ff77']
const disk=(x,y,r,c,t)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" '+t+'/>'
const txt=(x,y,t,c='#f3fbff',size=10)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+c+'" font-size="'+size+'" font-weight="700">'+t+'</text>'
function line(pts,color,width,dash='',opacity=1){
 return '<polyline fill="none" stroke="'+color+'" points="'+pts.map(p=>p.slice(0,2).map(n=>n.toFixed(1)).join(',')).join(' ')+'" stroke-width="'+width+'" stroke-opacity="'+opacity+'" stroke-dasharray="'+dash+'" stroke-linejoin="round" stroke-linecap="round"/>'
}
function zoneShapes(l,proj){
 if(!l?.zones)return ''
 return l.zones.map(([x,z],i)=>{
  const ring=Array.from({length:33},(_,j)=>proj(V(x+.63*Math.cos(j*Math.PI/16),.05,z+.63*Math.sin(j*Math.PI/16))))
  if(ring.some(p=>p[2]===false))return ''
  const center=proj(V(x,.05,z))
  return line(ring,'#07121d',4,'5 5',.77)+line(ring,palette[i],2.5,'5 5')+disk(center[0],center[1],4,palette[i],'stroke="#152333" stroke-width="1"')
 }).join('')
}
function movement(m,a,b,project,compare=false){
 let out=''
 for(let j=0;j<6;j++){
  const n=clamp(Math.ceil((b-a)/3),2,60),pts=[]
  let gap=false
  for(let k=0;k<=n;k++){
   let t=a+(b-a)*k/n
   pts.push(project(foot(m,t,j).setY(.035)))
   if(!hit(m,t,j))gap=true
  }
  if(pts.some(p=>p[2]===false))continue
  out+=line(pts,'#08141d',4.5,'',.7)+line(pts,gap?'#ffbe6a':'#70f1ea',2.5,gap?'3 4':'')
  if(compare)out+=disk(...pts[0].slice(0,2),5,'#0e2230','stroke="#6ae7db" stroke-width="1.5"')
 }
 return out
}
export function overlay(el,cv,m,f,ui,paths,lesson){
 if(!paths&&!lesson?.zones){if(el.firstChild)el.replaceChildren();return}
 el.setAttribute('viewBox','0 0 '+cv.clientWidth+' '+cv.clientHeight)
 el.innerHTML=(paths?movement(m,Math.max(0,f-rate*.85),f,ui.project):'')+zoneShapes(lesson,ui.project)
}
const court='<rect x="42" y="20" width="288" height="144" fill="#263c55" stroke="#869aae"/><rect x="186" y="20" width="144" height="144" fill="#21433f" stroke="#86a5a4"/><path d="M138 20v144m96 0V20" stroke="#9eb3c2" opacity=".64"/><path d="M186 15v154" stroke="#d2e3f2" stroke-width="2"/>'+txt(112,13,'BLACK','#abc2df',10)+txt(260,13,'OUR TEAM','#80e0cf',10)
export function board(el,m,f,paths,lesson,a=null){
 const compare=a!==null
 let s='<svg viewBox="0 0 372 182" role="group" aria-label="Estimated overhead view, net at center">'+court
 if(paths)s+=movement(m,compare?a:Math.max(0,f-rate*.85),f,xy,compare)
 s+=zoneShapes(lesson,xy)
 for(let j=0;j<12;j++){
  const [x,y]=xy(foot(m,f,j)),c=codes[slot(m.i,j)],title=side(j)+' · '+label(m.i,j)
  s+='<g data-dot="'+j+'" '+(compare?'':'role="button"')+' aria-label="'+title+'"><title>'+title+'</title>'+disk(x,y,11,j<6?'#ebf7fa':'#172332','stroke="'+(hit(m,f,j)?j>=6?'#a0bbd9':'#14242d':'#ffc47c')+'" stroke-width="1.8" '+(!hit(m,f,j)?'stroke-dasharray="4 2"':''))+txt(x,y+3.6,c,j<6?'#152737':'white',10.5)+'</g>'
 }
 if(f>=m.ev[0].f&&f<=m.ev.at(-1).f){
  const [x,y]=xy(flight(m,f))
  if(x>4&&x<368&&y>4&&y<178)s+='<g pointer-events="none">'+disk(x,y,5.2,'#fed65d','stroke="#06161e" stroke-width="1.8"')+'</g>'
 }
 el.innerHTML=s+'</svg>'
}
function strength(m,a,b,j){
 let total=0,hits=0,longest=0,run=0
 for(let t=a;t<=b;t+=5){
  total++
  if(hit(m,t,j)){hits++;run=0}else longest=Math.max(longest,++run)
 }
 return !!hit(m,a,j)&&!!hit(m,b,j)&&hits/total>=.7&&longest<3
}
function distText(x,metric){
 const unit=metric?' m':' ft',distance=metric?Math.round(x*2)/2:Math.round(x*3.281)
 return (distance===0?(metric?'&lt;0.5':'&lt;1'):'≈'+distance)+unit
}
export function liveDetail(el,m,f,j,metric){
 const pos=foot(m,f,j),g=j<6?0:6
 const dist=k=>pos.distanceTo(foot(m,f,k))
 const nearest=order(m.i).slice(g,g+6).filter(k=>k!==j).sort((u,v)=>dist(u)-dist(v))[0]
 const near=hit(m,f,j)&&hit(m,f,nearest)
 const zone=Math.abs(pos.x)>9?'Beyond end line':Math.abs(pos.z)>4.5?'Outside sideline':Math.abs(pos.x)<3?'Front zone':Math.abs(pos.x)<6?'Midcourt':'Deep court'
 el.innerHTML='<div><small>Now · estimate</small><strong>'+zone+'</strong></div><div><small>Nearest teammate</small><strong>'+(near?label(m.i,nearest)+' · '+distText(dist(nearest),metric):'Tracking gap')+'</strong></div>'
}
const seconds=f=>(f/rate).toFixed(2)+' s'
export function compare(el,m,[a,b],metric,base=null){
 const n=order(m.i).slice(0,6)
 const d=x=>distText(x,metric)
 const loc=(j,f)=>foot(m,f,j),distance=(j,k,f)=>loc(j,f).distanceTo(loc(k,f))
 const pairs=n.flatMap((j,h)=>n.slice(h+1).map(k=>({j,k,to:distance(j,k,b),from:distance(j,k,a)}))).sort((p,q)=>p.to-q.to)
 const {j,k,to,from}=pairs[0]
 const clear=j=>strength(m,a,b,j),t=flight(m,b).setY(0)
 const target=t.x>=0&&t.x<=9.05&&Math.abs(t.z)<=4.55&&b>=m.ev[0].f&&b<=m.ev.at(-1).f+1
 const end=m.ev.find(e=>Math.abs(e.f-b)<1.1)
 const ref=end?.k==='f'?'bounce':'ball at the end projected onto the floor'
 const shift=(j,f)=>loc(j,f).distanceTo(t)
 const closest=n.slice().sort((u,v)=>shift(u,a)-shift(v,a))
 el.innerHTML='<p>Clip '+m.i+' · Our team · '+seconds(a)+' to '+seconds(b)+'</p><div id="comparisonMap"></div><div class="micro">Small rings show starting positions. Labels show ending positions. Amber dashes mark gaps. The gold dot shows the modeled ball at the end when in range.</div>'+
 (base===null?'':'<h3>Recovery to your base</h3><p class="micro">Distance from each player’s spot at '+seconds(base)+'. A smaller gap at the end shows a move back toward that spot. A new ball angle may call for a different position.</p><table><thead><tr><th>Opening spot</th><th>Start</th><th>End</th></tr></thead><tbody>'+n.map(p=>'<tr><td>'+label(m.i,p)+'</td>'+[a,b].map(t=>'<td>'+(hit(m,base,p)&&hit(m,t,p)?d(loc(p,t).distanceTo(loc(p,base))):'Gap')+'</td>').join('')+'</tr>').join('')+'</tbody></table><button data-compare="base" class="accent">View base · '+seconds(base)+'</button>')+
 '<h3>Spacing at the end</h3><p>'+label(m.i,j)+' and '+label(m.i,k)+' are the closest modeled pair. '+(clear(j)&&clear(k)?'Their gap changes from '+d(from)+' to '+d(to)+'.':'Tracking gaps make their separation uncertain.')+' '+(to<1.6?'Check whether they have separate jobs. Close spacing can also be intentional at the net.':'If the pair moves together, a teammate should cover the open lane.')+'</p>'+
 '<h3>'+(target?'Movement toward the '+ref:'Movement from start to end')+'</h3>'+
 (target?'<p class="micro">The nearest two starters are highlighted. Both distances use the same spot at the end. A smaller distance means a player finished closer.</p>':'<p class="micro">The ball is outside our half or outside live play at the end. Check the space each defender leaves as the team resets.</p>')+
 '<table><thead><tr><th>Opening spot</th><th>Shift</th>'+(target?'<th>Distance · start → end</th>':'<th>Depth · start → end</th>')+'</tr></thead><tbody>'+
 (target?closest:n).map((p,h)=>'<tr class="'+(target&&h<2?'lit':'')+'"><td>'+label(m.i,p)+'</td>'+(clear(p)?'<td>'+d(loc(p,a).distanceTo(loc(p,b)))+'</td><td>'+d(target?shift(p,a):loc(p,a).x)+' → '+d(target?shift(p,b):loc(p,b).x)+'</td>':'<td colspan="2">Tracking gap</td>')+'</tr>').join('')+
 '</tbody></table><p class="micro">All values are rounded model estimates. Shift is straight-line displacement. It can miss a step out and back. Depth is distance from the net. Small changes can be tracking noise.</p><div class="spread endBtns"><button data-compare="a">Start</button><button data-compare="b">End</button><button class="primary" data-compare="play">Play segment</button></div>'
 board(el.querySelector('#comparisonMap'),m,b,true,null,a)
}
