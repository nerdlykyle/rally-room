import {bindCourt,chooseCamera} from './gestures.js?v=camera2'
import {settings} from './colors.js'
import {reads,sequence} from './reads.js'
import {clips,special,actions,overrides,uncertain} from './notes.js'
import {initialize,flight,velocity,foot,rate,clamp} from './model.js'
import {order,slots,codes,side,slot,label,kit,plays,lessons,lessonFor} from './training.js'
import {board,compare,overlay,liveDetail} from './board.js'
import {createNotebook} from './book.js'
import {build} from './arena.js?v=camera2'
const $=id=>document.getElementById(id),all=q=>Array.from(document.querySelectorAll(q)),on=(id,fn)=>$(id).onclick=fn,show=(id,ok)=>$(id).style.display=ok?'':'none'
const shapes={
 book:'M6 3h13q1 0 1 1v16H6a2 2 0 0 1-2-2V5q0-2 2-2M4 18q0-2 2-2h14M9 7h7M9 11h5',link:'M10 14l4-4m-6 1-2 2a4 4 0 0 0 6 6l2-2m2-4 2-2a4 4 0 0 0-6-6l-2 2',lessons:'M3 5h7v6H3zM14 5h7v6h-7zM3 15h18M3 19h12',
 cube:'M12 2 3 7v10l9 5 9-5V7L12 2m0 20V12l9-5M3 7l9 5',info:'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18M12 11v5m0-9v.5',prev:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',down:'m6 9 6 6 6-6',trail:'M2 17Q5 4 12 7Q18 8 19 16M22 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0',camera:'M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',fold:'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6',plus:'M12 5v14M5 12h14',minus:'M5 12h14',reset:'M3 5v6h6M3 11a9 9 0 1 1 2.5 7',play:'M7 4v16l13-8z',pause:'M7 5h3v14H7zM15 5h3v14h-3z',forward:'M5 5v14l11-7zM19 5v14',back:'M19 5v14L8 12zM5 5v14',target:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5M12 12h.1',repeat:'M3 10V7q0-2 2-2h15l-3-3m0 6 3-3M21 14v3q0 2-2 2H4l3 3m0-6-3 3',close:'M5 5l14 14M19 5 5 19',}
const svg=k=>'<svg viewBox="0 0 24 24" fill="'+(['play','pause'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+shapes[k]+'"/></svg>',icon=k=>'<i>'+svg(k)+'</i>'
all('[data-i]').forEach(el=>el.innerHTML=svg(el.dataset.i))
const cv=$('canvas'),ui={sel:0,trail:true,cam:'Broadcast',zoom:1,yaw:.39,pitch:.5,metric:false}
let matches,m,f=0,draw,points=[],lastEvent=-2,dirty=true,playing=false,loop=false,lastTime=0,filter='all',speed=1,notice,priorCam='Broadcast'
function toast(msg){$('toast').textContent=msg;clearTimeout(notice);notice=setTimeout(()=>$('toast').textContent='',3200)}
const sec=n=>(n/rate).toFixed(2),pad=n=>String(n).padStart(2,'0'),time=n=>Math.floor(n/60)+':'+(n%60).toFixed(2).padStart(5,'0')
function name(j){return j<0?'':side(j)+' · '+label(m.i,j)}
function playerOptions(i){
 return [0,6].map(g=>'<optgroup label="'+side(g)+'">'+order(i).slice(g,g+6).map(j=>'<option value="'+j+'">'+side(j)+' · '+label(i,j)+'</option>').join('')+'</optgroup>').join('')
}
function team(i){return ({H:'Our team',A:'Black','?':'Unresolved'})[clips[i-1][0]]}
const action=(e,j)=>overrides[m.i]?.[j]||actions[e.k],unclear=j=>uncertain[m.i]?.includes(j)
const own=i=>i<31||i>37
const highlights=[4,10,22,30],featuredPlays=[5,9,11,22,25,26,37,38]
function picker(category){
 filter=category
 all('[data-filter]').forEach(b=>b.classList.toggle('active',b.dataset.filter===filter))
 $('choices').innerHTML=matches.map((q,n)=>{
  if(filter==='feature'&&!featuredPlays.includes(n+1)||filter==='long'&&q.ev.filter(e=>e.p>=0).length<5||filter==='open'&&clips[n][0]!=='?')return ''
  return '<button class="'+(n+1===m.i?'active':'')+'" data-clip="'+(n+1)+'"><span>'+pad(n+1)+'</span><span>'+clips[n][1]+'<small>'+team(n+1)+(lessonFor(n+1)?' · '+plays[lessonFor(n+1).kind].category:' · Fragment')+'</small></span><span class="time">'+q.d.toFixed(1)+' s</span></button>'
 }).join('')
 all('[data-clip]').forEach(b=>b.onclick=()=>{$('picker').close();load(+b.dataset.clip)})
 if(!$('picker').open){pauseReplay();$('picker').showModal()}
 $('choices').scrollTop=0
}
on('choose',()=>picker('all'));on('lessons',()=>library());on('help',()=>{pauseReplay();$('guide').showModal()})
all('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
all('dialog').forEach(el=>{el.addEventListener('click',e=>{if(e.target===el&&e.offsetX<0)el.close()});el.addEventListener('show',()=>pauseReplay())})
all('[data-filter]').forEach(b=>b.onclick=()=>picker(b.dataset.filter))
on('prev',()=>load(m.i-1));on('next',()=>load(m.i+1))
function view(k){
 chooseCamera(ui,k);$('cam').value=k;$('camtitle').textContent=k
 if(k!=='Free orbit'){
  ui.zoom=1
  ;[ui.yaw,ui.pitch]=({Broadcast:[.38,.50],Courtside:[.08,.06],Overhead:[0,Math.PI/2-.00001],Follow:[ui.sel>=6?-1.26:1.26,.43],'Player view':[0,0]})[k]
 }
 $('follow').classList.toggle('active',k==='Follow');dirty=true
}
$('cam').onchange=()=>view($('cam').value)
on('follow',()=>{if(ui.cam==='Follow')view(priorCam);else{priorCam=ui.cam==='Player view'?'Broadcast':ui.cam;view('Follow')}})
on('reset',()=>view('Broadcast'))
function zoom(d){ui.zoom=clamp(ui.zoom*d,.63,4.5);dirty=true}
on('in',()=>zoom(1.22));on('out',()=>zoom(.82))
on('full',()=>{let yes=$('workspace').classList.toggle('expanded');$('full').innerHTML=icon(yes?'fold':'expand');$('full').ariaLabel=yes?'Exit expanded view':'Expand replay';dirty=true})
on('trail',()=>{ui.trail=!ui.trail;$('trail').classList.toggle('active',ui.trail);dirty=true})
on('units',()=>{ui.metric=!ui.metric;$('units').textContent=ui.metric?'km/h & m':'mph & ft';dirty=true})
function review(j,open=true){
 if(open)panel('player',false)

 ui.sel=j;$('player').value=j
 $('pin').textContent=(j>=6?'Black · ':'')+label(m.i,j);$('kit').style.background=j>=6?'#818da3':!j&&own(m.i)?'#30c286':j===1?'#97da82':'#f55f58'
 const list=m.ev.filter(e=>e.p===j)
 $('profile').textContent=kit(m.i,j)+' · '+(m.ev[0].p===j&&'sSuU'.includes(m.ev[0].k)?'Server · ':'')+list.length+' modeled '+(list.length===1?'touch':'touches')
 let obs,tip,links=list
 if([31,33].includes(m.i)){
  obs='This fragment does not show a clear player contact. Player assignments are approximate.'
  tip='Use a full serve and reception to assess movement before the pass. This clip alone cannot show how the player got into position.'
 }else if(j===0&&own(m.i)&&special[m.i]) [obs,tip]=special[m.i]
 else if(list.length){
  let a=list[0],idx=m.ev.indexOf(a),next=m.ev[idx+1],far=j>=6
  obs=action(a,idx)+' around '+sec(a.f)+' s. '+(next?(next.p>=0?(next.p>=6)===far?'The next modeled touch is a teammate’s.':'The ball travels to the opposite side.':next.k==='x'?'The flight carries toward the boundary.':next.k.toLowerCase()==='n'?'The next change of direction is near the net.':'There is no further clear player contact.'):'The clip ends without another clear contact.')
  if(far||unclear(idx))obs+=' The individual assignment is tentative.'
  tip=idx===0?'Use the same setup before every serve. Choose a seam, finish toward it and move into defense as soon as the ball clears.':a.k.toLowerCase()==='h'?'Get your feet under the ball before raising your hands. Finish tall and leave the next player room away from the net.':a.k.toLowerCase()==='t'?'Look for an open patch before committing. On landing, face the play and get ready for a quick rebound.':next?.k==='x'?'Move behind the ball before joining your hands. Try a still platform angled toward the middle of your court.':'Set the platform angle before contact. Hold the finish for a beat, then move into position to cover the next touch.'
 }else{
  const ref=m.ev.find(e=>e.p>=0&&(e.p>=6)!==(j>=6))||m.ev[0],loc=foot(m,ref.f,j),side=Math.abs(loc.x)<=3.2?'front':Math.abs(loc.x)>5?'back':'middle'
  const n=m.tracks.filter(r=>r[j][2]).length/m.tracks.length
  obs= (n>.26?'The model places this player in the '+side+' of the court around '+sec(ref.f)+' s.':'This player is hard to isolate here. The replay relies heavily on estimated positioning.')+' No clear touch is assigned.'
  tip=side==='front'?'At the next opposing touch, check the space just behind the block. Stay balanced so you can move forward for a short ball.':side==='back'?'Agree on seam responsibility before the serve. Check whether you can see the hitter and both adjacent passers.':'Watch how the gap between you and the nearest teammate changes. Call the ball early and move to cover once a teammate commits.'
  links=[ref]
 }
 if(!list.length&&lesson){
  links=[{f:lesson.a},{f:lesson.b}]
  if(m.i===27&&j===0)links=[m.ev[2]]
 }
 if(lesson&&!list.length&&!(j===0&&special[m.i]&&own(m.i))){
  const back=slot(m.i,j)>2
  if(lesson.focus.includes(j))obs='Watch this position in “'+lesson.title+'”. '+lesson.observation+' No clear touch is assigned to this track.'
  if(j<6)tip=playerCue(lesson,back,j)
 }
 if(lesson&&j<6&&supportCues[m.i]?.[j])tip=supportCues[m.i][j]
 const read=reads[m.i],job=read?.jobs.find(row=>row[0]===j)
 if(job){
  obs=lesson.observation;tip=job[2]
  links=read.frames.map(([f,caption])=>({f,caption}))
 }
 if(!links.length)links=[m.ev.find(e=>e.p>=0&&e.p>=6)||m.ev[0]]
 $('playerbody').innerHTML='<p>'+obs+'</p><div class="jump">'+links.map(e=>'<button data-f="'+e.f+'" class="go">'+icon('play')+(e.caption?e.caption+' · ':'')+sec(e.f)+' s</button>').join('')+'</div><p class="hint"><b>Practice cue</b>'+tip+'</p>'
 all('.go').forEach(b=>b.onclick=()=>seek(+b.dataset.f))
 notebook.update()
 if(ui.cam==='Follow')view('Follow')
 lastEvent=-2;dirty=true;renderTicks()
}
$('player').onchange=()=>review(+$('player').value)
function renderTicks(){
 $('ticks').innerHTML=m.ev.map((e,j)=>'<span style="left:'+100*e.f/rate/m.d+'%" class="'+(e.p===ui.sel?'own':unclear(j)?'maybe':'')+'"></span>').join('')
}
function load(i,featured=false,first=false,choice=lessonFor(i)){
 stopAt=null;baseFrame=null;lesson=choice
 range=lesson?[lesson.a,lesson.b]:[0,matches[i-1].ev.at(-1).f]

 pauseReplay();m=matches[i-1];lastEvent=-2
 let init=tab==='team'&&lesson?lesson.a:featured?Math.max(0,m.ev.find(e=>e.p===0).f-24):Math.max(0,m.ev[0].f-30)
 f=init
 $('scoreName').textContent=clips[i-1][1]
 $('scoreNum').textContent=pad(i)
 all('[data-reel]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.reel===i))
 $('clipid').textContent='Clip '+pad(i);$('prev').disabled=i===1;$('next').disabled=i===40
 $('player').innerHTML=playerOptions(i)
 $('outcome').innerHTML='<b>'+(clips[i-1][0]==='?'?'Outcome uncertain':'Likely point · '+team(i))+'</b><p>'+clips[i-1][2]+'</p>'
 $('events').innerHTML=m.ev.map((e,j)=>'<button class="event" data-idx="'+j+'"><span class="time">'+sec(e.f)+'</span><span class="dot '+(unclear(j)?'est':e.p>=6?'away':e.p<0?'none':'')+'"></span><span>'+action(e,j)+'<small class="'+(unclear(j)?'unclear':'')+'">'+(name(e.p)||'Ball')+(unclear(j)?' · Estimated':'')+'</small></span>'+'</button>').join('')
 const nTouches=m.ev.filter(e=>e.p>=0).length
 $('evidence').textContent=nTouches+(nTouches===1?' touch':' touches')
 all('.event').forEach(b=>b.onclick=()=>{let e=m.ev[b.dataset.idx];seek(e.f);if(e.p>=0)review(e.p)})
 $('dur').textContent='/ '+time(m.d)
 drawLesson()
 review(featured?0:lesson?.focus[0]??order(i)[0],false)
 document.querySelector('aside').scrollTop=0;dirty=true
}
function seek(frame){
 pauseReplay()
 f=clamp(frame,0,m.d*rate)
 dirty=true
}
function pauseReplay(){
 stopAt=null
 if(!playing)return
 playing=false
 syncPlay()
}
function syncPlay(){
 $('play').innerHTML=icon(playing?'pause':'play')
 $('play').ariaLabel=playing?'Pause':'Play'
 dirty=true
}
function toggle(){
 if(playing)return pauseReplay()
 if(f>=m.d*rate-.01)f=0
 lastTime=performance.now()
 playing=true
 syncPlay()
}
function suspendReplay(){
 if(!m)return
 pauseReplay()
 savePosition()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendReplay()})
window.addEventListener('pagehide',suspendReplay)
on('restart',()=>{seek(Math.max(0,m.ev[0].f-30));toggle()})
on('play',toggle);on('back',()=>seek(Math.round(f)-1));on('forward',()=>seek(Math.round(f)+1))
on('loop',()=>{loop=!loop;$('loop').classList.toggle('active',loop)})
all('[data-rate]').forEach(b=>b.onclick=()=>{speed=+b.dataset.rate;dirty=true;all('[data-rate]').forEach(el=>el.classList.toggle('active',el===b))})
$('scrub').oninput=()=>seek(+$('scrub').value/10000*m.d*rate)
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('workspace').classList.contains('expanded'))$('full').click()
 if(e.target.tagName==='SELECT'||e.target.tagName==='TEXTAREA'||e.target.tagName==='BUTTON'&&e.key===' '||document.querySelector('dialog[open]'))return
 if([' ','ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();if(e.key===' ')toggle();else seek(Math.round(f)+(e.key==='ArrowLeft'?-1:1))
 }
})
bindCourt(cv,ui,{invalidate:()=>dirty=true,orbit:()=>view('Free orbit'),select(e){
 let r=cv.getBoundingClientRect(),x=e.x-r.left,y=e.y-r.top,near=-1,best=Infinity
 points.forEach(([[u,t,ok],[a,b]],j)=>{if(!ok||ui.cam==='Player view'&&j===ui.sel)return
  const k=clamp(((x-u)*(a-u)+(y-t)*(b-t))/((a-u)**2+(b-t)**2+.01))
  const d=Math.hypot(x-u-k*(a-u),y-t-k*(b-t))
  if(d<best&&d<Math.max(17,(b-t)*.24)){best=d;near=j}
 })
 if(near>=0)review(near)
}})
cv.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012))},{passive:false})
window.addEventListener('rally-settings',()=>dirty=true)
on('colors',()=>{pauseReplay();settings()})
// Draw the simulated flight profile only when the rally or canvas changes.
let chartMatch
function heightChart(){
 const c=$('heights'),w=c.clientWidth*2,h=c.clientHeight*2
 if(!w||!h||c.width===w&&c.height===h&&chartMatch===m)return
 c.width=w;c.height=h;chartMatch=m
 const g=c.getContext('2d'),end=m.d*rate
 const a=m.ev[0].f,b=Math.min(end,m.ev.at(-1).f)
 const samples=Array.from({length:Math.ceil(b-a)+1},(_,j)=>Math.min(a+j,b))
 const heights=samples.map(n=>flight(m,n).y)
 const top=Math.max(3,...heights)
 g.beginPath()
 samples.forEach((n,j)=>g.lineTo(n*w/end,h-5-(h-10)*Math.max(0,heights[j])/top))
 g.strokeStyle='#d3c5ff';g.lineWidth=3;g.stroke()
 g.lineTo(w*b/end,h);g.lineTo(w*a/end,h);g.closePath()
 g.fillStyle='#ae93ff38';g.fill()
}
function render(){
 const prog=clamp(f/(m.d*rate))
 if(draw){
  ui.training=tab==='team'
  $('spotLegend').hidden=!(ui.training&&zones&&lesson?.zones)
  points=draw(m,f,ui)||[]
  const title=ui.lite?'Lite 3D estimate':'3D estimate'
  if($('engine').textContent!==title)$('engine').textContent=title
  overlay($('overlay'),cv,m,f,ui,tab==='team'&&paths,tab==='team'&&zones?lesson:null)
  let [x,y,ok]=points[ui.sel]?.[0]||[0,0,false];show('pin',tab==='player'&&ok&&ui.cam!=='Player view'&&y>26&&x>22&&x<cv.clientWidth-15&&y<cv.clientHeight)
  $('pin').style.left=x+'px';$('pin').style.top=y+'px'
 }
 {
  let vel=velocity(m,f),b=flight(m,f),live=f>=m.ev[0].f&&f<m.ev.at(-1).f
  $('mph').innerHTML=live?'≈'+Math.round(vel.length()*(ui.metric?3.6:2.23694))+' <span>'+(ui.metric?'km/h':'mph')+'</span>':'—'
  $('alt').innerHTML=live?'≈'+(b.y*(ui.metric?1:3.28084)).toFixed(1)+' <span>'+(ui.metric?'m':'ft')+'</span>':'—'
  $('dir').textContent=live?(Math.abs(vel.y)<.52?'Level':vel.y>0?'Rising':'Falling'):'—'
  $('dir').title=live?(Math.abs(vel.x)<.3?'Across court':vel.x<0?'Toward Black':'Toward our team')+(Math.abs(vel.z)<.3?'':vel.z>0?' · Near sideline':' · Far sideline'):''
  if(live&&$('heads').clientWidth>680)$('dir').textContent+=' · '+(Math.abs(vel.x)<.3?'across':vel.x<0?'to Black':'to our team')
  $('status').textContent=live?'Inferred path':f<m.ev[0].f?'Lead-in':'Play ends'

 }
 if(tab==='team')board($('minicourt'),m,f,paths,zones?lesson:null)
 const detected=m.tracks[clamp(Math.round(f/5),0,m.tracks.length-1)][ui.sel][2]
 $('trackState').textContent=detected?'Position estimate · Nearby detection':'Position estimate · Gap filled'
 $('trackState').classList.toggle('gap',!detected)
 if(tab==='player')liveDetail($('livePosition'),m,f,ui.sel,ui.metric)
 let j=m.ev.findLastIndex(e=>e.f<=f+.25)
 if(j!==lastEvent){all('.event').forEach((o,k)=>o.classList.toggle('current',j===k));all('.go').forEach(o=>o.classList.toggle('now',+o.dataset.f===m.ev[j]?.f));lastEvent=j}
 $('clock').textContent=time(f/rate);$('scrub').value=prog*10000;$('cursor').style.left=100*prog+'%';heightChart()
}
function tick(now){
 requestAnimationFrame(tick)
 if(playing){
  const elapsed=Math.max(0,now-lastTime)
  lastTime=Math.max(now,lastTime)
  f+=elapsed/1000*rate*speed
  if(stopAt!==null&&f>=stopAt)seek(stopAt)
  else if(f>=m.d*rate){
   if(loop)f%=m.d*rate
   else seek(m.d*rate)
  }
  dirty=true
 }
 if(dirty){
  dirty=false
  if(!playing||now-lastSave>=1000)savePosition()
  render()
 }
}
const resumeKey='rally-room-public-position-v1'
let lastSave=0,lastPosition=''
function savePosition(){
 // Keep only replay state. Avoid overwriting another tab with a stale pause.
 const state=JSON.stringify({clip:m.i,frame:f,player:tab==='player'?ui.sel:null,
  lesson:lesson?.id,speed,review:theme===series&&!!reads[m.i]})
 if(state===lastPosition)return
 lastSave=performance.now()
 lastPosition=state
 try{localStorage.setItem(resumeKey,state)}catch{}
}
function resumePosition(params){
 // Shared links take priority over this browser's previous session.
 if(['clip','frame','player','team','touch','lesson','review'].some(k=>params.has(k)))return
 let saved
 try{saved=JSON.parse(localStorage.getItem(resumeKey))}catch{}
 if(!Number.isInteger(saved?.clip)||saved.clip<1||saved.clip>matches.length||
    !Number.isFinite(saved.frame)||saved.frame<0||saved.frame>matches[saved.clip-1].d*rate)return
 params.set('clip',saved.clip)
 params.set('frame',saved.frame)
 if(Number.isInteger(saved.player)&&saved.player>=0&&saved.player<12)params.set('player',saved.player)
 if(Number.isInteger(saved.lesson)&&lessons[saved.lesson]?.clip===saved.clip)params.set('lesson',saved.lesson)
 if(saved.review===true)params.set('review','1')
 if(!params.has('speed')&&[1,.5,.25].includes(saved.speed))params.set('speed',saved.speed)
}
new ResizeObserver(()=>dirty=true).observe($('stage'))
try{draw=build(cv,()=>dirty=true)}catch(e){console.error(e);toast('3D could not start. Reload the page to try again.')}
matches=await (await fetch('./match.json')).json()
matches.forEach((m,i)=>initialize(m,i+1))
const params=new URLSearchParams(location.search)
resumePosition(params)
const start=+params.get('clip')
let baseFrame=null,tab=params.has('player')||params.has('touch')?'player':'team',lesson,range,stopAt=null,paths=true,zones=true,theme='All'
let done=new Set()
try{done=new Set(JSON.parse(localStorage.getItem('rally-room-public-reviews')||'[]'))}catch{}
const supportCues={
 11:['Take a short adjustment toward the seam as it crosses. If it carries over you, turn and show a target for the deep pass.','Watch whether the serve is moving inside your right shoulder. If it is yours, call and move your feet across before forming the platform.','Read the gap between the two deeper passers. Help call depth and be available for a short deflection.','As the serve crosses, check that the pass target is free. Stay ready for a second ball pushed toward the right sideline.','Watch the other deep passer. If they take the seam, stagger behind and toward the middle to cover a ball that gets through.','Show a target off the net so either deep receiver has a safe place to aim.'],
 25:[null,'Give the nearest teammate one early word. If you take it, get the platform out before dropping low.','Leave a clear lane for the two receivers. Face the play in case the pass comes back toward the right.','Move off the tape enough to see the first contact and call if you can take the second ball.','Read the ball behind the two green shirts and keep a different depth so you can reach a deflection.','Protect the far half while teammates move together. Be ready to come inside on the next touch.'],
 9:[null,'Stay one layer behind the group as the high ball drops. Point to the space a deflection could reach.','Call for the second ball near its peak. If a teammate has it, open up to give them a visible target.','Keep a route open along the right side so the second player has somewhere to send a safe ball.','After the overhead pass, face the landing area. Help a teammate with a call and cover behind the play.','Check whether you are visible to the second player. Leave space off the net for a high return.'],
 38:[null,'As the front moves forward, close some of the distance behind them while keeping the deeper ball in view.','Watch Black’s overhead contact. Practice taking the first step forward as the ball leaves the hands.','After serving, use the flight time to get back inside the court and call depth for the front row.','Hold a deeper angle behind the chase and make yourself a visible target.','If a teammate goes for the short ball first, move behind the play and get ready to take the second touch.'],
 37:[null,null,null,null,'Once the low save is up, clear space for the next player and call where the ball is going.','Watch the low save again. Read the ball while it is rising and move early enough to play it in front.']
}
function playerCue(l,back,j){
 const first=l.focus[0]===j,second=l.focus[1]===j
 return ({
  seam:first?'Read the flight off the hand. If this is your seam, call early and move your feet behind the ball.':second?'Once your partner commits, move behind the pass at a different depth. Keep a clear sight line.':back?'Agree on the gap beside you before serve. If the ball moves away, stay available for a shank.':'Check the space behind you and clear a path to the target as the receiver moves.',
  short:back?'As the front row steps in, face the chase and stay available for the ball that carries deeper.':'Watch the change in the opponent’s hand speed. Call short early and lead with a quick step toward the drop.',
  traffic:first||second?'Agree on one caller for the second touch. If your teammate goes, leave the lane open and face them as a target.':'Let the second player get underneath it. Show an open space where the next pass could go.',
  reset:back?'Move as the ball crosses. Check both short cover and the deep corner before their next touch.':'After the return, find the hitter again and get balanced before the ball comes back.',
  build:'Look for the next touch as the first pass rises. If someone else calls, give them a visible target.',
  chase:'When a pass drifts, stay just inside the chase and call for a high ball back toward the middle.',
  line:'If you have a clear look at the line, make a decisive call. Let the receiver keep eyes on the ball.',
  shadow:back?'Stay deeper than the inside cover and read the angle of a longer deflection.':'Keep the approach clear. Settle inside the hitter as they jump and track a short rebound.',
  serve:'At the toss, identify who has short coverage. Get balanced before a quick pass comes back.'
 })[l.kind]
}
function panel(which,goToMoment=true){
 tab=which
 $('training').hidden=tab!=='team';$('analysis').hidden=tab!=='player'
 for(const t of ['team','player']){
  $(t+'Tab').classList.toggle('active',t===tab)
  $(t+'Tab').setAttribute('aria-pressed',t===tab)
 }
 if(tab==='team'&&goToMoment&&lesson){if(['Follow','Player view'].includes(ui.cam))view('Broadcast')}
 document.querySelector('aside').scrollTop=0
 notebook.update();dirty=true
}
on('teamTab',()=>panel('team'))
on('playerTab',()=>panel('player'))
const series='Short or deep'
const categories=['All',series,...new Set(Object.values(plays).map(p=>p.category)),'Good examples']
function filtered(){return theme===series?sequence.map(i=>lessonFor(i)):lessons.filter(l=>theme==='All'||theme==='Good examples'&&l.positive||plays[l.kind].category===theme)}
function library(){
 pauseReplay()
 $('themes').innerHTML=categories.map((s,i)=>'<button class="'+(theme===s?'active':'')+'" data-theme="'+i+'">'+s+'</button>').join('')
 all('[data-theme]').forEach(b=>b.onclick=()=>{theme=categories[+b.dataset.theme];library()})
 const list=filtered()
 $('progress').textContent=done.size+' of '+lessons.length+' reviewed in this browser · 38 clips with a visible setup. Clips 31 and 33 are fragments.'
 if(theme===series)$('progress').textContent='Six serves · Start with 11 and 06. Compare the two front contacts in 10 and 04, then watch how the deeper players respond in 25 and 39.'
 $('lessonList').innerHTML=list.map(l=>'<button data-lesson="'+l.id+'" class="'+(l===lesson?'selected':'')+'"><span>'+pad(l.clip)+'</span><div>'+l.title+'<small>'+(theme===series?reads[l.clip].type:plays[l.kind].category)+' · '+sec(l.a)+' s'+(l.positive?' · Good example':'')+'</small></div><span>'+(done.has(l.id)?'✓':'›')+'</span></button>').join('')
 all('[data-lesson]').forEach(b=>b.onclick=()=>{$('library').close();startLesson(lessons[+b.dataset.lesson])})
 if(!$('library').open)$('library').showModal()
 $('lessonList').scrollTop=0
}
function startLesson(l){
 if(theme===series&&!reads[l.clip])theme='All'
 tab='team'
 load(l.clip,false,false,l)
 panel('team')
 if(speed===1)all('[data-rate]')[1].click()
 if(innerWidth<=900)$('workspace').scrollIntoView({block:'start'})
}
function playSegment(a,b){
 if(!Number.isFinite(a)||b<=a)return
 seek(a)
 stopAt=Math.min(m.d*rate-2,b)
 toggle()
}
function updateRange(){
 $('baseSummary').textContent=baseFrame===null?'Recovery check':'Recovery check · Base at '+sec(baseFrame)+' s'
 $('clearBase').disabled=baseFrame===null
 $('setA').textContent='Set start · '+sec(range[0])
 $('setB').textContent='Set end · '+sec(range[1])
}
function zoneLegend(){
 $('zones').hidden=!lesson?.zones
 $('paths').classList.toggle('active',paths);$('zones').classList.toggle('active',zones)
 $('zoneKey').innerHTML=(lesson?.zones&&zones?'<span class="aqua">◌ First cover</span> &nbsp; <span class="lime">◌ Support</span><br>Dashed rings suggest one drill setup at '+sec(lesson.b)+' s. ':'')+(paths?'Tails trace the last 0.85 s. ':'')+'Amber dashes mark tracking gaps. Gold marks the ball.'
 dirty=true
}
function rolePanel(read){
 return '<div class="rolePanel"><span class="eyebrow">Suggested team roles</span><p>Use your team’s rules for who takes the gap. Select a position for player notes.</p>'+
 read.jobs.map(([j,job,cue])=>'<div><button data-job="'+j+'">'+label(m.i,j)+' '+icon('next')+'</button><b>'+job+'</b><p>'+cue+'</p></div>').join('')+'</div>'
}
function framePanel(read){
 return '<div class="readSteps">'+read.frames.map(([n,caption])=>'<button data-stop="'+n+'">'+caption+'<small>'+sec(n)+' s</small></button>').join('')+'</div>'
}
function drawLesson(){
 const el=$('lesson'),l=lesson
 if(!l){
  el.innerHTML='<div class="spread"><h2>Partial clip</h2><button id="browse" class="accent">Lessons</button></div><p class="muted">The lead-in is missing. There is too little evidence to judge the team’s response.</p>'
 }else{
  const read=reads[l.clip], {category,drill}=plays[l.kind]
  const index=lessons.filter(t=>t.clip===l.clip)
  const nextLabel=theme===series&&read?'Next · Clip '+pad(sequence[(sequence.indexOf(l.clip)+1)%sequence.length]):'Next lesson'
  el.innerHTML='<div class="spread"><span class="eyebrow">'+category+'</span><button id="browse" class="accent">All lessons '+icon('grid')+'</button></div>'+
    (index.length>1?'<div class="moments">'+index.map(t=>'<button class="'+(t===l?'active':'')+'" data-moment="'+t.id+'">'+sec(t.a)+' s</button>').join('')+'</div>':'')+
    '<h2>'+l.title+'</h2>'+
    '<div class="hint"><b>'+(l.positive?'What to keep doing':'Suggested play')+'</b><p>'+l.cue+'</p>'+
    (l.alternative?'<div class="alternative"><b>'+l.alternative[0]+'</b><p>'+l.alternative[1]+'</p></div>':'')+'</div>'+
    '<div class="controlPair"><button id="setup">'+icon('back')+'Lead-in</button><button id="playLesson" class="primary">'+icon('play')+'Replay</button></div>'+
    '<div class="controlPair"><button id="freeze">Start · '+sec(l.a)+' s</button><button id="finish">End · '+sec(l.b)+' s</button></div>'+
    (read?framePanel(read):'')+
    '<div id="lineup">'+order(m.i).slice(0,6).map(j=>'<button data-role="'+j+'" title="'+label(m.i,j)+'" aria-label="Review '+label(m.i,j)+'">'+codes[slot(m.i,j)]+'</button>').join('')+'</div>'+
    '<div class="observationText"><span class="eyebrow">Observation</span><p>'+l.observation+'</p></div>'+
    (read?'<button id="compareServes">'+icon('grid')+'Short or deep · 6 serves '+icon('next')+'</button>'+rolePanel(read):'')+
    '<details><summary>Practice drill</summary><p>'+(read?.drill||drill)+'</p></details>'+
    '<div class="controlPair"><button id="reviewed"></button><button id="advance" class="primary">'+nextLabel+' '+icon('next')+'</button></div>'
  all('[data-role]').forEach(b=>b.onclick=()=>{pauseReplay();review(+b.dataset.role)})
  if(read){
   on('compareServes',()=>{theme=series;library()})
   all('[data-stop]').forEach(b=>b.onclick=()=>{seek(+b.dataset.stop)})
   all('[data-job]').forEach(b=>b.onclick=()=>{pauseReplay();review(+b.dataset.job)})
  }
  all('[data-moment]').forEach(b=>b.onclick=()=>startLesson(lessons[+b.dataset.moment]))
  const segment=(start,end)=>{
   if(innerWidth<=900)$('workspace').scrollIntoView({block:'start'})
   playSegment(start,end)
  }
  on('setup',()=>segment(Math.max(0,l.a-58),l.a))
  on('freeze',()=>seek(l.a))
  on('finish',()=>seek(l.b))
  on('playLesson',()=>segment(l.a,l.b+7))
  function showProgress(){
   $('reviewed').textContent=done.has(l.id)?'✓ Reviewed':'Mark reviewed'
   $('reviewed').setAttribute('aria-pressed',done.has(l.id))
  }
  showProgress()
  on('reviewed',()=>{
   if(done.has(l.id))done.delete(l.id)
   else done.add(l.id)
   try{localStorage.setItem('rally-room-public-reviews',JSON.stringify(Array.from(done)))}catch{}
   showProgress()
  })
  on('advance',()=>{
   if(!filtered().includes(l))theme='All'
   const list=filtered()
   startLesson(list[(list.indexOf(l)+1)%list.length])
  })
 }
 on('browse',library);updateRange();zoneLegend()
}
on('paths',()=>{paths=!paths;zoneLegend()})
on('zones',()=>{zones=!zones;zoneLegend()})
$('minicourt').onclick=e=>{let g=e.target.closest('[data-dot]');if(g)review(+g.dataset.dot)}
$('minicourt').insertAdjacentHTML('afterend','<div class="controlPair marks"><button id="setA" title="Mark the current frame as the start"></button><button id="setB" title="Mark the current frame as the end"></button></div>')
on('setA',()=>{range[0]=Math.round(f);updateRange();toast('Start marked. Move to a later frame and mark the end.')})
on('setB',()=>{range[1]=Math.round(f);updateRange();toast('End marked. Compare frames to review the movement.')})
on('setBase',()=>{baseFrame=Math.round(f);updateRange();toast('Base formation saved for this clip.')})
on('clearBase',()=>{baseFrame=null;updateRange()})
on('check',()=>{
 pauseReplay()
 if(range[1]<=range[0]){toast('Choose an end frame after the start frame.');return}
 compare($('results'),m,range,ui.metric,baseFrame)
 all('[data-compare]').forEach(b=>b.onclick=()=>{
  $('breakdown').close()
  if(b.dataset.compare==='play')playSegment(...range);else seek(b.dataset.compare==='base'?baseFrame:range[b.dataset.compare==='a'?0:1])
 })
 $('breakdown').showModal();$('breakdown').scrollTop=0
})
function snapshot(){return {i:m.i,j:tab==='team'?-1:ui.sel,f:Math.round(f),speed,review:!!(theme===series&&reads[m.i]&&tab==='team'),lesson:lesson?.id,tag:lesson?plays[lesson.kind].category==='Build the play'?'Keep doing':plays[lesson.kind].category==='Serve & transition'?'Recovery':plays[lesson.kind].category==='Court awareness'?'Communication':plays[lesson.kind].category:'Other'}}
function go(n){
 tab=n.j===-1?'team':'player'
 let l=lessons[n.lesson]
 load(n.i,false,false,l?.clip===n.i?l:lessonFor(n.i))
 panel(tab,false)
 if(tab==='player')review(n.j)
 if(n.speed)all('[data-rate]').find(x=>+x.dataset.rate===n.speed)?.click()
 seek(n.f)
 $('workspace').scrollIntoView({block:'nearest'})
}
const notebook=createNotebook({snapshot,go,toast,playerOptions,pauseReplay})
$('examples').innerHTML=sequence.map(i=>'<button data-reel="'+i+'"><b class="rallyNumber">'+pad(i)+'</b><span>'+reads[i].type+'</span></button>').join('')
all('[data-reel]').forEach(btn=>btn.onclick=()=>{
 const i=+btn.dataset.reel
 theme=series
 tab='team'
 load(i,false,false,lessonFor(i))
 panel('team')
 if(innerWidth<=900)$('workspace').scrollIntoView({block:'start'})
})
const initial=Number.isInteger(start)&&start>=1&&start<=matches.length?start:1
if(params.get('from')==='practice'){
 const back=$('practiceBack')
 back.href='./studio.html#training'+(params.get('section')==='plan'?'':'/'+initial)
 back.hidden=false
}
const picked=params.has('lesson')?lessons[+params.get('lesson')]:null
load(initial,params.has('touch')&&highlights.includes(initial),false,picked?.clip===initial?picked:lessonFor(initial))
if(params.has('review')&&reads[initial]&&tab==='team'){
 theme=series;drawLesson()
}
if([1,.5,.25].includes(+params.get('speed')))all('[data-rate]').find(el=>+el.dataset.rate===+params.get('speed')).click()
else if(tab==='team')all('[data-rate]')[1].click()
panel(tab,false)
const who=+params.get('player')
if(params.has('player')&&Number.isInteger(who)&&who>=0&&who<12)review(who)
if(params.has('frame')&&Number.isFinite(+params.get('frame')))seek(+params.get('frame'))
else if(!params.has('clip')&&!picked)seek(0)

tick()
on('design',()=>{
 pauseReplay()
 location.href='./studio.html#rally/'+m.i+'/'+Math.round(f)
})
