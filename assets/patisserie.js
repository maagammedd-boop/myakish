import * as T from './three.js'

// The packer lives in model/bake.py. Vertex normals and baked ambient
// occlusion come from Blender. All instances share the same buffers.
async function readModel(file){
  const res=await fetch('./assets/'+file+'.bin')
  if(!res.ok)throw Error('Missing model: '+file)
  const data=await res.arrayBuffer(), view=new DataView(data)
  let offset=0
  return Array.from({length:3},()=>{
    const size=view.getUint32(offset,true), count=view.getUint32(offset+4,true)
    offset+=8
    const g=new T.BufferGeometry()
    const pos=new Float32Array(size*3),normal=new Int8Array(size*3),color=new Uint8Array(size*3)
    for(let i=0;i<size;i++,offset+=12){
      for(let j=0;j<3;j++){
        pos[3*i+j]=view.getInt16(offset+j*2,true)/24000
        normal[3*i+j]=view.getInt8(offset+6+j)
        color[3*i+j]=view.getUint8(offset+9+j)
      }
    }
    g.setAttribute('position',new T.BufferAttribute(pos,3))
    g.setAttribute('normal',new T.BufferAttribute(normal,3,true))
    g.setAttribute('color',new T.BufferAttribute(color,3,true))
    g.setIndex(new T.BufferAttribute(new Uint16Array(data,offset,count),1))
    offset+=count*2
    return g
  })
}
const low=await readModel('petit')
let full
const colors=[
  [0xf8ffea,0xfffcde,0xffffff],[0xff95bc,0xfff6fa,0xd66c6e],
  [0xffb779,0xffecdf,0xe39c4a],[0xb16547,0x743516,0x8d4426]
]
function pastryMaterial(color,roughness,detail){
  const material=new T.MeshStandardMaterial({color,vertexColors:true,roughness})
  if(detail)material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 crumbPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncrumbPos=position;')
    shader.fragmentShader=`
      varying vec3 crumbPos;
      float grain(vec3 p){
        p=fract(p*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yxz+33.33);
        return fract((p.x+p.y)*p.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float pores=grain(floor(crumbPos*185.));
      float flour=grain(floor(crumbPos*381.));
      float visibility=1.-smoothstep(.004,.012,length(fwidth(crumbPos)));
      diffuseColor.rgb*=1.+visibility*((pores-.5)*.24+(flour-.5)*.14-.34*step(.966,pores));
    `)
  }
  return material
}
export function macaron(flavor=0,high=false){
  const [shell,ganache,pieces]=high?full:low
  const [base,cream,nut]=colors[flavor]
  const mat=pastryMaterial(base,.84,high)
  const group=new T.Group()
  const top=new T.Mesh(shell,mat),bottom=new T.Mesh(shell,mat)
  const middle=new T.Mesh(ganache,pastryMaterial(cream,.48,false))
  bottom.rotation.set(Math.PI,.72,0)
  top.add(new T.Mesh(pieces,pastryMaterial(nut,.79,false)))
  group.add(top,middle,bottom)
  group.userData.split=value=>{
    top.position.y=value*.76
    bottom.position.y=-value*.76
    top.rotation.y=value*.46
    bottom.rotation.y=.72-value*.39
  }
  return group
}
export function light(scene){
  scene.add(new T.HemisphereLight(0xfff9f0,0xe2c0a3,1.18))
  for(const [x,y,z,color,intensity] of [[-4,6,3,0xfff6ed,2.12],[3,4,-5,0xffefd8,2.54],[2,-1,4,0xfff7f0,.52]]){
    const l=new T.DirectionalLight(color,intensity)
    l.position.set(x,y,z)
    scene.add(l)
  }
}

export async function inspect(reduced){
  full=await readModel('pistache')
  const el=document.querySelector('#model')
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,20)
  const canvas=renderer.domElement, slider=document.querySelector('#spread'), button=document.querySelector('#explode')
  const model=macaron(0,true)
  scene.add(model)
  light(scene)
  el.append(canvas)
  el.firstElementChild.hidden=true
  el.classList.add('ready')
  document.querySelector('.model-controls').hidden=false
  document.querySelector('.hint').hidden=false
  let x=.34,y=0,level=0,drag=null,active=false,frame=0,last=0
  function resize(){
    camera.aspect=el.clientWidth/el.clientHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(2,devicePixelRatio))
    renderer.setSize(el.clientWidth,el.clientHeight,false)
    draw(performance.now())
  }
  let touched=false
  function draw(now){
    const dt=Math.max(0,Math.min((now-last)/1000,.065))
    last=now
    const target=slider.valueAsNumber/100
    level+=(target-level)*(reduced.matches?1:1-Math.exp(-dt*11))
    if(!touched&&!drag&&!reduced.matches)y+=dt*.15
    model.rotation.order='ZXY'
    model.rotation.set(x-level*.22,y,-.19+.19*level)
    model.userData.split(level)
    camera.position.z=Math.max(4.32+level*1.25,4.4/camera.aspect)
    renderer.render(scene,camera)
    el.style.setProperty('--split',level)
    el.classList.toggle('labelled',level>.8&&Math.abs(x-.34)<.26)
  }
  function loop(now){
    if(!active||document.hidden||document.querySelector('dialog[open]'))return
    draw(now)
    if(!reduced.matches&&(!touched||Math.abs(slider.valueAsNumber/100-level)>.001))frame=requestAnimationFrame(loop)
  }
  function resume(){cancelAnimationFrame(frame);loop(performance.now())}
  document.addEventListener('visibilitychange',resume)
  document.addEventListener('close',resume,true)
  reduced.addEventListener('change',resume)
  new ResizeObserver(resize).observe(el)
  new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting
    cancelAnimationFrame(frame)
    if(active)loop(performance.now())
  }).observe(el)
  function change(v){
    slider.value=v
    button.textContent=v>0?'Собрать обратно':'Разобрать на слои'
    button.setAttribute('aria-pressed',v>0)
    resume()
  }
  slider.oninput=()=>change(slider.valueAsNumber)
  button.onclick=()=>{
    x=.34
    change(slider.valueAsNumber>0?0:100)
    document.dispatchEvent(new Event('pastry-burst'))
  }
  document.querySelector('#resetModel').onclick=()=>{touched=false;x=.34;y=0;change(0)}
  el.onpointerdown=e=>{
    touched=true
    drag=[e.clientX,e.clientY,x,y]
    el.setPointerCapture(e.pointerId)
  }
  el.onpointermove=e=>{
    if(!drag)return
    x=drag[2]+(e.clientY-drag[1])*.012
    y=drag[3]+(e.clientX-drag[0])*.012
    draw(performance.now())
  }
  el.onlostpointercapture=()=>drag=null
  el.onkeydown=e=>{
    if(!e.key.startsWith('Arrow'))return
    touched=true
    e.preventDefault()
    if(['ArrowLeft','ArrowRight'].includes(e.key))y+=e.key==='ArrowRight'?.2:-.2
    else x+=e.key==='ArrowUp'?-.2:.2
    draw(performance.now())
  }
}



