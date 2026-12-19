import * as T from './three.module.min.js'
import {V,up,foot,flight,pose,clamp,rate} from './model.js'
const pi=Math.PI
function texture(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');paint(g,w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
}
function shadow(g,w,h){
 let v=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2)
 v.addColorStop(0,'rgba(8,9,17,.62)');v.addColorStop(.42,'rgba(8,9,17,.34)');v.addColorStop(1,'rgba(8,9,17,0)');g.fillStyle=v;g.fillRect(0,0,w,h)
}
function maple(g,w,h){
 let seed=35,r=()=>((seed=seed*16807%2147483647)/2147483647)
 g.fillStyle='#b28250';g.fillRect(0,0,w,h)
 for(let y=0;y<h;y+=13)for(let x=-r()*240;x<w;){
  let len=100+r()*180,light=69+r()*10
  g.fillStyle='hsl('+(33+r()*4)+' 57% '+light+'%)';g.fillRect(x,y,len-.56,12.65)
  for(let k=0;k<16;k++){
   g.fillStyle=r()>.4?'rgba(123,66,26,.064)':'rgba(255,254,208,.108)';let p=r()*len;g.fillRect(x+p,y+r()*13,(len-p)*r(),.25+r()*.71)
  }
  x+=len
 }
 for(let u of [.21,.745]){g.save();g.translate(w*u,h*.50);g.scale(.91,1);g.strokeStyle='rgba(252,252,239,.48)';g.lineWidth=5;g.beginPath();g.arc(0,0,88,0,pi*2);g.stroke();g.beginPath();for(let k=0;k<3;k++){g.moveTo(0,0);g.quadraticCurveTo(56,-11,58,-64);g.rotate(2*pi/3)}g.stroke();g.restore()}
}
function panels(g,w,h){
 g.fillStyle='#f8f8f5';g.fillRect(0,0,w,h)
 for(let k=-1;k<=6;k++){
  g.beginPath();g.moveTo(w*k/6,0);g.bezierCurveTo(w*k/6+125,h*.37,w*k/6-125,h*.64,w*k/6,h);g.lineTo(w*(k+.62)/6,h);g.bezierCurveTo(w*(k+.62)/6-125,h*.64,w*(k+.62)/6+125,h*.37,w*(k+.62)/6,0)
  g.fillStyle=k%2?'#222035':'#b01c3d';g.fill();g.strokeStyle='#8e848a';g.lineWidth=2;g.stroke()
 }
}
 const skin=[0xd89e79,0xf2c7a2,0xefbc99,0x8d4d31,0xe6b18b,0xb96d48,0xe9b693,0xd28a64,0xf3c9a6,0xb07554,0xe2ab83,0xc38962]
 const hair=[0x38241d,0xcca368,0x351f19,0x1e1315,0x593325,0x251716,0x493429,0x251a19,0x7c4d2e,0x271516,0x4b251b,0x231a13]

function shirt(m,id){
 return id>5?0x101522:id===0?(m.i>=31&&m.i<=37?0xc92528:0x0b895d):id===1?0x76cf78:id===4?0xbc3235:0xca1d27
}
function aim(camera,m,f,ui,focus,b,height){
  const {cam,yaw,pitch,zoom,sel}=ui
  let target=V(0,.93,0),d=19.5
  if(cam==='Broadcast'){
   const server=m.ev[0],vx=server.q[0]
   if(Math.abs(vx)>8.5)target.x=.18*vx*(1-clamp((f-server.f+6)/54))
  }
  if(cam==='Overhead'){target.y=0;d=16.55}
  if(cam==='Courtside'){target.y=1.75;d=16.85}
  if(cam==='Follow'){
   target.copy(focus.root).multiplyScalar(.86).setY(1.08);d=6.6
  }
  let fit=cam==='Overhead'?1.77:cam==='Follow'?1:1.61
  if(cam==='Free orbit'&&ui.orbit)({target,d,fit}=ui.orbit)
  const orbit={target,d,fit}
  if(cam==='Player view'){
   camera.position.copy(focus.head).addScaledVector(focus.dir,.045);camera.fov=clamp(74/zoom,34,106)
   let look=b.clone().sub(camera.position)
   d=clamp(look.length(),1.5,8)
   if(look.length()<1.55)look.addScaledVector(focus.dir,.15*(1.55-look.length()))
   camera.lookAt(camera.position.clone().add(look));camera.rotateY(yaw);camera.rotateX(pitch)
  }else{
   camera.fov=43
   d*=Math.max(1,fit/camera.aspect)/zoom
   camera.position.copy(target).add(V(d*Math.sin(yaw)*Math.cos(pitch),d*Math.sin(pitch),d*Math.cos(yaw)*Math.cos(pitch)));camera.lookAt(target)
  }
  // Translate along camera axes without changing orientation. Keep above
  // the floor, including when rotating after a downward drag.
  if(ui.pan){
   ui.pan.y=Math.max(ui.pan.y,.09-camera.position.y)
   camera.position.add(ui.pan)
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  const step=2*d*Math.tan(camera.fov*pi/360)/height
  ui.frame={orbit:cam==='Player view'?null:orbit,
            right:V(step,0,0).applyQuaternion(camera.quaternion),
            up:V(0,step,0).applyQuaternion(camera.quaternion)}
}

function gym(buffer,camera){
 const W=new T.WebGLRenderer({canvas:buffer,antialias:true,preserveDrawingBuffer:true})
 const gl=W.getContext()
 let shaderFailed=false
 W.debug.onShaderError=()=>{shaderFailed=true}
 const scene=new T.Scene()
 scene.background=new T.Color(0x17253b);scene.fog=new T.FogExp2(0x263856,.014)
 let amb=new T.HemisphereLight(0xfffaf1,0xb6bfdd,1.76);scene.add(amb)
 const sun=new T.DirectionalLight(0xfff4e3,1.98);sun.position.set(-4,10,6);scene.add(sun)
 const rim=new T.DirectionalLight(0xdceaff,1.2);rim.position.set(4,5,-8);scene.add(rim)
 const basic=c=>new T.MeshBasicMaterial({color:c}),mat=(c,opts)=>new T.MeshStandardMaterial({color:c,roughness:.71,...opts})
 const unit=new T.BoxGeometry(),plane=new T.PlaneGeometry(1,1),sphere=new T.SphereGeometry(1,24,16)
 function mesh(g,M,x=0,y=0,z=0){let obj=new T.Mesh(g,M);obj.position.set(x,y,z);scene.add(obj);return obj}
 const box=(x,y,z,l,h,d,M)=>{let o=mesh(unit,M,x,y,z);o.scale.set(l,h,d);return o}
 const floor=(x,y,z,l,d,M)=>{let o=mesh(plane,M,x,y,z);o.scale.set(l,d,1);o.rotation.x=-pi/2;return o}
 const blue=mat(0x253f69,{roughness:.52}),white=mat(0xffffff),post=mat(0x253374),red=mat(0xd93048),rubber=mat(0x131e32),tape=basic(0xfffefa)
 floor(0,-.013,0,58,48,blue)
 floor(0,0,0,18,9,mat(0xfffaf2,{map:texture(2048,1024,maple),roughness:.4}))
 const line=(x,z,l,d)=>floor(x,.004,z,l,d,tape)
 line(0,0,.05,9)
 for(let s of [-1,1]){
  line(8.975*s,0,.05,9);line(0,4.475*s,18,.05);line(2.975*s,0,.05,9)
  for(let u of [-1,1]){
   line(s*9.275,4.475*u,.15,.05)
   for(let k=0;k<5;k++)line(s*2.975,u*(4.775+k*.35),.05,.15)
  }
  box(0,1.18,s*5.23,.285,2.36,.285,post)
  box(0,.06,s*5.23,.32,.12,.32,rubber)
  box(0,1.25,s*5.23,.30,.06,.30,white)
  box(0,2.31,s*4.5,.023,1.46,.023,white)
  for(let j=0;j<4;j++)box(0,2.29+.2*j,s*4.5,.026,.10,.026,red)
  box(0,1.74,s*4.48,.016,1,.05,white)
 }
 const net=texture(2048,256,(g,w,h)=>{g.strokeStyle='rgba(8,13,24,.78)';g.lineWidth=1.1;g.beginPath();for(let j=0;j<=100;j++){g.moveTo(j*w/100,0);g.lineTo(j*w/100,h)}for(let j=0;j<=10;j++){g.moveTo(0,j*h/10);g.lineTo(w,j*h/10)}g.stroke()})
 const netObj=mesh(plane,new T.MeshBasicMaterial({map:net,side:T.DoubleSide,transparent:true,depthWrite:false}),0,1.74,0);netObj.rotation.y=pi/2;netObj.scale.set(10,1,1)
 box(0,2.205,0,.027,.07,10.42,white);box(0,1.265,0,.017,.05,10.42,white)
 const architectureStart=scene.children.length
 // perimeter wall pads, bleachers, steel trusses and diffusers
 const wall=mat(0x344461),metal=mat(0x485976),dark=mat(0x122038),pad=mat(0x1a2e50),seats=mat(0x2b466d),trim=mat(0x95b3c8),strip=basic(0xc9faf3)
 for(let s of [-1,1]){
  box(0,5,14*s,45,12,.1,wall);box(21*s,5,0,.1,12,28,wall)
  box(0,2.82,13.8*s,42,.12,.1,trim)
  for(let j=-10;j<=10;j++)box(j*2,1.345,13.81*s,1.966,2.69,.19,pad)
  for(let j=-6;j<=6;j++)box(20.87*s,1.345,j*2,.2,2.69,1.961,pad)
  for(let j=-4;j<=4;j++){
   box(j*4,5.72,s*13.83,3.89,4,.18,dark);box(j*4,3.99,s*13.68,3.80,.08,.1,seats)
  }
  for(let n=0;n<4;n++){
   box(0,.19+n*.375,s*(9.64+n*.83),34,.36+n*.75,.8,dark)
   box(0,.39+n*.76,s*(9.62+n*.83),34,.09,.8,seats)
   box(0,.44+n*.76,s*(9.22+n*.83),34,.04,.04,metal)
  }
  for(let j=-3;j<=3;j++){box(20.64*s,5.64,j*3.9,.15,4.4,3.79,dark);box(20.49*s,3.5,j*3.9,.06,.09,3.78,metal)}
 }
 box(0,11,0,43,.2,28,dark)
 for(let j=-4;j<=4;j++){
  box(j*4,10,0,.23,.39,28,metal)
  for(let z of [-8,0,8])box(j*4,9.72,z,.6,.095,4,tape)
 }
 const banner=texture(1024,140,(g,w,h)=>{g.fillStyle='#172941';g.fillRect(0,0,w,h);g.fillStyle='#d7edee';g.font='bold italic 75px Arial';g.textAlign='center';g.fillText('R A L L Y   /   R O O M',w/2,97);g.fillStyle='#ceff59';g.fillRect(30,38,10,64);g.fillRect(w-40,38,10,64)})
 for(let s of [-1,1])for(let j=-1;j<=1;j++){const o=mesh(plane,new T.MeshBasicMaterial({map:banner}),j*11,1.18,s*9.16);o.scale.set(6.7,.92,1);if(s===1)o.rotation.y=pi}
 const architecture=scene.children.slice(architectureStart)
 // Batch the articulated bodies by geometry.
 const pool={},tmp=new T.Object3D(),C=new T.Color()
 function batch(key,geo,limit=600){
  let o=new T.InstancedMesh(geo,mat(0xffffff),limit);o.frustumCulled=false;o.count=0;pool[key]=o;scene.add(o)
 }
 batch('round',new T.SphereGeometry(1,14,10));batch('link',new T.CylinderGeometry(1,.78,1,14));batch('shirt',new T.CylinderGeometry(1,.83,1,18));batch('band',new T.CylinderGeometry(1,1,1,14))
 const idle=new T.Quaternion()
 function add(k,c,pos,x,y,z,q=idle){
  let o=pool[k];tmp.position.copy(pos);tmp.scale.set(x,y,z);tmp.quaternion.copy(q);tmp.updateMatrix();o.setMatrixAt(o.count,tmp.matrix);o.setColorAt(o.count++,C.set(c))
 }
 function link(c,a,b,r,k='link',z=r,right){
  let ax=b.clone().sub(a),l=ax.length();ax.normalize()
  let q=new T.Quaternion().setFromUnitVectors(up,ax)
  if(right){let fw=right.clone().cross(ax).normalize();q.setFromRotationMatrix(new T.Matrix4().makeBasis(right,ax,fw))}
  add(k,c,a.clone().lerp(b,.5),r,l,z,q)
 }
 const soft=texture(128,128,shadow),shada=new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,opacity:.85})
 let shads=Array.from({length:12},()=>[floor(0,.012,0,1.33,.85,shada),floor(0,.013,0,.42,.38,shada),floor(0,.013,0,.42,.38,shada)])
 const ring=mesh(new T.RingGeometry(.475,.518,64),basic(0xd6ff45));ring.rotation.x=-pi/2
 const ring2=mesh(new T.RingGeometry(.53,.546,64),basic(0x28360c));ring2.rotation.x=-pi/2
 const ball=mesh(sphere,mat(0xffffff,{map:texture(512,256,panels),roughness:.5}));ball.scale.setScalar(.105)
 const bshade=floor(0,.014,0,.54,.44,shada)
 function drawPlayer(m,id,p,hide){
  const {root,hips,chest,dir,right,head,limbs,phase,run}=p
  const sub=m.i>=31&&m.i<=37&&id===0,sk=sub?0x955137:skin[id],hr=hair[id],top=shirt(m,id)
  let pants=0x151626,pads=([0,2,5,8,11].includes(id)||sub)?0xf3f4f4:0x11141f,shoes=0xf3f5f8
  const orient=new T.Quaternion().setFromAxisAngle(up,Math.atan2(-dir.x,-dir.z))
  const offset=(p,x,y,z)=>p.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(dir,z)
  const ell=(c,pt,x,y=x,z=x,q=orient)=>add('round',c,pt,x,y,z,q)
  let sd=shads[id];sd[0].position.set(root.x,.012,root.z)
  sd.forEach(o=>o.visible=!hide)
  if(hide)return
  const waist=hips.clone().lerp(chest,.13)
  ell(pants,hips,.176,.125,.118)
  link(top,waist,chest,.208,'shirt',.123,right);ell(top,chest,.198,.077,.116);ell(top,waist,.177,.068,.106)
  link(sk,chest,head,.066,'band')
  ell(sk,head,.099,.132,.111)
  ell(hr,offset(head,0,.048,-.024),.107,.107,.119)
  ell(hr,offset(head,0,.004,-.077),.096,.113,.072)
  ell(hr,offset(head,0,.079,-.135),.065,.063,.056)
  let tail=offset(head,.021*Math.sin(phase),-.112-.04*Math.sin(phase)*run,-.212)
  if(![1,3,7,10].includes(id)){link(hr,tail,offset(head,0,.08,-.137),.048);ell(hr,tail,.039,.06,.036)}
  for(let s of [-1,1]){ell(sk,offset(head,.095*s,-.011,-.004),.018,.029,.017);ell(0x37272a,offset(head,.04*s,.004,.102),.009,.006,.005)}
  ell(sk,offset(head,0,-.018,.106),.015,.018,.017)
  for(let {s,hip,knee,ankle,sh,elbow,hand} of limbs){
   let leg=id===4||id===5?pants:sk
   link(leg,knee,hip,.088);ell(leg,knee,.061)
   link(pants,hip.clone().lerp(knee,.35),hip,.095,'band')
   link(leg,ankle,knee,.062);ell(leg,ankle.clone().lerp(knee,.68),.057,.09,.054)
   link(pads,knee.clone().lerp(ankle,.24),knee.clone().lerp(hip,.12),.072,'band')
   ell(pads,offset(knee,0,-.012,.034),.071,.083,.058)
   link(0xefedf3,ankle,ankle.clone().lerp(knee,.24),.052,'band')
   ell(shoes,offset(ankle,0,-.029,.047),.062,.058,.133);ell(0xd5d9e8,offset(ankle,0,-.065,.049),.065,.022,.137)
   ell(0xf9fafa,offset(ankle,0,.009,.045),.044,.017,.05)
   sd[s>0?1:2].position.set(ankle.x,.014,ankle.z)
   let arm=id===4||id===2?0xfff6ed:sk
   link(arm,elbow,sh,.054);ell(top,sh,.068)
   link(top,sh.clone().lerp(elbow,.41),sh,.074);ell(arm,elbow,.047)
   link(sk,hand,elbow,.045)
   if(id===1)link(0x151623,elbow.clone().lerp(hand,.36),elbow,.049,'band')
   ell(sk,hand,.039,.054,.036);ell(sk,offset(hand,-.027*s,-.009,.015),.018,.032,.018)
  }
 }
 const trail=mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:0xe8ff52,transparent:true,vertexColors:true,opacity:.97,depthWrite:false}))
 const guide=mesh(new T.RingGeometry(.175,.191,44),new T.MeshBasicMaterial({color:0xffed89,transparent:true,opacity:.9,depthTest:false}));guide.renderOrder=4;guide.material.opacity=.7
 let oldFrame=-1,oldMatch

 return (m,f,ui,b,ps,focus,w,h,verify)=>{
  if(buffer.width!==w||buffer.height!==h)W.setSize(w,h,false)
  const {cam,sel}=ui
  for(let o of architecture){
   let c=camera.position,p=o.position
   o.visible=p.y>9?c.y<9:Math.abs(p.x)>19?c.x*Math.sign(p.x)<18:c.z*Math.sign(p.z)<7.9
  }
  Object.values(pool).forEach(o=>o.count=0)
  ps.forEach((p,j)=>drawPlayer(m,j,p,j===sel&&cam==='Player view'))
  Object.values(pool).forEach(o=>{o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true})
  ball.position.copy(b);ball.rotation.set(f*.128,1.15,f*.089);ball.visible=f<=m.ev.at(-1).f+8&&(f>=m.ev[0].f||m.ev[0].p>=0)
  bshade.visible=ball.visible;bshade.position.set(b.x,.016,b.z)
  ring.visible=ring2.visible=cam!=='Player view'&&(!ui.training||cam==='Follow');ring.position.copy(focus.root).setY(.024);ring2.position.copy(ring.position)
  guide.position.copy(b);guide.quaternion.copy(camera.quaternion);guide.scale.setScalar(Math.max(.92,b.distanceTo(camera.position)/16))
  guide.visible=ball.visible&&cam!=='Player view'
  trail.visible=ui.trail&&f>=m.ev[0].f&&f<m.ev.at(-1).f+20
  if(f<=m.ev[0].f+.15)trail.visible=false
  if(trail.visible&&(f!==oldFrame||m!==oldMatch)){
   const end=Math.min(f,m.ev.at(-1).f),start=Math.max(m.ev[0].f,end-41)
   if(end-start>.15){
    let path=new T.CatmullRomCurve3(Array.from({length:42},(_,j)=>flight(m,start+(end-start)*j/41)))
    trail.geometry.dispose();trail.geometry=new T.TubeGeometry(path,62,.026,7,false)
    const vc=[]
    for(let t=0;t<=62;t++)for(let u=0;u<8;u++)vc.push(1,1,1,Math.min(1,t/38))
    trail.geometry.setAttribute('color',new T.Float32BufferAttribute(vc,4))
   }else trail.visible=false
   oldFrame=f;oldMatch=m
  }
  W.render(scene,camera)

  if(shaderFailed||gl.isContextLost())throw Error('3D renderer unavailable')
  if(verify){
   const sample=new Uint8Array(4)
   gl.readPixels(w>>1,h>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample)
   if(Math.max(sample[0],sample[1],sample[2])<=4)throw Error('Empty 3D frame')
  }
 }
}
// Keep the touch surface stable. Present WebGL directly above the software
// court so switching modes never copies a GPU frame into a reused 2D canvas.
export function build(canvas,invalidate){
 const camera=new T.PerspectiveCamera(43,1,.035,140)
 const ctx=canvas.getContext('2d',{alpha:false})
 if(!ctx)throw Error('Canvas unavailable')
 const buffer=document.createElement('canvas')
 buffer.setAttribute('aria-hidden','true')
 buffer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;visibility:hidden'
 canvas.after(buffer)
 let renderGL,failed=false,lost=false,check=true,previous
 function refresh(){check=true;invalidate()}
 buffer.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;refresh()})
 buffer.addEventListener('webglcontextrestored',()=>{lost=failed=false;refresh()})
 for(const type of ['pageshow','focus','resize'])window.addEventListener(type,refresh)
 document.addEventListener('visibilitychange',refresh)
 canvas.addEventListener('contextrestored',refresh)
 new ResizeObserver(refresh).observe(canvas)
 window.addEventListener('rally-settings',()=>{failed=false;refresh()})
 return (m,f,ui)=>{
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h){ui.project=()=>[0,0,false];return []}
  const d=Math.min(devicePixelRatio,w<700?1.5:1.85,Math.sqrt(2800000/(w*h)))
  const width=Math.round(w*d),height=Math.round(h*d)
  const b=flight(m,f),ps=Array.from({length:12},(_,j)=>pose(m,f,j))
  camera.aspect=w/h
  aim(camera,m,f,ui,ps[ui.sel],b,h)
  function screen(v){
   const a=v.clone().project(camera)
   return [(a.x+1)*w/2,(1-a.y)*h/2,a.z<1&&a.z>0]
  }
  ui.project=screen
  let lite=lost||failed||document.documentElement.dataset.lite==='true'
  if(!lite)try{
   renderGL??=gym(buffer,camera)
   renderGL(m,f,ui,b,ps,ps[ui.sel],width,height,check||previous!==m||ui.lite)
   check=false;previous=m
  }catch(error){
   console.warn('Switching to lightweight 3D',error)
   lite=failed=true
  }
  if(lite){
   if(canvas.width!==width||canvas.height!==height){
    canvas.width=width;canvas.height=height
   }
   paintCourt(ctx,camera,m,f,ui,b,ps)
  }
  if(ui.lite!==lite)buffer.style.visibility=lite?'hidden':'visible'
  ui.lite=lite
  return ps.map(p=>[screen(p.head.clone().addScaledVector(up,ui.cam==='Follow'?.69:.79)),screen(p.root)])
 }
}

// Software perspective path. Clip segments at the eye plane for player view.
function paintCourt(g,cam,m,f,ui,ball,players){
 const {width:w,height:h}=g.canvas
 const focal=h*.5/Math.tan(cam.fov*pi/360)
 const eye=p=>p.clone().applyMatrix4(cam.matrixWorldInverse)
 const project=p=>[w/2-focal*p.x/p.z,h/2+focal*p.y/p.z]
 const commands=[]
 const css=n=>'#'+n.toString(16).padStart(6,'0')
 const fade=g.createLinearGradient(0,0,0,h)
 fade.addColorStop(0,'#101d36');fade.addColorStop(1,'#435979')
 g.fillStyle=fade;g.fillRect(0,0,w,h)
 function cut(a,b){return a.clone().lerp(b,(-.07-a.z)/(b.z-a.z))}
 function polygon(points,c){
  const q=points.map(eye)
  g.beginPath()
  q.forEach((a,i)=>{
   const b=q[(i+1)%q.length]
   if(a.z<-.07)g.lineTo(...project(a))
   if((a.z<-.07)!==(b.z<-.07))g.lineTo(...project(cut(a,b)))
  })
  g.closePath();g.fillStyle=c;g.fill()
 }
 function segment(a,b,r,c,floor=false){
  let x=eye(a),y=eye(b)
  if(x.z>=-.07&&y.z>=-.07)return
  if(x.z>=-.07)x=cut(x,y)
  if(y.z>=-.07)y=cut(y,x)
  const z=(x.z+y.z)/2
  const draw=()=>{
   g.beginPath();g.moveTo(...project(x));g.lineTo(...project(y))
   g.lineWidth=Math.max(.75,-2*focal*r/z);g.strokeStyle=c;g.stroke()
  }
  if(floor)draw();else commands.push([z,draw])
 }
 function dot(a,r,c){
  const p=eye(a)
  if(p.z>=-.07)return
  commands.push([p.z,()=>{
   g.beginPath();g.arc(...project(p),Math.max(1,-focal*r/p.z),0,2*pi)
   g.fillStyle=c;g.fill()
  }])
 }
 const A=(x,z)=>V(x,0,z)
 g.lineCap='round'
 for(const [x,z,c] of [[25,16,'#446381'],[9,4.5,'#d69963'],[3,4.5,'#e3ae75']])
  polygon([A(-x,-z),A(x,-z),A(x,z),A(-x,z)],c)
 for(let x of [-9,-3,0,3,9])segment(A(x,-4.5),A(x,4.5),.025,'white',true)
 for(let z of [-4.5,4.5])segment(A(-9,z),A(9,z),.025,'white',true)
 for(let i=0;i<=48;i++){
  const z=-4.8+i*.2
  segment(V(0,1.24,z),V(0,2.24,z),.006,'#15213799')
  if(i)for(let y of [1.24,1.44,1.64,1.84,2.04,2.24])
   segment(V(0,y,z-.2),V(0,y,z),y===2.24?.035:.006,y===2.24?'#fff':'#15213799')
 }
 for(let z of [-4.95,4.95])segment(A(0,z),V(0,2.45,z),.093,'#1a3257')
 players.forEach(({head,dir,root,hips,chest,limbs},j)=>{
  if(ui.cam==='Player view'&&ui.sel===j)return
  const top=css(shirt(m,j)),sk=css(skin[j]),pants='#151626'
  const ring=ui.sel===j&&(!ui.training||ui.cam==='Follow')
  const circle=Array.from({length:24},(_,i)=>A(root.x+.45*Math.sin(i*pi/12),root.z+.45*Math.cos(i*pi/12)))
  polygon(circle,'#11152440')
  if(ring)circle.forEach((p,i)=>segment(p,circle[(i+1)%24],.025,'#d6ff45',true))
  segment(hips,chest,.164,top)
  dot(head,.118,sk);dot(head.clone().addScaledVector(dir,-.04).addScaledVector(up,.053),.107,css(hair[j]))
  for(const {hip,knee,ankle,sh,elbow,hand} of limbs){
   segment(hip,knee,.079,[4,5].includes(j)?pants:sk)
   segment(hip,hip.clone().lerp(knee,.4),.093,pants)
   segment(knee,ankle,.059,sk);dot(knee,.071,'#222637')
   segment(ankle,ankle.clone().addScaledVector(dir,.12),.064,'white')
   segment(sh,elbow,.054,sk);segment(sh,sh.clone().lerp(elbow,.4),.073,top)
   segment(elbow,hand,.046,sk)
  }
 })
 const start=m.ev[0].f,end=m.ev.at(-1).f
 if(ui.trail&&f>=start&&f<end+20){
  const t=Math.min(f,end)
  for(let n=t;n>Math.max(start,t-41);n--)segment(flight(m,n),flight(m,Math.max(start,n-1)),.027,'#f6ff70')
 }
 if(f<=end+8&&(f>=start||m.ev[0].p>=0)){
  dot(ball,.15,'#ffdf42');dot(ball,.112,'#242e49');dot(ball,.082,'white')
 }
 commands.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw())
}
