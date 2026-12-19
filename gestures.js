import {V,clamp} from './model.js'

// A camera preset is also the starting pose for free orbit.
export function chooseCamera(ui,cam){
 if(cam==='Free orbit'){
  if(ui.cam!==cam)ui.orbit=ui.frame?.orbit
 }else{
  ui.orbit=null
  ui.pan=V()
 }
 ui.cam=cam
}

export function bindCourt(canvas,ui,{invalidate,orbit,select,minZoom=.63,maxZoom=4.5}){
 const pointers=new Map()
 let start=null
 ui.pan=V()
 function measure(){
  const [a,b]=pointers.values()
  if(!b)return {x:a.clientX,y:a.clientY,gap:0}
  return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
          gap:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
 }
 // Rebase when fingers join or leave. Only an uninterrupted single tap
 // can select a player, including after a cancelled or interrupted pinch.
 function begin(tap=false,pan=false){
  start=null
  if(!pointers.size||pointers.size>2)return
  start={...measure(),tap,pan:pan||pointers.size===2,active:false,
         zoom:ui.zoom,yaw:ui.yaw,pitch:ui.pitch,offset:ui.pan.clone(),frame:ui.frame}
 }
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0&&e.button!==1)return
  if(canvas.hasPointerCapture(e.pointerId)===false&&e.isTrusted)canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,e)
  const pan=e.shiftKey||e.button===1
  begin(!pan&&pointers.size===1,pan)
 })
 canvas.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return
  pointers.set(e.pointerId,e)
  if(!start)return
  const {x,y,gap}=measure(),dx=x-start.x,dy=y-start.y
  if(!start.active&&Math.hypot(dx,dy)<4&&Math.abs(gap-start.gap)<3)return
  start.tap=false;start.active=true
  if(!['Follow','Player view','Free orbit'].includes(ui.cam))orbit()
  if(start.pan){
   const frame=start.frame
   if(!frame)return
   // Use the original span so alternating finger events never compound
   // scale errors at the zoom limits. Anchor the pinch at its midpoint.
   const ratio=start.gap>=8?gap/start.gap:1
   ui.zoom=clamp(start.zoom*ratio,minZoom,maxZoom)
   const scale=ui.cam==='Player view'
    ?Math.tan(clamp(74/ui.zoom,34,106)*Math.PI/360)/Math.tan(clamp(74/start.zoom,34,106)*Math.PI/360)
    :start.zoom/ui.zoom
   const rect=canvas.getBoundingClientRect()
   const px=(x-rect.left-rect.width/2)*(1-scale)-dx
   const py=(y-rect.top-rect.height/2)*(1-scale)-dy
   ui.pan.copy(start.offset).addScaledVector(frame.right,px).addScaledVector(frame.up,-py)
  }else{
   ui.yaw=start.yaw-dx*.007
   ui.pitch=clamp(start.pitch+dy*.006,ui.cam==='Player view'?-1.15:.025,Math.PI/2-.00001)
  }
  invalidate()
 })
 function end(e){
  if(!pointers.delete(e.pointerId))return
  const tap=start?.tap&&e.type==='pointerup'&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<4
  begin()
  if(tap)select(e)
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,end)
 function clear(){pointers.clear();start=null}
 window.addEventListener('rally-settings',clear)
 window.addEventListener('blur',clear)
 document.addEventListener('visibilitychange',clear)
}
