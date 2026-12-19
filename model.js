import * as T from './three.module.min.js'
export const V=(...a)=>new T.Vector3(...a),up=V(0,1,0),clamp=(a,l=0,h=1)=>Math.min(h,Math.max(l,a)),rate=30000/1001
export const smooth=x=>clamp(x)**2*(3-2*clamp(x))
export function foot(m,f,id){
 const t=clamp(f/5,0,m.tracks.length-1), k=Math.floor(t),u=t-k
 const p=n=>m.tracks[clamp(n,0,m.tracks.length-1)][id]
 const a=p(k-1),b=p(k),c=p(k+1),d=p(k+2)
 function at(i){return b[i]+.5*u*(c[i]-a[i]+u*(2*a[i]-5*b[i]+4*c[i]-d[i]+u*(3*(b[i]-c[i])+d[i]-a[i])))}
 return V(at(0),0,at(1))
}
export function flight(m,f){
 const ev=m.ev,a=ev[0],z=ev.at(-1)
 if(f<a.f){
  if(a.p<0)return V(...a.q)
  let fp=foot(m,f,a.p),off=V(...a.q).sub(foot(m,a.f,a.p))
  const t=(a.f-f)/rate,top='Ss'.includes(a.k)
  const spin=m.i===30&&(f>12&&f<53||f>93&&f<137)
  let h=1.03
  if(spin){const r=f<60?(f-12)/41:(f-93)/44;h=.91+7.72*r*(1-r)}
  const dur=top?(m.i===30?1.05:.77):.25
  if(t<dur)h=a.q[1]+(1.04-a.q[1])*t/dur+4.905*t*(dur-t)
  off.y=h;return fp.add(off)
 }
 if(f>=z.f)return V(...z.q)
 let j=ev.findIndex(e=>e.f>f),q=ev[j],p=ev[j-1]
 let dt=(q.f-p.f)/rate,u=(f-p.f)/(q.f-p.f)
 let vec=V(...p.q).lerp(V(...q.q),u+.128*dt*u*(1-u))
 vec.y+=4.9*dt*dt*u*(1-u)*(1+.042*dt*(1-2*u))
 return vec
}
export function velocity(m,f){
 let p=m.ev[0].f,q=m.ev.at(-1).f
 if(f<p||f>=q)return V()
 let v=m.ev.find(e=>e.f>f).f
 return flight(m,Math.min(f+.12,v)).sub(flight(m,f)).multiplyScalar(rate/Math.min(.12,v-f))
}
// Resolve yaw in time order so backwards scrubs and frame steps reproduce the same motion.
function orientations(m,id){
 const keys=m.ev.filter(e=>e.p===id)
 const closest=f=>keys.reduce((best,e)=>!best||Math.abs(e.f-f)<Math.abs(best.f-f)?e:best,null)
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),angles=[],strength=[],base=id<6?Math.PI:0
 let prev=base
 for(let f=0;f<=Math.ceil(m.d*rate)+1;f++){
  let e=closest(f),t=e?(f-e.f)/rate:100,p=foot(m,f,id),b=flight(m,f+2).sub(p).setY(0)
  let w=e===m.ev[0]&&t<0?1:1-smooth((Math.abs(t)-.1)/.37)
  let delta=wrap(Math.atan2(b.z,b.x)-base)
  // Shoulders turn less than the head on a high crossing ball.
  let aim=base+clamp(delta,-1.94,1.94)
  let a=prev+wrap(aim-prev)*(.16+.84*clamp(b.length()/1.8))
  if(w>0)a+=w*wrap(Math.atan2(e.aim[1],e.aim[0])-a)
  angles.push(prev=prev+wrap(a-prev))
  strength.push(w)
 }
 const smoothed=angles.map((v,i)=>{
  let sum=0,wt=0
  for(let k=-10;k<=10;k++){
   let h=clamp(i+k,0,angles.length-1),w=(11-Math.abs(k))*(1+2*strength[h])
   sum+=w*angles[h];wt+=w
  }
  return sum/wt
 })
 for(let i=0;i<angles.length;i++)if(strength[i]===1)smoothed[i]=angles[i]
 // Limit angular velocity on either side of a known contact.
 for(let j=0;j<2;j++){
  for(let i=1;i<angles.length;i++)if(strength[i]<1)smoothed[i]=smoothed[i-1]+clamp(smoothed[i]-smoothed[i-1],-.204,.204)
  for(let i=angles.length-2;i>=0;i--)if(strength[i]<1)smoothed[i]=smoothed[i+1]+clamp(smoothed[i]-smoothed[i+1],-.204,.204)
 }
 return smoothed
}
export function pose(m,f,id){
 const home=id<6,root=foot(m,f,id),b=flight(m,f),motion=foot(m,f+3,id).sub(foot(m,f-3,id)).multiplyScalar(rate/6),speed=motion.length()
 m.facing??=[]
 const angles=m.facing[id]??=orientations(m,id),u=clamp(f,0,angles.length-1),k0=Math.floor(u)
 const angle=angles[k0]+(u-k0)*((angles[k0+1]??angles[k0])-angles[k0])
 let dir=V(Math.cos(angle),0,Math.sin(angle)),serve=m.ev[0]
 let e=m.ev.filter(e=>e.p===id).sort((a,b)=>Math.abs(a.f-f)-Math.abs(b.f-f))[0]
 let t=e?(f-e.f)/rate:100,k=e?.k||'',hit=1-smooth((Math.abs(t)-.045)/.36),swing='sSTt'.includes(k)&&!!k,service=e===serve,prior=service&&t<0,over=swing||k==='H'||k==='h',low=k==='d'||k==='D',under=k==='U'||k==='u',catching=m.i===30&&id===4
 const right=V(-dir.z,0,dir.x)
 const local=(x,y,z)=>root.clone().addScaledVector(right,x).addScaledVector(dir,z).setY(y)
 const step=m.steps[id],n=clamp(f/5,0,step.length-1),idx=Math.floor(n),phase=(step[idx]+(n-idx)*((step[idx+1]??step[idx])-step[idx]))*4.7+id*1.6
 let run=clamp((speed-.13)/2.05),bounce=Math.abs(Math.sin(phase)),react=clamp(1-(b.distanceTo(root)-1)/7)
 let lunge=low?smooth((t+.36)/.34)*(1-smooth((t-.44)/.7)):0
 if(id===1&&[12,25].includes(m.i)||id===2&&m.i===38||id===4&&m.i===8){
  let a=(f-({12:205,25:84,38:172,8:117}[m.i]))/rate;lunge=Math.max(lunge,smooth((a+.34)/.35)*(1-smooth((a-.69)/.72)))
 }
 if((m.i===22&&id===7)||(m.i===6&&id===1)||(m.i===8&&id===0)){
  let dt=(f-({22:533,6:144,8:165}[m.i]))/rate
  if(m.i===22)lunge=smooth((dt+.34)/.35)*(1-smooth((dt-.64)/.84))
 }
 let jump=0
 if(e&&(m.i===10&&id===0||m.i===26&&id===2&&k==='T'||k==='T'||k==='t'||m.i===4&&id===0))jump=Math.max(0,(k==='T'?.184:.115)-4.905*(t-.01)**2)
 let height=.85+.008*Math.sin(f*.16+id)-.066*react+.038*run*bounce
 if(prior)height=.875
 if(e)height+=(clamp(e.q[1]-(over?.97:.31),.6,.902)-height)*hit
 height=height*(1-lunge)+.427*lunge+jump
 let lean=.17+.15*react+.14*run+.34*lunge+(m.i===22&&id===7?.42*lunge:0)
 if(prior)lean=.07
 lean+=((over?.012:under?.17:.22)-lean)*hit
 const hips=local(0,height,0),chest=local(0,height+.451*Math.cos(lean),.451*Math.sin(lean))
 const chin=chest.clone().addScaledVector(dir,.043).addScaledVector(up,.139),head=chin.clone().addScaledVector(up,.094)
 const limbs=[],move=motion.clone().normalize(),stride=Math.min(.27,.078*speed)
 for(let s of [-1,1]){
  let hip=hips.clone().addScaledVector(right,s*.10)
  let wide=.216+.052*react+.04*hit,ankle=local(s*wide,.099+jump, s*.112+.005).addScaledVector(move,s*stride*Math.sin(phase))
  ankle.y+=run*Math.max(0,s*Math.cos(phase))*.154
  if(lunge>0)ankle.lerp(local(.22*s,.102,s>0?.45:-.58),lunge)
  let knee=joint(hip,ankle,.432,.435,dir.clone().addScaledVector(right,.255*s))
  if(lunge&&s<0)knee.lerp(local(-.18,.095,.002),lunge)
  const sh=chest.clone().addScaledVector(right,.173*s)
  let hand=local(s*.286,height+.09+.09*react,chest.distanceTo(hips)*.82+.091+s*run*Math.sin(phase)*.21)
  if(lunge>.05)hand.lerp(local(s*.13,.18,.9),lunge)
  let bend=right.clone().multiplyScalar(s).addScaledVector(dir,-.54).addScaledVector(up,-.23)
  if(e){
   let target=V(...e.q),weight=hit
   if(prior){
    const hold=local(0,1.013,.445)
    if(t<-.43){
     if(s>0&&t>-.95)hand=hold.clone().lerp(local(.29,over?1.78:1.01,-.32),smooth((t+.95)/.32))
     else hand=hold.clone().addScaledVector(right,.084*s)
    }
    if(under&&s>0)hand.lerp(local(.215,.811,-.47),1-smooth((-t-.27)/.42))
    if(swing&&s>0)hand.lerp(local(.26,1.83,-.28),1-smooth((-t-.28)/.59))
    if(s<0&&t<-.15)hand.lerp(local(-.14,over?1.59:1.12,.48),1-smooth((-t-.3)/.59))
   }
   if(swing&&t<0&&s>0)hand.lerp(local(.295,height+.84,-.21),1-smooth((-t-.25)/.29))
   if(swing||under){
    if(s<0){weight=0;if(swing&&Math.abs(t)<.3)hand=local(-.3,1.08,.19)}
    target.addScaledVector(dir,-.097).addScaledVector(up,under?-.085:-.066)
    if(t>0&&t<.38)target.addScaledVector(dir,t*.62).addScaledVector(up,t*(under?.87:-1.4))
   }else if(over){
    target.addScaledVector(up,-.078).addScaledVector(right,.096*s)
    bend=right.clone().multiplyScalar(s).addScaledVector(up,-.7)
   }else{
    target.addScaledVector(right,.049*s).addScaledVector(up,-.113).addScaledVector(dir,catching?-.06:.063)
    if(t>.06)target.y+=Math.min(.2,(t-.06)*.9)
    bend=right.clone().multiplyScalar(.22*s).addScaledVector(up,-1)
   }
   hand.lerp(target,weight)
  }
  const reach=hand.clone().sub(sh),armLen=clamp(reach.length(),.58,.737)
  if(reach.length()>.737)hand.copy(sh).add(reach.setLength(.737))
  let elbow=joint(sh,hand,armLen*.48,armLen*.52,bend)
  limbs.push({s,hip,ankle,knee,sh,elbow,hand})
 }
 return {head,hips,root,dir,right,chest,limbs,phase,run,lean,hit}
}
function joint(a,b,l1,l2,bend){
 let axis=b.clone().sub(a),d=Math.max(.001,axis.length())
 axis.normalize();let along=(d*d+l1*l1-l2*l2)/(2*d)
 bend.addScaledVector(axis,-axis.dot(bend)).normalize()
 return a.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-along*along)))
}
export function initialize(m,i){
 m.i=i
 m.steps=Array.from({length:12},(_,id)=>{let u=0;return m.tracks.map((row,n)=>{if(n)u+=foot(m,n*5,id).distanceTo(foot(m,n*5-5,id));return u})})
}
