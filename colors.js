const defaults=['#7138D2','#FFFFFF','#0B1229']
const valid=s=>/^#[\da-f]{6}$/i.test(s)
const key='rally:public:settings'
let saved={colors:defaults,lite:false}
try{
 const old=JSON.parse(localStorage.getItem(key))
 if(Array.isArray(old?.colors)&&old.colors.length===3&&old.colors.every(valid))saved={colors:old.colors,lite:old.lite===true}
}catch{}
if(new URLSearchParams(location.search).has('lite'))saved.lite=true
const root=document.documentElement
function light(hex){
 const l=hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(n=>n<.04045?n/12.92:((n+.055)/1.055)**2.4)
 return l[0]*.2126+l[1]*.7152+l[2]*.0722>.179
}
function paint(colors){
 const [main,trim,base]=colors
 const vars={main,trim,base,field:light(base)?'color-mix(in srgb,'+base+' 22%,#060b18)':base,
  onmain:light(main)?'#070a15':'#fff',ontrim:light(trim)?'#070a15':'#fff',bright:light(trim)?trim:'#fff'}
 for(const [k,v] of Object.entries(vars))root.style.setProperty('--team-'+k,v)
}
function apply(){
 paint(saved.colors)
 root.dataset.lite=String(saved.lite)
 window.dispatchEvent(new Event('rally-settings'))
}
apply()
const box=document.createElement('dialog')
box.id='prefs'
box.setAttribute('aria-labelledby','prefsTitle')
box.innerHTML=`<form><div class="prefsHead"><h2 id="prefsTitle">Team colors</h2><button type="button" aria-label="Close settings">×</button></div>
<p>Customize Matchday on this browser. The 3D uniforms keep their match colors.</p>
<div class="sample"><span>11</span> Rally Room</div>
${['Primary','Accent','Background'].map((n,i)=>`<div class="swatchRow"><label for="picker${i}">${n}</label><input type="color" id="picker${i}"><input type="text" aria-label="${n} hex" required pattern="#?[a-fA-F0-9]{6}" maxlength="7" spellcheck="false"></div>`).join('')}
<button type="button" id="defaults">Reset team colors</button>
<label class="liteChoice"><input type="checkbox">Use lightweight 3D</label>
<p>Use simpler graphics if the court goes blank. Camera controls and player tracking stay available.</p>
<div class="prefsEnd"><button type="button">Cancel</button><button type="submit">Save settings</button></div></form>`
document.body.append(box)
const form=box.querySelector('form'),lite=box.querySelector('[type=checkbox]')
const rows=[...box.querySelectorAll('.swatchRow')].map(row=>[...row.querySelectorAll('input')])
const read=()=>rows.map(([c])=>c.value.toUpperCase())
function fill(colors){
 rows.forEach(([c,h],i)=>c.value=h.value=colors[i].toUpperCase())
 paint(colors)
}
rows.forEach(([c,h])=>{
 c.oninput=()=>{h.value=c.value.toUpperCase();paint(read())}
 h.oninput=()=>{const v='#'+h.value.replace(/^#/,'');if(valid(v)){c.value=v;paint(read())}}
})
box.querySelector('#defaults').onclick=()=>fill(defaults)
box.querySelectorAll('.prefsHead button,.prefsEnd [type=button]').forEach(b=>b.onclick=()=>box.close())
box.onclose=apply
form.onsubmit=e=>{
 e.preventDefault()
 saved={colors:read(),lite:lite.checked}
 try{localStorage.setItem(key,JSON.stringify(saved))}catch{alert('Settings are active for this visit. Browser storage is unavailable.')}
 const url=new URL(location.href)
 if(url.searchParams.has('lite')){url.searchParams.delete('lite');history.replaceState(null,'',url)}
 box.close()
}
export function settings(){
 fill(saved.colors);lite.checked=saved.lite;box.showModal()
}
