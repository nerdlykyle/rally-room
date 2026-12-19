import {label,side} from './training.js'
import {rate} from './model.js'
const key='rallyroom-public-notebook'
const tags=['First step','Spacing','Shadow & cover','Recovery','Communication','Keep doing','Practice','Other']
const $=id=>document.getElementById(id)
const clean=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const options=items=>items.map(([k,v])=>'<option value="'+k+'">'+clean(v)+'</option>').join('')
const who=n=>n.j===-1?'Team':side(n.j)+' · '+label(n.i,n.j)
const when=n=>'Clip '+String(n.i).padStart(2,'0')+' · '+(n.f/rate).toFixed(2)+' s'
const valid=n=>n&&Number.isInteger(n.i)&&n.i>0&&n.i<=40&&Number.isInteger(n.j)&&n.j>=-1&&n.j<12&&Number.isInteger(n.f)&&n.f>=0&&n.f<=5000&&tags.includes(n.tag)&&typeof n.text==='string'&&n.text.trim().length&&n.text.length<=600
function read(){
 const arr=JSON.parse(localStorage.getItem(key)||'[]')
 return arr.filter(n=>valid(n)&&typeof n.id==='string')
}
function link(n){
 const url=new URL(location.href)
 url.search='';url.hash=''
 const q=url.searchParams;q.set('clip',n.i);q.set('frame',n.f)
 if(n.j===-1){q.set('team','1');if(n.review)q.set('review','1');if(n.lesson!==undefined)q.set('lesson',n.lesson)}
 else q.set('player',n.j)
 if(n.speed)q.set('speed',n.speed)
 return url.href
}
async function copy(url,notify,where){
 try{await navigator.clipboard.writeText(url);if(where)where.textContent='Link copied';else notify('Public replay link copied without notes.')}
 catch{$('manualLink').value=url;$('copyDialog').showModal();$('manualLink').select()}
}
export function createNotebook({snapshot,go,toast,playerOptions,pauseReplay}){
 let notes=[],local=true,draft,editing=null,shown=[]
 try{notes=read()}catch{local=false}
 function save(next){
  notes=next
  try{localStorage.setItem(key,JSON.stringify(notes));local=true}catch{local=false}
  update()
 }
 const info=()=>local?'Saved in this browser only. Public replay links never include your notes.':'Browser storage unavailable. Notes last for this session. Print or copy them before leaving.'
 const card=(n,idx,full)=>'<article class="note"><div class="spread"><button data-jump="'+idx+'">'+when(n)+' ↗</button><span>'+clean(n.tag)+'</span></div>'+(full?'<strong>'+who(n)+'</strong>':'')+'<p>'+clean(n.text)+'</p>'+(full?'<div class="noteActions"><button data-edit="'+idx+'">Edit</button><button data-remove="'+idx+'">Delete</button></div>':'')+'</article>'
 function events(el){
  el.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{
   if($('notebook').open)$('notebook').close()
   go(notes[+b.dataset.jump])
  })
 }
 function update(){
  const now=snapshot()
  const list=notes.filter(n=>n.i===now.i&&now.j===n.j)
  $('numNotes').textContent=notes.length||''
  $('noteHeading').textContent=(now.j<0?'Team':'Player')+' notes'+(list.length?' · '+list.length:'')
  $('inlineNotes').innerHTML=(list.length?list.map(n=>card(n,notes.indexOf(n),false)).join(''):'<p class="micro">Pause to save feedback for '+(now.j<0?'the team':who(now))+' at this moment.</p>')
  events($('inlineNotes'))
  $('storageInfo').textContent=info()
 }
 function draw(){
  const filter=$('noteFilter').value,tag=$('tagFilter').value,now=snapshot()
  shown=notes.filter(n=>(filter==='all'||filter==='team'&&n.j===-1||filter==='clip'&&n.i===now.i||filter==='person'&&n.i===now.i&&n.j===now.j)&&(tag==='all'||tag===n.tag))
  const el=$('allNotes')
  el.innerHTML=shown.length?shown.map(n=>card(n,notes.indexOf(n),true)).join(''):'<p class="micro">No saved notes in this view.</p>'
  $('printNotes').disabled=!shown.length
  events(el)
  el.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{const n=notes[+b.dataset.edit];form(n,n.id);$('noteText').focus()})
  el.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{
   if(b.textContent!=='Confirm delete'){b.textContent='Confirm delete';setTimeout(()=>b.textContent='Delete',4000);return}
   let n=notes[+b.dataset.remove]
   if(editing===n.id)form(snapshot())
   save(notes.filter(o=>o!==n));draw()
  })
 }
 function form(n,id=null){
  draft=n;editing=id
  $('noteTo').innerHTML='<option value="-1">Team</option>'+playerOptions(n.i)
  $('noteTo').value=n.j
  $('moment').textContent=when(n)
  $('cancelEdit').hidden=!id
  $('noteText').value=n.text||''
  $('noteKind').value=n.tag||'Other'
  $('saveState').textContent=''
  $('saveNote').textContent=id?'Update note':'Save note'
 }
 function open(shared,quick=false){
  pauseReplay()
  const n=snapshot()
  form(shared||n)
  $('noteFilter').innerHTML=options([['all','All clips'],['team','Team notes'],['clip','Clip '+n.i],...(n.j===-1?[]:[['person',who(n)+' · clip '+n.i]])])
  $('tagFilter').value='all'
  $('storageInfo').textContent=info()
  if(shared)$('saveState').textContent='Shared note · Save to keep a copy'
  draw()
  $('notebook').showModal();$('notebook').scrollTop=0
  if(quick)$('noteText').focus()
 }
 $('noteKind').innerHTML=options(tags.map(t=>[t,t]))
 $('tagFilter').innerHTML=options([['all','All topics'],...tags.map(t=>[t,t])])
 $('tagFilter').onchange=$('noteFilter').onchange=draw
 $('compose').onsubmit=e=>{
  e.preventDefault()
  const n={...draft,j:+$('noteTo').value,tag:$('noteKind').value,text:$('noteText').value.trim(),id:editing||Date.now().toString(36)+Math.random().toString(36).slice(2)}
  if(!valid(n)){$('saveState').textContent='Write a note first.';return}
  save([n,...notes.filter(o=>o.id!==n.id)])
  form(snapshot());$('saveState').textContent=local?'Saved on this browser':'Saved for this session'
  $('noteFilter').value='all';$('tagFilter').value='all'
  draw()
 }
 $('cancelEdit').onclick=()=>form(snapshot())
 $('book').onclick=()=>open()
 $('addNote').onclick=()=>open(null,true)
 $('link').onclick=()=>copy(link(snapshot()),toast)
 $('printNotes').onclick=()=>{
  $('printView').innerHTML='<h1>Rally Room · Coach notebook</h1><p>Opening positions are approximate and specific to each clip.</p>'+shown.map(n=>'<article><h3>'+when(n)+' · '+who(n)+' · '+clean(n.tag)+'</h3><p>'+clean(n.text)+'</p><a href="'+link(n)+'">Open replay</a></article>').join('')
  window.print()
 }
 window.addEventListener('storage',e=>{if(e.key===key){try{notes=read();update();if($('notebook').open)draw()}catch{}}})
 return {update}
}
