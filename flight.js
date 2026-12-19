import * as T from './assets/three.js'
import {macaron,light,inspect} from './assets/patisserie.js'

function story(){
const stage=document.querySelector('.scene'), section=stage.parentElement
const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
renderer.domElement.setAttribute('aria-hidden','true')
stage.append(renderer.domElement)
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(42,1,.1,45)
scene.fog=new T.Fog(0xf9eddc,9,17)
light(scene)
const macarons=Array.from({length:8},(_,i)=>{const m=macaron(i%4);scene.add(m);return m})
const crumbs=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0xd5995a}),100)
const dummy=new T.Object3D()
for(let i=0;i<crumbs.count;i++){
  const r=.013+Math.random()*.056
  dummy.position.set((i%2?1:-1)*(2.2+Math.random()*5),Math.random()*11-5.5,6-27*Math.random())
  dummy.rotation.set(i,i*.32,i*.46)
  dummy.scale.set(r,r*.6,r*1.6)
  dummy.updateMatrix()
  crumbs.setMatrixAt(i,dummy.matrix)
}
scene.add(crumbs)
function resize(){
  camera.aspect=stage.clientWidth/stage.clientHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(1.25,devicePixelRatio))
  renderer.setSize(stage.clientWidth,stage.clientHeight,false)
}
new ResizeObserver(resize).observe(stage)
resize()
let active=false,frame=0
function render(time){
  if(!active||document.hidden||reduced.matches||document.querySelector('dialog[open]'))return
  const p=T.MathUtils.clamp(-section.getBoundingClientRect().top/(section.offsetHeight-stage.offsetHeight),0,1)
  const t=time*.00055, mobile=camera.aspect<1
  camera.position.set(.13*Math.sin(p*7),.12*Math.cos(p*6),9-9.2*p)
  camera.rotation.z=.035*Math.sin(p*6)
  macarons.forEach((m,i)=>{
    const side=i%2?1:-1, row=i>>1
    const radius=mobile ? .51 : .86
    m.scale.setScalar(radius)
    m.userData.split(.45*Math.sin(p*Math.PI)**2)
    const z=3-row*4.2-i%2*.7
    const depth=Math.max(0,camera.position.z-z-8)
    const x=mobile ? .62 : (2.22+.23*depth)*camera.aspect
    const y=mobile ? 2.45+.23*depth : 1.04+.22*depth
    m.position.set(side*(x+.24*Math.cos(i+t)),side*(row%2?1:-1)*y+.22*Math.sin(t+i),z)
    m.rotation.set(.45*Math.sin(i+t)+p*3.1,.4*i+t*.25,.55*Math.cos(i+t)+p*side*1.7)
  })
  crumbs.rotation.z=.12*Math.sin(t)
  renderer.render(scene,camera)
  frame=requestAnimationFrame(render)
}
function resume(){
  cancelAnimationFrame(frame)
  if(active)frame=requestAnimationFrame(render)
}
new IntersectionObserver(([entry])=>{
  active=entry.isIntersecting
  resume()
}).observe(stage)
document.addEventListener('visibilitychange',resume)
document.addEventListener('close',resume,true)
reduced.addEventListener('change',resume)

}

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const home=!location.pathname.endsWith('/menu.html')
function corners(){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,30)
  camera.position.z=6
  light(scene)
  const canvas=renderer.domElement
  canvas.className='confetti'
  canvas.setAttribute('aria-hidden','true')
  document.body.append(canvas)
  const cakes=Array.from({length:4},(_,i)=>{
    const m=macaron(i)
    scene.add(m)
    return m
  })
  const chips=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial(),72)
  const dummy=new T.Object3D()
  scene.add(chips)
  for(let i=0;i<chips.count;i++)chips.setColorAt(i,new T.Color([0xa45422,0xe79c37,0x85401b,0xc17b2e,0xb0a65e][i%5]))
  let start=-5000,frame=0,count=0
  function draw(now){
    const t=(now-start)/1680
    if(t>1.18||reduced.matches){canvas.hidden=true;return}
    const portrait=camera.aspect<1
    const radius=portrait?.14:.24
    cakes.forEach((m,i)=>{
      const u=T.MathUtils.clamp(t-.05*((count+i)%4),0,1)
      const side=i%2?1:-1,sign=i<2?1:-1
      const peak=Math.sin(u*Math.PI)
      const z=2.2*u-.94
      const h=(6-z)*Math.tan(21*Math.PI/180)
      const dx=radius*(1.65*peak-1.42),dy=radius*(2.15*peak-1.42)
      m.position.set(side*(h*camera.aspect-dx),sign*(h-dy),z)
      m.scale.setScalar(radius*(.86+.25*u))
      m.rotation.set(.38+u*.88,i+u*3,side*(.4-1.3*u))
      m.userData.split(peak*.36)
      for(let j=0;j<18;j++){
        const a=j*7.9,r=radius*(1.3+peak*(.4+(j%4)*.39))
        const size=radius*(.024+j%4*.016)*peak
        dummy.position.set(m.position.x+side*r*Math.cos(a+u),m.position.y+sign*r*Math.sin(a+u),z+.34*Math.cos(j))
        dummy.rotation.set(u*3,a,u*8)
        dummy.scale.set(size*1.6,size,size*.8)
        dummy.updateMatrix()
        chips.setMatrixAt(i*18+j,dummy.matrix)
      }
    })
    chips.instanceMatrix.needsUpdate=true
    renderer.render(scene,camera)
    frame=requestAnimationFrame(draw)
  }
  function launch(){
    if(reduced.matches||performance.now()-start<1250||document.querySelector('dialog[open]'))return
    cancelAnimationFrame(frame)
    count++
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(1.25,devicePixelRatio))
    renderer.setSize(innerWidth,innerHeight,false)
    canvas.hidden=false
    start=performance.now()
    frame=requestAnimationFrame(draw)
  }
  document.addEventListener('pastry-burst',launch)
  canvas.hidden=true
  launch()
}
if(!reduced.matches)document.addEventListener('pastry-burst',()=>{
  try{corners()}catch{}
},{once:true})
if(home){
  let started=false
  const start=()=>{
    if(started||document.querySelector('#macaron').hidden)return
    started=true
    inspect(reduced).catch(()=>document.querySelector("#model img").hidden=false)
  }
  start()
  addEventListener('catalog-change',start)
  if(!reduced.matches){
    const lazy=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return
      lazy.disconnect()
      try{story()}catch{document.querySelector('#about').classList.add('still')}
    },{rootMargin:'500px'})
    lazy.observe(document.querySelector('#about'))
  }
}



