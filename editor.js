import {rate,flight,clamp} from './model.js'
import {build} from './arena.js?v=camera2'
import {bindCourt,chooseCamera} from './gestures.js?v=camera2'
import {labels,tags,at,round,compile,interpolate,stepAt,emptyStep,diagram,ballAt,checkStep,pack,unpack} from './plays.js'
const $=id=>document.getElementById(id),on=(id,fn)=>$(id).onclick=fn, str=x=>x.toFixed(2)+' s'
export function designer({save,share,notify}){
 let opened=false,play,src,model,sel=0,idx=0,t=0,running=false,last=0,preview=false,dirty=false,ghost=false,compare=false,pen=false,draw,drag,points,stack=[],changed=false
 const ui={cam:'Broadcast',yaw:.38,pitch:.5,zoom:1,sel:0,trail:true}
 const scene=$('scene'),field=$('field'),step=()=>play.steps[idx],end=()=>play.steps.at(-1).t
 function camera(c){
  chooseCamera(ui,c);$('camera').value=c
  if(c!=='Free orbit'){
   ui.zoom=1
   ;[ui.yaw,ui.pitch]=({Broadcast:[.38,.50],Courtside:[.08,.06],Overhead:[0,Math.PI/2-.00001],Follow:[sel>=6?-1.26:1.26,.43],'Player view':[0,0]})[c]
  }
  dirty=true
 }
 function select(i){
  sel=i;ui.sel=model.roleOrder[i]
  if(ui.cam==='Follow')camera('Follow')
  controls();dirty=true
 }
 bindCourt(scene,ui,{invalidate:()=>dirty=true,orbit:()=>camera('Free orbit'),select(e){
  const r=scene.getBoundingClientRect()
  let d=38,j=-1
  points?.forEach(([[x,y,ok],[u,v]],i)=>{
   if(!ok)return
   let dist=Math.hypot((x+u)/2-e.clientX+r.left,(v+y)/2-e.clientY+r.top)
   if(dist<d){d=dist;j=i}
  })
  if(j>=0)select(model.roleOrder.indexOf(j))
 }})
 function zoom(k){ui.zoom=clamp(ui.zoom*k,.63,4.5);dirty=true}
 on('plus',()=>zoom(1.17));on('minus',()=>zoom(1/1.17))
 scene.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.001))}
 $('camera').onchange=e=>camera(e.target.value)
 function remember(){
  stack.push(structuredClone(play));if(stack.length>35)stack.shift()
  changed=true;$('undo').disabled=false
 }
 function update(){
  model=compile(play,src);ui.sel=model.roleOrder[sel];$('time').min=play.steps[0].t;$('time').max=end()
  $('playName').textContent=play.title
  controls();dirty=true
 }
 function stop(){running=false;$('go').textContent='Play'}
 function seek(time){t=clamp(time,play.steps[0].t,end());const n=stepAt(play,t);if(idx!==n){idx=n;controls()}dirty=true}
 function go(i){stop();idx=clamp(i,0,play.steps.length-1);t=step().t;controls();dirty=true}
 function mode(v){
  preview=v
  if(v&&!draw)draw=build(scene,()=>dirty=true)
  $('boards').hidden=v;$('viewport').hidden=$('camera').hidden=!v
  $('tools').hidden=v;$('editMode').classList.toggle('on',!v);$('preview').classList.toggle('on',v)
  for(const id of ['compare','ghost'])$(id).hidden=v||!src
  $('source').hidden=!compare||!src
  $('ghost').classList.toggle('on',ghost);$('compare').classList.toggle('on',compare)
  $('stepForm').hidden=v
  $('hint').textContent=v?'Drag to orbit. Pan with two fingers and pinch to zoom. Select a position for follow or player view.':'Drag a player to edit the selected step. Scrub and tap + Position to insert a step, or go to the end to extend the play. Yellow marks show the ball. Dotted paths show movement from the previous step.'
  dirty=true
 }
 function controls(){
  const s=step()
  $('stepTitle').textContent='Step '+(idx+1)+' of '+play.steps.length+'  /  '+str(s.t)
  $('person').textContent=labels[sel]
  $('lineup').innerHTML=tags.map((l,j)=>`<button data-select="${j}" title="${labels[j]}" class="${j===sel?'on':''}">${l}</button>`).join('')
  $('seconds').disabled=idx===0
  $('seconds').value=idx?round(s.t-play.steps[idx-1].t):0
  $('contact').value=s.p;$('kindWrap').hidden=s.p<0;$('kind').value=s.k.toUpperCase()
  if(!$('kind').value)$('kind').value='P'
  $('job').value=s.jobs[sel]||'';$('cue').value=s.cue
  $('taskLabel').firstChild.textContent=labels[sel]+' cue'
  $('instruction').textContent=[s.cue,s.jobs[sel]].filter(Boolean).join('\n\n')
  $('instruction').hidden=!preview
  $('remove').disabled=play.steps.length<2;$('undo').disabled=!stack.length
  $('phases').innerHTML=play.steps.map((e,i)=>`<button data-step="${i}" class="${i===idx?'on':''}">${i+1} · ${e.p<0?'Move':tags[e.p]}<small>${str(e.t)}</small></button>`).join('')
  const active=$('phases').children[idx]
  if(active.offsetLeft+active.offsetWidth>$('phases').scrollLeft+$('phases').offsetLeft+$('phases').clientWidth||active.offsetLeft<$('phases').offsetLeft+$('phases').scrollLeft)$('phases').scrollLeft=active.offsetLeft-$('phases').offsetLeft-15
  $('warning').textContent=checkStep(play,idx)
  $('arrow').classList.toggle('on',pen)
 }
 function render(){
  dirty=false
  $('time').value=t;$('stamp').textContent=str(t)
  const s=step(),f=t*rate
  if(preview){
   points=draw(model,f,ui)
   $('engine').textContent=(ui.lite?'Lite 3D':'3D')+' · Coaching model'
   $('instruction').hidden=false
   return
  }
  const xy=interpolate(play,t,src)
  const original=src?at(src,Math.min(src.ev.at(-1).f,f)):null
  if(compare&&original)$('original').innerHTML=diagram(original.xy,{ball:f<=src.ev.at(-1).f+2?original.ball:null,sel})
  const ball=drag&&t===s.t?ballAt(s):f>=model.ev[0].f-.001&&f<=model.ev.at(-1).f+.001?flight(model,f).toArray():null
  field.innerHTML=diagram(xy,{edit:true,ball,sel,prev:play.steps[idx-1]?.xy,ghost:ghost&&original?.xy,ink:drag?.pen?[...s.ink,[drag.a,drag.b]]:s.ink})
 }
 function tick(now){
  requestAnimationFrame(tick)
  if(!play||$('editor').hidden)return
  if(running){
   seek(t+Math.max(0,now-last)*.001*Number($('speed').value));last=now
   if(t>=end())stop()
  }
  if(dirty)render()
 }
 requestAnimationFrame(tick)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 on('editMode',()=>{mode(false);controls()});on('preview',()=>{mode(true);controls()})
 on('compare',()=>{compare=!compare;mode(false)})
 on('ghost',()=>{ghost=!ghost;mode(false)})
 on('go',()=>{
  if(running)return stop()
  if(play.steps.length===1)return notify('Add a second position to animate this play.')
  if(t>=end()-.005||(!opened&&play.title==='Clear the passing lane'))go(0);opened=true
  running=true;last=performance.now();$('go').textContent='Pause'
 })
 $('time').oninput=e=>{stop();seek(+e.target.value)}
 $('phases').onclick=e=>{const b=e.target.closest('button');if(b)go(+b.dataset.step)}
 $('lineup').onclick=e=>{const b=e.target.closest('button');if(b)select(+b.dataset.select)}
 const point=e=>{let p=new DOMPoint(e.clientX,e.clientY).matrixTransform(field.getScreenCTM().inverse());return [round(clamp(p.x,-10.6,10.6)),round(clamp(p.y,-5.9,5.9))]}
 field.onpointerdown=e=>{
  if(drag||e.button!==0)return
  const target=e.target.closest('[data-player]')
  if(!pen&&!target)return
  e.preventDefault();go(idx)
  if(!pen)select(+target.dataset.player)
  if(pen&&step().ink.length>=20)return notify('Clear arrows before adding more.')
  const a=point(e);drag={id:e.pointerId,a,b:a,pen,xy:step().xy[sel].slice(),active:false}
  field.setPointerCapture(e.pointerId)
 }
 field.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return
  const b=point(e),dx=b[0]-drag.a[0],dy=b[1]-drag.a[1]
  if(!drag.active){
   if(Math.hypot(dx,dy)<.07)return
   remember();drag.active=true
  }
  if(drag.pen)drag.b=b
  else{
   step().xy[sel]=[round(clamp(drag.xy[0]+dx,sel<6?.22:-10.5,sel<6?10.5:-.22)),round(clamp(drag.xy[1]+dy,-5.64,5.64))]
   if(step().p===sel)delete step().ball
  }
  dirty=true
 }
 function endDrag(e){
  if(!drag||drag.id!==e.pointerId)return
  if(drag.active&&drag.pen){step().ink.push([drag.a,drag.b]);pen=false}
  drag=null;update()
 }
 field.onpointerup=field.onpointercancel=field.onlostpointercapture=endDrag
 on('arrow',()=>{pen=!pen;controls()})
 on('clearInk',()=>{remember();step().ink=[];update()})
 on('undo',()=>{if(!stack.length)return;play=stack.pop();go(idx);update()})
 on('add',()=>{
  if(play.steps.length>=50||end()>118)return notify('This play has reached its length limit.')
  stop()
  const n=play.steps[idx+1],a=step()
  const time=n?(t-a.t>.07&&n.t-t>.07?t:(a.t+n.t)/2):end()+1
  if(n&&n.t-a.t<.14)return notify('Increase the time between these steps first.')
  remember()
  const xy=interpolate(play,time,src).map(v=>v.map(round))
  play.steps.splice(idx+1,0,emptyStep(xy,round(time)))
  go(idx+1);update()
 })
 on('remove',()=>{if(play.steps.length>1){remember();play.steps.splice(idx,1);go(idx-1);update()}})
 $('seconds').onchange=e=>{
  const n=+e.target.value
  if(!idx||n<.15||n>5)return controls()
  const delta=n-(step().t-play.steps[idx-1].t)
  if(end()+delta>120)return controls()
  remember();play.steps.slice(idx).forEach(s=>s.t=round(s.t+delta));go(idx);update()
 }
 $('contact').innerHTML='<option value="-1">No contact</option>'+labels.map((s,j)=>`<option value="${j}">${s}</option>`).join('')
 function hit(){
  remember();const s=step();s.p=+$('contact').value;s.k=$('kind').value||'P'
  delete s.ball;delete s.anchor
  if(s.p>=0)select(s.p)
  go(idx);update()
 }
 $('contact').onchange=hit;$('kind').onchange=hit
 for(const id of ['cue','job']){
  let first=true;$(id).onfocus=()=>{stop();first=true}
  $(id).oninput=e=>{if(first){remember();first=false}if(id==='job')step().jobs[sel]=e.target.value;else step().cue=e.target.value;changed=true}
 }
 on('save',()=>{stop();save(play,()=>{changed=false;update()})})
 on('share',()=>{stop();try{const data=pack(play);unpack(data);share(data)}catch{notify('Check the play coordinates before sharing.')}})
 return {
  stop,
  open(p,original,start=0,shared=false){
   opened=start===0;play=structuredClone(p);src=original;stack=[];changed=false;drag=null
   stop();sel=ui.sel=0;idx=0;t=step().t
   ghost=!!src;compare=!!src&&!shared;pen=false
   $('origin').innerHTML=src?`<a class="button" ${p.source?"":"hidden"} href="./?clip=${p.source}">View original clip ${p.source} ↗</a><p class="sub">Original positions are estimates. Dashed rings mark the original players. After the original ends, their positions hold. The coaching version is hypothetical.</p>`:'<p class="sub">Illustrative positioning. Contacts and ball paths are modeled. Check spacing and timing with the coach.</p>'
   camera('Broadcast');mode(shared);go(start);update()
  },
  get changed(){return changed},
  get current(){return play}
 }
}
