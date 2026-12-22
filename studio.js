import {settings} from './colors.js'
import {initialize,rate} from './model.js'
import {clips} from './notes.js'
import {lessons,lessonFor,plays,slots,codes} from './training.js'
import {at,pack,unpack,template,example,rallyPlay,diagram,ballAt,stepAt} from './plays.js'
import {designer} from './editor.js'
const $=id=>document.getElementById(id),page=$('page'),dialog=$('dialog')
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const link=(href,title,css='')=>`<a class="button ${css}" href="${esc(href)}">${esc(title)}</a>`
const btn=(id,title,css='')=>`<button type="button" class="${css}" data-action="${esc(id)}">${esc(title)}</button>`
const title=(what,sub,buttons='')=>`<div class="line"><div><div class="kicker">${esc(sub)}</div><h1>${esc(what)}</h1></div><div class="row">${buttons}</div></div>`
const row=(n,h,info,tools='')=>`<div class="item"><span class="number">${esc(n)}</span><div class="grow"><b>${esc(h)}</b><small>${esc(info)}</small></div><div class="row">${tools}</div></div>`
const poster=(xy,o)=>`<div class="poster"><svg viewBox="-11 -6.3 22 12.6">${diagram(xy,o)}</svg></div>`
const uid=()=>crypto.randomUUID(),num=n=>String(n).padStart(2,'0'),types=['Serve receive','Attack coverage','Free ball','Blank court','Right-side coverage','Right seam receive','Free ball to left back']
const input=(name,label,value='',attrs='')=>`<label>${label}<input name="${name}" maxlength="${name==='name'&&label==='Filename'?180:90}" value="${esc(value)}" ${attrs}></label>`
const opts=(v,sel)=>v.map((s,j)=>`<option value="${j}" ${j===sel?'selected':''}>${esc(s)}</option>`).join('')
const date=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
let timer,url,db,route='',active,session,search='',filter='',currentMark=0
function notify(text){$('message').textContent=text;clearTimeout(timer);timer=setTimeout(()=>$('message').textContent='',4600)}
function modal(h,body,action,submit){
 dialog.innerHTML=`<form><div class="line"><h2>${esc(h)}</h2><button type="button" id="close" aria-label="Close">×</button></div>${body}<div class="row"><button class="primary">${esc(action)}</button><span role="alert"></span></div></form>`
 $('close').onclick=()=>dialog.close()
 dialog.querySelector('form').onsubmit=async e=>{
  e.preventDefault()
  const form=e.currentTarget,save=form.querySelector('.primary')
  save.disabled=true
  try{await submit(Object.fromEntries(new FormData(form)),form);dialog.close()}
  catch(err){form.querySelector('[role=alert]').textContent=err.message;save.disabled=false}
 }
 dialog.showModal()
}
function confirmAction(label,details,action){modal(label,`<p>${esc(details)}</p>`,label,action)}
function download(name,data){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function share(data){
 const u=new URL(location.href);u.search='';u.hash='share/'+data
 modal('Share positioning',`<p>Anyone with this link can view and save a copy. It carries movement, contacts and arrows. Names, team cues, notes and video stay here. For imported games, this link uses key positions. Use Export 3D only for full tracking.</p><textarea aria-label="Play link" readonly rows="3">${esc(u.href)}</textarea><p class="sub">For long plays, some messaging apps may truncate the link.</p>`,'Copy link',async()=>{await navigator.clipboard.writeText(u.href);notify('Play link copied')})
}
const starter={team:'Our team',roster:[...slots],games:[],plays:[],plan:[],reviews:[],profiles:{},version:0}
let state=structuredClone(starter)
function openDB(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('rr-personal-studio',1)
  req.onupgradeneeded=()=>{req.result.createObjectStore('data');req.result.createObjectStore('files')}
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
 })
}
function read(store,key){return new Promise((resolve,reject)=>{
 const req=db.transaction(store).objectStore(store).get(key)
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
})}
let pending=Promise.resolve()
function commit(fn,files=[],remove=[]){
 const write=async()=>{
  if(!db)throw Error('Browser storage unavailable. Enable site storage to save changes.')
  const next=structuredClone(state);fn(next);next.version++
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(['data','files'],'readwrite'),store=tx.objectStore('data')
   let reason
   tx.oncomplete=resolve;tx.onabort=()=>reject(reason||Error('Could not save. Check available browser storage.'))
   const req=store.get('studio')
   req.onsuccess=()=>{
    if((req.result?.version||0)!==state.version){reason=Error('Another tab changed the library. Reload before saving.');tx.abort();return}
    try{
     store.put(next,'studio')
     for(const [k,file] of files)tx.objectStore('files').put(file,k)
     for(const k of remove)tx.objectStore('files').delete(k)
    }catch(err){reason=err;tx.abort()}
   }
  })
  state=next
 }
 const p=pending.then(write);pending=p.catch(()=>{});return p
}
const game=(id,s=state)=>s.games.find(g=>g.id===id)
const playById=(id,s=state)=>s.plays.find(p=>p.id===id)
const studio=designer({notify,share,save(p,done){
 modal('Save play',input('name','Play name',p.title,'required')+(p.id?'<label><select name="copy"><option value="">Update this play</option><option value="1">Save as a copy</option></select></label>':'')+'<p>This browser stores your play and cues.</p>','Save',async v=>{
  const saved={...p,id:v.copy?uid():p.id||uid(),title:v.name.trim()||'New play'}
  await commit(s=>{s.plays=s.plays.filter(a=>a.id!==saved.id);s.plays.unshift(saved)})
  Object.assign(p,saved);done();route='#edit/'+saved.id;history.replaceState(null,'',route);notify('Saved to Playbook')
 })
}})
$('settings').onclick=()=>{studio.stop();settings()}
const drill=l=>plays[l.kind]
const matchData=await (await fetch('./match.json')).json()
matchData.forEach((m,i)=>initialize(m,i+1))
const sample=example(matchData[10])
function playTile(p,url,tag,extra=''){
 const s=p.steps.at(-1)
 return `<article class="panel tile">${poster(s.xy,{prev:p.steps[0].xy,ball:ballAt(s),ink:s.ink})}<div class="pad tile grow"><div class="kicker">${esc(tag)} · ${p.steps.length} steps</div><h2>${esc(p.title)}</h2><div class="row">${link(url,'Open play','primary')}${extra}</div></div></article>`
}
const createPlay=()=>link('#new/3','+ Create custom play','primary')
function getTemplate(i){
 if(i<4)return template(types[i])
 const p=template(types[[1,0,2][i-4]])
 p.title=types[i]
 if(i===6){
  const receive=p.steps[1]
  receive.xy[3]=[5.5,2.6];receive.xy[4]=[6.7,1.35];receive.p=3
  receive.cue='Left back calls early. Middle back shifts behind to cover a deflection.'
 }else{
  const mirror=[2,1,0,5,4,3,8,7,6,11,10,9]
  for(const step of p.steps){
   step.xy=mirror.map(j=>[step.xy[j][0],-step.xy[j][1]])
   if(step.p>=0)step.p=mirror[step.p]
   step.cue=step.cue.replace('Left back','Right back')
  }
 }
 return p
}
const templates=(all=false)=>types.map((s,i)=>i===3||(!all&&i>2)?'':playTile(getTemplate(i),'#new/'+i,'Template')).join('')
const read11='<div class="take"><b>What happened</b><p>The serve appeared to pass just above left front and dropped between two deeper receivers. The camera can’t confirm who called it or whether anyone’s view was blocked.</p></div><div class="take"><b>Solution</b><p>One option is for left front to call “Deep!” and step diagonally toward the net. Left back calls “Mine!” and moves across to pass. Right back covers behind.</p></div>'
function reviewLink(n,l,from='clip'){
 const params=new URLSearchParams({clip:n,frame:l?.a??0,from:'practice',section:from})
 if(l)params.set('lesson',l.id)
 return './?'+params
}
function practiceCard(n){
 const moments=lessons.filter(l=>l.clip===n)
 const partial=!moments.length
 return `<article id="practice-${n}" class="panel tile pad practice"><span class="kicker">Clip ${num(n)} · ${partial?'Partial clip':esc(drill(moments[0]).category)}</span>${partial?
 `<h3>${esc(clips[n-1][1].split(' · ').at(-1))}</h3><p>${esc(clips[n-1][2])}</p><div class="row">${link(reviewLink(n),'Review')}</div>`:
 moments.map((l,j)=>`<section class="tile grow"><h3>${esc(l.title)}</h3><p>${esc(drill(l).drill)}</p><div class="row">${link(reviewLink(n,l),'Review')+btn('drill/'+l.id,'+ Practice','primary')}</div></section>`).join('')}</article>`
}
function home(){
 let saved
 try{saved=JSON.parse(localStorage.getItem('rally-room-public-position-v1'))}catch{}
 const n=Number.isInteger(saved?.clip)&&matchData[saved.clip-1]?saved.clip:1
 const m=matchData[n-1],f=Number.isFinite(saved?.frame)&&saved.frame>=0&&saved.frame<=m.d*rate?saved.frame:0
 const view=at(m,f)
 page.innerHTML=title('Review game','Coaching studio',btn('new','+ New match','primary'))+
 `<div class="panel featured"><div class="pad"><div class="kicker">3D replay · 40 clips</div><h2>Our team<br>vs Black</h2><p>Clip ${num(n)} · ${esc(clips[n-1][1])}</p><div class="row">${link('./',f||n>1?'Resume game':'Start review','white')}${link('#black','Choose a clip')}</div></div>${poster(view.xy,{ball:f>=m.ev[0].f&&f<=m.ev.at(-1).f?view.ball:null})}</div>
 <div class="line"><h2>Match library</h2>${link('#matches','View all →')}</div><div class="grid">${state.games.slice(0,2).map(gameTile).join('')}${builtIn()}</div>
 <div class="line"><h2>Playbook</h2><div class="row">${link('#plays','See more plays →')+createPlay()}</div></div><div class="grid">${templates()}</div>
 <div class="line"><h2>Practice Plan</h2>${link('#training/clips','View all 40 clips →')}</div><div class="grid">${[1,2,3].map(practiceCard).join('')}</div>
 <p class="sub">Studio saves on this browser. Keep your original clips and export a data backup before switching devices or clearing site data.</p>`
}
function builtIn(){
 return `<article class="panel pad tile"><span class="kicker">3D reconstruction · 40 rallies</span><h2>Our team vs Black</h2><p>${lessons.length} coaching moments · Position estimates from a single view</p><div class="row">${link('./','Resume ↗','primary')}${link('#black','Match details')}</div></article>`
}
const score=g=>{
 const won=g.clips.filter(c=>c.outcome===1).length,lost=g.clips.filter(c=>c.outcome===2).length
 return won+' won · '+lost+' lost · '+(g.clips.length-won-lost)+' unscored'
}
function gameTile(g){
 return `<article class="panel pad tile"><span class="kicker">${esc([g.date,g.season].filter(Boolean).join(' · '))}</span><h2>vs ${esc(g.opponent)}</h2><div>${esc(g.event)}</div><p>${g.clips.length} clips · ${score(g)}</p><div class="row">${link('#game/'+g.id,'Open match','primary')+btn('add/'+g.id,'+ Clips')}</div></article>`
}
function matches(){
 page.innerHTML=title('Match library',state.team,btn('new','+ New match','primary')+btn('backup','Export data')+btn('restore','Import data'))+
 `<div class="line"><input id="search" aria-label="Find matches" placeholder="Team, event or date" value="${esc(search)}"><select id="season" aria-label="Season"><option value="">All seasons</option>${[...new Set(state.games.map(g=>g.season).filter(Boolean))].map(a=>`<option ${a===filter?'selected':''}>${esc(a)}</option>`).join('')}</select></div><div class="grid" id="results"></div>
 <p class="sub">Videos stay in this browser on this device. Other people using this browser profile can access them. Export includes private notes and roster information. Video files are excluded. Keep your originals.</p>`
 function find(){
  const q=search.toLowerCase().trim()
  $('results').innerHTML=state.games.filter(g=>(!filter||filter===g.season)&&[g.opponent,g.event,g.date,g.season].join(' ').toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date)).map(gameTile).join('')+(!filter&&'our team vs black'.includes(q)?builtIn():'')||'<p>No matching games.</p>'
 }
 $('search').oninput=e=>{search=e.target.value;find()};$('season').onchange=e=>{filter=e.target.value;find()};find()
}
function playbook(){
 const s=sample.steps[2]
 page.innerHTML=title('Playbook','Positioning & movement',createPlay())+
 `<h2>Templates</h2><div class="grid">${templates(true)}</div>
 <div class="line"><h2>Game example</h2></div>
 <div class="panel featured"><div class="pad"><div class="kicker">Clip 11 · Our team vs Black</div><h2>Clear the passing lane</h2>${read11}<div class="row">${link('#example','Compare plays','white')+link('./?clip=11&frame=42','Watch rally ↗')}</div></div>${poster(s.xy,{prev:sample.steps[0].xy,sel:0,ball:s.ball,ink:[[[4,1.5],[3,2.3]],[[6.6,3.7],[6.15,2.75]]]})}</div>`+
 (state.plays.length?`<div class="line"><h2>Saved plays</h2></div><div class="grid">${state.plays.map(p=>playTile(p,'#edit/'+p.id,'Saved',btn('practice/'+p.id,'+ Practice')+btn('deletePlay/'+p.id,'Delete'))).join('')}</div>`:'')
}
function black(){
 const heat=matchData.flatMap(m=>{const e=m.ev.at(-1);return e.q[1]<.2&&Math.abs(e.q[0])<9&&Math.abs(e.q[2])<4.5?[[e.q[0],e.q[2]]]:[]})
 const topics=[...new Set(lessons.map(l=>drill(l).category))]
 page.innerHTML=title('Our team vs Black','40 reconstructed rallies',link('#matches','All matches')+link('./','Resume ↗','primary'))+
 `<div class="columns"><div><div class="row"><input type="search" placeholder="Find a rally" aria-label="Rally search" id="query"><select id="category" aria-label="Topic">${opts(['All topics',...topics])}</select></div><br><div id="rows" class="list"></div></div>
 <aside class="panel pad"><h2>Landing map</h2>${poster([],{heat})}<p>${heat.length} estimated floor finishes. Brighter cells contain more landings. Includes both teams, with out-of-court finishes omitted from the grid.</p><h3>Rally outcomes</h3><p>${clips.filter(c=>c[0]==='H').length} likely won · ${clips.filter(c=>c[0]==='A').length} likely lost · ${clips.filter(c=>c[0]==='?').length} uncertain</p><p class="sub">These clips may omit points. This is a review tally.</p></aside></div>`
 function find(){
  const q=$('query').value.toLowerCase(),cat=topics[+$('category').value-1]
  $('rows').innerHTML=clips.map(([out,name,desc],i)=>{
   const n=i+1,l=lessonFor(n)
   if(cat&&(!l||drill(l).category!==cat)||![num(n),name,desc,l?.title].join(' ').toLowerCase().includes(q))return ''
   return row(num(n),name,l?.title||({H:'Likely won',A:'Likely lost'}[out]||'Uncertain'),link('./?clip='+n+'&frame='+(l?.a||0),'Replay')+link('#rally/'+n+'/'+(l?.a||0),'Design')+(l?btn('drill/'+l.id,'+ Drill'):''))
  }).join('')||'<p>No rallies match this filter.</p>'
 }
 $('query').oninput=$('category').onchange=find;find()
}
const topics=['General','Serve receive','Communication','Spacing','Coverage','Recovery','Attack','Serve','Block']
const scores=['Unscored','Won','Lost']
function gameForm(g){
 modal(g?'Edit match':'New match',input('opponent','Opponent',g?.opponent,'required')+`<div class="pair">${input('date','Match date',g?.date||date(),'type="date" required')}${input('season','Season',g?.season||date().slice(0,4))}</div>`+input('event','Tournament or event',g?.event)+`<label>Starting rotation<select name="rotation">${opts(['Unknown','1','2','3','4','5','6'],g?.rotation)}</select></label>`,g?'Save changes':'Create match',async v=>{
  const id=g?.id||uid()
  const info={...v,rotation:+v.rotation}
  if(!v.opponent.trim())throw Error('Enter the opponent.')
  await commit(s=>{if(g)Object.assign(game(id,s),info);else s.games.unshift({...info,id,clips:[],lineup:[...s.roster]})})
  nav('#game/'+id)
 })
}
function addFiles(g,c){
 modal(c?'Attach original':'Add clips',`<p>Choose video files from this device. They stay in this browser and are never sent for analysis. Keep your originals.</p>
 <label>Video files<input name="files" type="file" accept="video/*" ${c?'':'multiple'} required></label>
 ${c?'':input('set','Set number',g.clips.at(-1)?.set||1,'type="number" min="1" max="99" required')}<p class="sub">${c?'Choose the original file for '+esc(c.name):'Clips are sorted by filename within this batch. Use one clip per rally to track outcomes.'}</p>`,'Save on device',async(v,form)=>{
  const files=Array.from(form.elements.files.files).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}))
  if(files.some(f=>!f.size||!f.type.startsWith('video/')))throw Error('Choose playable video files.')
  const space=await navigator.storage?.estimate?.()
  if(space&&files.reduce((n,f)=>n+f.size,0)>space.quota-space.usage)throw Error('Not enough browser storage. Add fewer clips.')
  const added=files.map(file=>({id:c?.id||uid(),name:file.name.slice(0,180),set:+v.set,outcome:0,marks:[],attached:true}))
  await commit(s=>{
   const a=game(g.id,s)
   if(c)a.clips.find(k=>k.id===c.id).attached=true
   else a.clips.push(...added)
  },added.map((a,j)=>[a.id,files[j]]))
  render();notify('Saved on this device')
 })
}
function gamePage(g){
 const sets=[...new Set(g.clips.map(c=>c.set))].sort((a,b)=>a-b)
 page.innerHTML=link('#matches','‹ Matches')+title('vs '+g.opponent,[g.date,g.season,g.event].filter(Boolean).join(' · '),btn('add/'+g.id,'+ Add clips','primary')+btn('analysis/'+g.id,'Import 3D')+(g.clips.some(c=>c.track)?btn('coach/'+g.id,'Export 3D only'):'')+btn('editGame/'+g.id,'Edit match'))+
 `<div class="columns"><div>${sets.map(set=>`<h2>Set ${set}</h2><div class="list">${g.clips.filter(c=>c.set===set).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true})).map((c,i)=>row(num(i+1),c.name,[scores[c.outcome],c.marks.length+' markers',c.attached?'Video on device':'Needs original'].join(' · '),link('#clip/'+g.id+'/'+c.id,'Review')+(c.track?link('#tracked/'+g.id+'/'+c.id,'3D','primary'):''))).join('')}</div><br>`).join('')||'<article class="panel pad"><h2>Ready for the first set</h2><p>Add one or more clips. Tag moments, record outcomes and attach a practice play to a coaching note.</p></article>'}</div>
 <aside class="panel pad"><div class="kicker">Review tally</div><h2>${g.clips.length} clips</h2><p>${score(g)}</p><hr><h3>Starting six · ${g.rotation?'Rotation '+g.rotation:'Rotation unknown'}</h3>${g.lineup.map((n,i)=>`<p>${codes[i]} &nbsp; ${esc(n)}</p>`).join('')}${btn('lineup/'+g.id,'Edit lineup')}<hr><p>For a video breakdown, send the clips separately in your own chat. A review list contains filenames, markers and notes only.</p><div class="row">${btn('reviewList/'+g.id,'Export review list')+btn('deleteGame/'+g.id,'Delete match')}</div></aside></div>`
}
async function clipPage(g,c){
 const id=g.id+'/'+c.id
 const file=c.attached?await read('files',c.id):null
 if(location.hash!=='#clip/'+id)return
 page.innerHTML=link('#game/'+g.id,'‹ Match')+title(c.name,'Set '+c.set+' · vs '+g.opponent,btn('editClip/'+id,'Edit clip')+btn('deleteClip/'+id,'Remove'))+
 `<div class="columns"><div><div class="panel">${file?'<video id="media" controls playsinline preload="metadata"></video>':'<div class="pad"><h3>Attach your original video</h3><p>Video files are excluded from data backups.</p>'+btn('attach/'+id,'Choose original')+'</div>'}
 <div class="row bar">${btn('mark/'+id,'+ Mark moment','primary')}<select id="rate" aria-label="Playback speed"><option value="1">1×</option><option value=".5">½×</option><option value=".25">¼×</option></select><select id="outcome" aria-label="Outcome">${opts(scores,c.outcome)}</select></div></div>
 <p>Personal review · Video stays on this device. Mark a moment to add a coaching cue or link a saved play.</p></div>
 <div><h2>Rally notes</h2><div class="list" id="markers"></div></div></div>`
 if(file){
  url=URL.createObjectURL(file);const video=$('media');video.src=url
  video.onerror=()=>notify('Unsupported video. Try an MP4 with H.264 video.')
  video.onloadedmetadata=()=>{if(currentMark>0)video.currentTime=currentMark;currentMark=0}
  $('rate').onchange=e=>video.playbackRate=+e.target.value
 }else $('rate').disabled=true
 $('outcome').onchange=async e=>{
  const v=+e.target.value
  try{await commit(s=>game(g.id,s).clips.find(t=>t.id===c.id).outcome=v);notify('Result saved')}catch(err){notify(err.message)}
 }
 $('markers').innerHTML=c.marks.map((m,i)=>row(m.at.toFixed(1)+'s',topics[m.topic]+' · '+(m.pos?g.lineup[m.pos-1]:'Team'),m.note,(file?btn('jump/'+m.at,'View'):'')+(playById(m.play)?link('#edit/'+m.play,'Play'):'')+btn('unmark/'+id+'/'+i,'Remove'))).join('')||'<p>No markers yet.</p>'
}
function mark(g,c){
 const v=$('media');v?.pause()
 const t=v?.currentTime||0
 modal('Mark moment',input('at','Seconds',t.toFixed(2),'type="number" step=".01" min="0" max="86400" required')+`<div class="pair"><label>Focus<select name="topic">${opts(topics)}</select></label><label>Who<select name="pos">${opts(['Team',...g.lineup])}</select></label></div>
 <label>What to do next<textarea name="note" maxlength="1000" rows="3" required></textarea></label><label>Attach a play<select name="play"><option value="">None</option>${state.plays.map(p=>`<option value="${p.id}">${esc(p.title)}</option>`).join('')}</select></label>`,'Save note',async a=>{
  await commit(s=>{const marks=game(g.id,s).clips.find(k=>k.id===c.id).marks
   marks.push({note:a.note,at:+a.at,topic:+a.topic,pos:+a.pos,play:a.play});marks.sort((x,y)=>x.at-y.at)})
  currentMark=+a.at;render()
 })
}
let rotation=0,focus=0
function rotateBoard(){
 const next=[1,2,5,0,3,4],xy=template('Blank court').steps[0].xy
 let ids=[0,1,2,3,4,5]
 for(let r=0;r<rotation;r++)ids=ids.map(j=>next[j])
 const name=state.roster[focus],from=ids[focus],to=next[from]
 $('roll').innerHTML=`<div class="kicker">Rotation trainer</div><h2>Rotation ${rotation+1} of 6</h2><div class="row">${btn('rotate/-1','Previous')+btn('rotate/1','Rotate clockwise')}</div>
 ${poster(xy,{sel:from,names:xy.map((_,j)=>j<6?String(ids.indexOf(j)+1):'·'),ink:[[xy[from],xy[to]]]})}
 <label>Follow player<select id="rotateFocus">${opts(state.roster.map((v,i)=>(i+1)+' · '+v),focus)}</select></label><p><b>${esc(name)}</b> moves from ${slots[from].toLowerCase()} to ${slots[to].toLowerCase()} on the next rotation.</p><p class="sub">Numbers identify the starting six in lineup order. The team on the right rotates when it wins back the serve. The player moving to right back serves next.</p>`
 $('rotateFocus').onchange=e=>{focus=+e.target.value;rotateBoard()}
}
function team(){
 const all=state.games.flatMap(g=>g.clips.flatMap(c=>c.marks.map(m=>({g,c,m}))))
 page.innerHTML=title(state.team,'Team & progress',btn('roster','Edit team','primary'))+
 `<div class="columns"><div><h2>Starting positions</h2><div class="list">${state.roster.map((n,i)=>row(codes[i],n,slots[i],btn('profile/'+i,'Details'))).join('')}</div><p>New matches start with this lineup. Each game keeps its own copy. Position labels in the public replays stay anonymous.</p></div>
 <aside class="panel pad"><h2>Tagged moments</h2><p>${all.length} markers from ${state.games.length} saved matches. Counts reflect manual tags only.</p>${topics.map((name,i)=>{const a=all.filter(x=>x.m.topic===i);return a.length?`<details><summary>${name} · ${a.length}</summary>${a.map(({g,c,m})=>`<p>${link('#clip/'+g.id+'/'+c.id,g.opponent+' · '+m.at+'s')} ${esc(m.note)}</p>`).join('')}</details>`:''}).join('')}</aside></div>
 <div id="roll" class="panel pad"></div><div class="line"><h2>Match trends</h2></div><div class="list">${state.games.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(g=>row(g.clips.length,g.date+' · '+g.opponent,score(g),link('#game/'+g.id,'Match'))).join('')||'<p>Add a match and record outcomes to compare results.</p>'}</div>`
}
function training(){
 page.innerHTML=title('Practice plan',state.plan.reduce((s,r)=>s+r.minutes,0)+' min · '+state.plan.filter(r=>r.done).length+' completed',link('#training/clips','All clips ↓')+btn('custom','+ Activity','primary')+btn('print','Print plan'))+
 `<div class="list">${state.plan.map((r,i)=>{
 const lesson=lessons[r.lesson],p=playById(r.play)
 return row(r.minutes+'m',r.title,r.cue,btn('done/'+i,r.done?'✓ Done':'Mark done',r.done?'primary':'')+(p?link('#edit/'+p.id,'Open play'):lesson?link(reviewLink(lesson.clip,lesson,'plan'),'Clip '+lesson.clip):'')+btn('up/'+i,'Move up')+btn('drop/'+i,'Remove'))
 }).join('')||'<p>Pick a drill below or add a saved play from the Playbook.</p>'}</div>
 <div class="line" id="clipList"><h2>Practice Plan · All ${clips.length} clips</h2>${link('#training','↑ My plan')}</div><div class="grid">${clips.map((_,j)=>practiceCard(j+1)).join('')}</div>`

}
function addDrill(l,p){
 modal('Practice activity',input('title','Activity',l?.title||p?.title,'required')+input('minutes','Minutes',10,'type="number" min="1" max="180" required')+`<label>Coaching cue<textarea name="cue" rows="4" maxlength="1000">${esc(l?drill(l).drill:p?.steps.find(s=>s.cue)?.cue)}</textarea></label>`,'Add to practice',async a=>{
  await commit(s=>s.plan.push({...a,lesson:l?.id,play:p?.id,minutes:+a.minutes,done:false}))
  nav('#training')
 })
}

function check(ok){if(!ok)throw Error('Invalid or unsupported file. Check the format and try again.')}
const index=(i,n)=>Number.isInteger(i)&&i>=0&&i<n,validId=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v)
const text=(s,m=1200)=>typeof s==='string'&&s.length<=m
function tracking(m){
 check(Number.isFinite(m.d)&&m.d>0&&m.d<=110&&Array.isArray(m.ev)&&m.ev.length>0&&m.ev.length<=45&&Array.isArray(m.tracks)&&m.tracks.length>0&&m.tracks.length<=700)
 let t=-1
 const vec=(p,n,bound)=>Array.isArray(p)&&p.length===n&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=bound)
 const ev=m.ev.map(e=>{
  check(Number.isFinite(e.f)&&e.f>t&&e.f>=0&&e.f<=m.d*rate+1&&index(e.p+1,13)&&text(e.k,1)&&/^[a-zA-Z]$/.test(e.k)&&vec(e.q,3,19)&&(e.p===-1&&e.aim==null||vec(e.aim,2,2)));t=e.f
  return {f:e.f,p:e.p,k:e.k,q:e.q,aim:e.aim}
 })
 for(const r of m.tracks)check(Array.isArray(r)&&r.length===12&&r.every(p=>vec(p,3,14)&&[0,1].includes(p[2])&&Math.abs(p[1])<=10))
 return {ev,d:m.d,tracks:m.tracks}
}
function validateBackup(raw){
 check(raw.format==='rally-room-studio-1')
 const s=raw.library,roster=v=>Array.isArray(v)&&v.length===6&&v.every(n=>text(n,100))
 check(roster(s.roster)&&text(s.team,100)&&Array.isArray(s.games)&&Array.isArray(s.plays)&&Array.isArray(s.plan))
 const ids=new Set()
 function unique(id){check(validId(id)&&!ids.has(id));ids.add(id)}
 for(const p of s.plays){
  if(p.localClip)check(validId(p.localClip))
  unique(p.id);check(text(p.title,100))
  const data=unpack(pack(p))
  data.steps.forEach((r,i)=>{
   const q=p.steps[i];check(text(q.cue,320)&&q.jobs&&typeof q.jobs==='object')
   r.cue=q.cue
   for(let j=0;j<12;j++)if(q.jobs[j]){check(text(q.jobs[j],250));r.jobs[j]=q.jobs[j]}
  })
  p.steps=data.steps;p.source=data.source
 }
 for(const g of s.games){
  unique(g.id);check(roster(g.lineup)&&[g.date,g.event,g.season,g.opponent].every(t=>text(t,120))&&index(g.rotation,7)&&Array.isArray(g.clips))
  for(const c of g.clips){
   unique(c.id);check(text(c.name,180)&&index(c.set-1,99)&&index(c.outcome,3)&&Array.isArray(c.marks))
   c.attached=false
   if(c.track)c.track=tracking(c.track)
   for(const m of c.marks)check(Number.isFinite(m.at)&&m.at>=0&&index(m.topic,topics.length)&&index(m.pos,7)&&text(m.note)&&(!m.play||validId(m.play)))
  }
 }
 for(const a of s.plan)check(text(a.title,100)&&text(a.cue)&&index(a.minutes-1,180)&&(!a.play||validId(a.play))&&(a.lesson===undefined||index(a.lesson,lessons.length)))
 for(const n of Object.values(s.profiles||{}))check(text(n,1500))
 return s
}
async function jsonFile(file){
 if(!file||!file.size||file.size>32000000)throw Error('Choose a JSON file under 32 MB.')
 return JSON.parse(await file.text())
}
function restore(){
 modal('Import library','<p>Import a Rally Room data backup. This adds missing games and plays. Existing items with the same ID stay unchanged. An empty library also restores the team and practice plan. Reattach videos from this device.</p><label>Backup<input name="data" type="file" accept=".json" required></label>','Import',async v=>{
  const incoming=validateBackup(await jsonFile(v.data))
  await commit(s=>{
   if(!s.games.length&&!s.plays.length&&!s.plan.length&&!s.version){
    s.team=incoming.team;s.plan=incoming.plan;s.roster=incoming.roster;s.profiles=incoming.profiles||{}
   }
   s.games.push(...incoming.games.filter(g=>!game(g.id,s)));s.plays.push(...incoming.plays.filter(p=>!playById(p.id,s)))
  })
  render();notify('Library imported')
 })
}
function importTracks(g){
 modal('Import 3D analysis',`<p>Choose a Rally Room tracking file prepared from your footage. Each rally attaches to the matching clip by exact filename and set. Missing clips get a new 3D-only entry. Existing tracks stay unchanged.</p><label>Analysis JSON<input type="file" name="data" accept=".json" required></label><p class="sub">This imports estimates. It does not analyze video.</p>`,'Import analysis',async v=>{
  const raw=await jsonFile(v.data)
  check(raw.format==='rally-room-tracks-1'&&Array.isArray(raw.rallies)&&raw.rallies.length>0&&raw.rallies.length<=500)
  await commit(s=>{
   const list=game(g.id,s).clips
   for(const r of raw.rallies){
    check(text(r.name,180)&&r.name&&index(r.set-1,99))
    const hit=list.filter(c=>c.name===r.name&&c.set===r.set)
    if(hit.length>1||hit[0]?.track)throw Error('Duplicate clip or existing analysis for '+r.name+'. Rename it or omit it from the import.')
    const clip=hit[0]||{id:uid(),name:r.name,set:r.set,outcome:0,marks:[],attached:false}
    clip.track=tracking(r)
    if(!hit.length)list.push(clip)
   }
  })
  render();notify('Imported '+raw.rallies.length+' rallies')
 })
}
function nav(hash){if(location.hash===hash)render();else location.hash=hash}
page.onclick=async e=>{
 const button=e.target.closest('[data-action]');if(!button)return
 const [action,id,cid,ix]=button.dataset.action.split('/')
 const g=game(id),c=g?.clips.find(v=>v.id===cid)
 try{
  switch(action){
   case 'rotate':rotation=(rotation+Number(id)+6)%6;return rotateBoard()
   case 'new':return gameForm()
   case 'editGame':return gameForm(g)
   case 'add':return addFiles(g)
   case 'attach':return addFiles(g,c)
   case 'analysis':return importTracks(g)
   case 'coach':{
    const rallies=g.clips.filter(c=>c.track).map((c,i)=>({name:'Rally '+num(i+1),set:c.set,...tracking(c.track)}))
    return modal('3D only',`<p>Share ${rallies.length} tracked rallies. Includes set numbers, anonymous court positions, and estimated ball events. Video, dates, filenames, roster and notes are excluded.</p><p>The coach can create a match and choose Import 3D to open this file.</p>`,'Download',()=>download('Rally-Room-3D.json',{format:'rally-room-tracks-1',rallies}))
   }
   case 'mark':return mark(g,c)
   case 'jump':$('media').pause();$('media').currentTime=+id;return
   case 'unmark':return confirmAction('Remove marker','Remove this local note?',async()=>{
    await commit(s=>game(id,s).clips.find(k=>k.id===cid).marks.splice(+ix,1));render()
   })
   case 'editClip':return modal('Edit clip',input('name','Filename',c.name,'required')+input('set','Set',c.set,'type="number" min="1" max="99" required'),'Save',async v=>{
    await commit(s=>Object.assign(game(id,s).clips.find(k=>k.id===cid),{name:v.name,set:+v.set}));render()
   })
   case 'deleteClip':return confirmAction('Remove clip','Remove this browser copy and its markers? Your original file stays on your device.',async()=>{
    await commit(s=>{const a=game(id,s);a.clips=a.clips.filter(k=>k.id!==cid)},[],[cid]);nav('#game/'+id)
   })
   case 'deleteGame':return confirmAction('Delete match','Remove this match, local copies of the clips and all its notes from Studio?',async()=>{
    await commit(s=>s.games=s.games.filter(k=>k.id!==id),[],g.clips.map(x=>x.id));nav('#matches')
   })
   case 'deletePlay':return confirmAction('Delete play','Remove this saved play? Links in local practice activities and notes will be removed.',async()=>{
    await commit(s=>{s.plays=s.plays.filter(p=>p.id!==id);for(const a of s.plan)if(a.play===id)delete a.play;for(const g of s.games)for(const c of g.clips)for(const m of c.marks)if(m.play===id)delete m.play});render()
   })
   case 'lineup':
   case 'roster':return modal(g?'Match lineup':'Team settings',(g?'':input('team','Team name',state.team,'required'))+`<div class="pair">${(g?.lineup||state.roster).map((v,j)=>input('p'+j,slots[j],v,'required')).join('')}</div><p>These labels stay local and are included in personal backups.</p>`,'Save',async v=>{
    await commit(s=>{const names=slots.map((n,j)=>v['p'+j].trim()||n);if(g)game(id,s).lineup=names;else {s.roster=names;s.team=v.team}});render()
   })
   case 'profile':{
    const name=state.roster[+id],key='position-'+id+'-'+name
    const notes=state.games.flatMap(g=>g.clips.flatMap(c=>c.marks.filter(m=>m.pos&&g.lineup[m.pos-1]===name).map(m=>`<p>${esc(g.opponent)} · ${esc(c.name)} · ${m.at}s<br>${esc(m.note)}</p>`)))
    return modal(name,`<p>${slots[+id]} · ${notes.length} markers matching this lineup label</p><label>Development notes<textarea name="notes" rows="4" maxlength="1500">${esc(state.profiles[key])}</textarea></label>${notes.join('')}`,'Save notes',async v=>commit(s=>s.profiles[key]=v.notes))
   }
   case 'backup':return download('Rally-Room-'+date()+'.json',{format:'rally-room-studio-1',library:state})
   case 'restore':return restore()
   case 'reviewList':return download('Review-list.json',{opponent:g.opponent,date:g.date,clips:g.clips.map(({name,set,outcome,marks})=>({name,set,outcome:scores[outcome],markers:marks.map(m=>({seconds:m.at,topic:topics[m.topic],position:slots[m.pos-1]||'Team',note:m.note}))}))})
   case 'drill':return addDrill(lessons[+id])
   case 'practice':return addDrill(null,playById(id))
   case 'custom':return addDrill()
   case 'print':return window.print()
   case 'drop':case 'up':case 'done':
    await commit(s=>{
     const i=+id,a=s.plan
     if(action==='drop')a.splice(i,1)
     if(action==='done')a[i].done=!a[i].done
     if(action==='up'&&i>0)[a[i],a[i-1]]=[a[i-1],a[i]]
    });return render()
  }
 }catch(err){notify(err.message)}
}
function render(){
 if(url){$('media')?.pause();URL.revokeObjectURL(url);url=null}
 studio.stop()
 const [tab,id,f]=location.hash.slice(1).split('/')
 const editing=['example','edit','new','rally','share','tracked'].includes(tab)
 page.hidden=editing;$('editor').hidden=!editing
 active=editing?'plays':['game','clip','black'].includes(tab)?'matches':tab||'home'
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.hash==='#'+active))
 try{
  if(editing){
   const external=tab==='tracked'?game(id)?.clips.find(c=>c.id===f):null
   let original,p,start=0
   if(external?.track){
    original=structuredClone(external.track);initialize(original,0);original.roleOrder=Array.from({length:12},(_,i)=>i)
    p=rallyPlay(original,0,0);p.localClip=external.id;p.title='Imported rally · Coaching version'
   }else if(tab==='example'){p=sample;start=2}
   else if(tab==='share')p=unpack(id)
   else if(tab==='edit')p=playById(id)
   else if(tab==='new'&&index(+id,types.length))p=getTemplate(+id)
   else if(tab==='rally'&&index(+id-1,40)){
    p=rallyPlay(matchData[+id-1],+id,+f);start=stepAt(p,Math.max(0,+f||0)/rate)
   }
   check(p)
   if(!original&&p.localClip){
    const sourceClip=state.games.flatMap(g=>g.clips).find(c=>c.id===p.localClip)
    if(sourceClip?.track){
     original=structuredClone(sourceClip.track);initialize(original,0);original.roleOrder=Array.from({length:12},(_,i)=>i)
    }
   }
   $('explain').hidden=tab!=='example'
   $('explain').innerHTML=tab==='example'?read11:''
   $('boardLabel').textContent=original||p.source?'Solution':'Play design'
   studio.open(p,original||matchData[p.source-1],start,tab==='share'||tab==='tracked')
  }else if(tab==='matches')matches()
  else if(tab==='game')gamePage(game(id))
  else if(tab==='clip')clipPage(game(id),game(id).clips.find(c=>c.id===f)).catch(err=>notify(err.message))
  else if(tab==='plays')playbook()
  else if(tab==='training'){
   training()
   const target=id==='clips'?$('clipList'):index(+id-1,clips.length)?$('practice-'+id):null
   if(target){target.classList.add('returned');target.scrollIntoView({block:'start'})}
  }
  else if(tab==='black')black()
  else if(tab==='team'){team();rotateBoard()}
  else home()
 }catch(e){page.hidden=false;$('editor').hidden=true;page.innerHTML='<h2>Unable to open this item</h2><p>It may be saved in another browser, or the link may be incomplete.</p>'+link('#home','Studio');console.error(e)}
}
function unsaved(){return !$('editor').hidden&&studio.changed}
window.addEventListener('beforeunload',e=>{if(unsaved()){e.preventDefault();e.returnValue=true}})
window.addEventListener('hashchange',()=>{
 if(unsaved()&&!confirm('Leave without saving your play changes?')){history.replaceState(null,'',route||'#home');return}
 route=location.hash;window.scrollTo(0,0);render()
})
try{db=await openDB();state=await read('data','studio')||state}catch{notify('Browser storage disabled. Saving is unavailable.')}
route=location.hash;render()

window.addEventListener('pageshow',e=>{if(e.persisted&&active==='home')home()})
