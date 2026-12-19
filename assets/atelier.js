import * as T from './three.js'

const motion=matchMedia('(prefers-reduced-motion: reduce)')
const cache=new Map()
function read(buffer){
  const v=new DataView(buffer)
  let o=0
  return [0,1].map(()=>{
    const n=v.getUint32(o,true),m=v.getUint32(o+4,true)
    o+=8
    const xyz=new Float32Array(3*n),norm=new Int8Array(3*n),rgb=new Uint8Array(3*n),part=new Uint8Array(2*n)
    for(let i=0;i<n;i++,o+=14){
      for(let j=0;j<3;j++){
        xyz[i*3+j]=v.getInt16(o+2*j,true)/22000
        norm[i*3+j]=v.getInt8(o+6+j)
        rgb[i*3+j]=v.getUint8(o+9+j)
      }
      part[2*i]=v.getUint8(o+12)
      part[2*i+1]=v.getUint8(o+13)
    }
    const idx=new Uint32Array(m)
    for(let k=0;k<m;k++,o+=4)idx[k]=v.getUint32(o,true)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(xyz,3))
    g.setAttribute('normal',new T.BufferAttribute(norm,3,true))
    g.setAttribute('color',new T.BufferAttribute(rgb,3,true))
    g.setAttribute('layer',new T.BufferAttribute(part,2))
    g.setIndex(new T.BufferAttribute(idx,1))
    return g
  })
}
function geometries(i){
  if(!cache.has(i))cache.set(i,fetch('./assets/dish'+i+'.bin').then(res=>{
    if(!res.ok)throw Error('Missing pastry '+i)
    return res.arrayBuffer()
  }).then(read).catch(e=>{cache.delete(i);throw e}))
  return cache.get(i)
}
// Grain is evaluated in object space so the crust follows the model.
// On cut faces the second nearest cell gives a network of thin dough walls.
const grain=`
  varying vec2 part;
  varying vec3 local;
  uniform float opened;
  float hash(vec3 p){
    p=fract(p*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
  }
  vec2 cells(vec2 p){
    vec2 k=floor(p),d=fract(p);
    vec2 nearest=vec2(4.);
    for(int x=-1;x<=1;x++){
      for(int y=-1;y<=1;y++){
        vec2 o=vec2(float(x),float(y));
        vec2 j=.04+.92*vec2(hash(vec3(k+o,1.)),hash(vec3(k+o,2.)));
        float r=length(o+j-d);
        nearest=vec2(min(nearest.x,r),min(nearest.y,max(nearest.x,r)));
      }
    }
    return nearest;
  }
`
const bake=`
  float kind=floor(part.x+.5);
  float a=hash(floor(local*141.));
  float b=hash(floor(local*311.));
  float c=hash(floor(local*59.));
  if(part.y>.5){
    if(opened<.002) discard;
    vec2 q=(kind==4.||kind==9.)?local.zy:local.xy;
    q+=.002*(a-.5)+.004*vec2(sin(q.y*58.),sin(38.*q.x));
    if(kind==4.){
      q.x+=.12;
      float radial=length(q*vec2(1.,1.16));
      float theta=radial*3.1;
      q=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*q;
      q+=.016*vec2(sin(q.y*26.+q.x*10.),cos(q.x*19.));
      vec2 p=cells(q*vec2(8.,11.)*(1.+.085*sin(q.x*14.+q.y*8.)));
      p.y+=.065*sin(147.*radial+2.*sin(q.x*22.));
      float depth=smoothstep(.014,.19,p.y-p.x)*(.41+.41*smoothstep(.12,.64,p.y-p.x));
      diffuseColor.rgb=mix(vec3(1.,.79,.43),vec3(.22,.047,.005),depth);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.56,.14),.68*smoothstep(.31,.43,radial));
    }else if(kind==3.){
      vec2 p=cells(q*12.);
      diffuseColor.rgb*=.71+.31*smoothstep(.06,.27,p.y-p.x);
      diffuseColor.rgb+=vec3(.11,.021,.01)*(1.-smoothstep(.06,.13,p.x));
    }else if(kind==2.){
      diffuseColor.rgb*=.94+.08*cos(q.y*13.+sin(q.x*10.))+.03*a;
    }else if(kind==10.||kind==9.||kind==12.||kind==5.||kind==8.||kind==1.||kind==6.){
      q+=.013*vec2(cos(q.y*32.+q.x*12.),sin(q.x*18.-q.y*9.));
      vec2 p=cells(q*(kind==10.?13.:42.));
      if(kind==10.){
        vec2 flour=cells(q*37.);
        diffuseColor.rgb*=1.-.33*smoothstep(.15,.55,flour.y-flour.x);
      }
      float air=smoothstep(.23,.71,p.y-p.x)*(.6+.4*smoothstep(.02,.24,p.x));
      diffuseColor.rgb*=1.-air*(kind==10.?.77:kind==9.?.13:.38);
      if(kind==9.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.09,.01),smoothstep(.36,.417,q.y));
      if(kind==8.){
        float roll=abs(fract(q.x*3.93+.28+.048*sin(q.y*16.+q.x*7.))-.5);
        diffuseColor.rgb=mix(vec3(.26,.061,.014),diffuseColor.rgb,smoothstep(.042,.083,roll));
      }
    }else if(kind==11.){
      vec2 p=cells(q*vec2(6.3,5.));
      diffuseColor.rgb=mix(vec3(.083,.022,.005),diffuseColor.rgb,smoothstep(.16,.29,p.x));
    }else if(kind==13.){
      diffuseColor.rgb*=1.+.093*sin(41.*q.y+sin(q.x*9.)*2.)+.07*c;
    }
  }
  float coarse=1.-smoothstep(.005,.017,length(fwidth(local)));
  float subtle=(kind==2.||kind==7.||kind==13.)?.28:1.;
  diffuseColor.rgb*=1.+subtle*coarse*((a-.5)*.24+(b-.5)*.17+(c-.5)*.12-.26*step(.965,a));
`
function createScene(){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,30)
  const group=new T.Group(),opened={value:0}
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.7})
  material.onBeforeCompile=shader=>{
    shader.uniforms.opened=opened
    shader.vertexShader='attribute vec2 layer; varying vec2 part; varying vec3 local;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npart=layer;local=position;')
    shader.fragmentShader=grain+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+bake)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(kind==7.||kind==3.||kind==2.||kind==13.)roughnessFactor=.36;else if(kind==4.)roughnessFactor=.48;')
  }
  scene.add(group,new T.HemisphereLight(0xfffaf4,0xeccba9,1.26))
  for(const [x,y,z,energy] of [[-4,6,3,2.07],[4,2,-4,2.5],[1,-.8,4,.63]]){
    const l=new T.DirectionalLight(0xfff5e9,energy)
    l.position.set(x,y,z)
    scene.add(l)
  }
  camera.position.z=6
  function mount(geo){
    group.clear()
    group.add(...geo.map(g=>new T.Mesh(g,material)))
  }
  return {renderer,scene,camera,group,mount,opened}
}
let main
export async function show(el,id,cut){
  const geo=await geometries(id)
  if(!el.isConnected||!el.closest('dialog[open]'))return
  const {renderer,scene,camera,group,mount,opened}=main??=createScene()
  mount(geo)
  const canvas=renderer.domElement, cross=id===1||id===5
  const reduced=()=>motion.matches
  const baseX=[.62,.65,.46,.66,.85,.51,.42,.71,.88][id]
  const baseY=[.3,-.46,-.46,-.33,-.79,-.35,.27,.25,-.25][id]
  const fit=[.87,.804,.79,.78,.88,.875,.85,.87,.9][id]
  let dx=0,dy=0,zoom=1,drag=null,level=Number(cut),target=level,frame=0,last=0,entrance=reduced()?1:0
  let enabled=true
  const tray=el.closest('.dish')
  el.append(canvas)
  canvas.tabIndex=0
  canvas.setAttribute('aria-label','Вращение модели стрелками или перетаскиванием. Плюс и минус меняют масштаб.')
  // Keep the pivot of each half at its own centre through the entire turn.
  const halves=group.children.map((mesh,k)=>{
    const g=mesh.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    const center=g.boundingBox.getCenter(new T.Vector3())
    const pivot=new T.Group()
    return {mesh,center,pivot,side:k?1:-1}
  })
  for(const {mesh,center,pivot} of halves){
    group.add(pivot)
    pivot.add(mesh)
    mesh.position.copy(center).negate()
  }
  const gap=[.60,.61,.64,.53,.52,.60,.75,.62,.42][id]
  const cutSize=[.77,.77,.71,.74,.85,.77,.62,.73,.85][id]
  const end=new T.Vector3()
  function draw(){
    const t=level, rotate=t*t*(3-2*t)
    const size=T.MathUtils.lerp(fit,cutSize,t)
    group.scale.setScalar(size*zoom*(.86+.14*entrance))
    group.rotation.order='ZXY'
    group.rotation.set(dx+baseX*(1-t),dy+baseY*(1-t)-.76*(1-entrance),[0,.22,0,.14,-.04,0,-.17,0,.1][id]*(1-t))
    group.position.set(0,(.015-(id===7?.052:0))*(1-t),0)
    for(const {pivot,center,side} of halves){
      const theta=cross?side*Math.PI/2:(side<0?Math.PI:0)
      pivot.rotation.set(.26*t,(theta-.12*side)*rotate,-.035*t)
      end.set(.075*side,gap*side,0)
      pivot.position.copy(center).lerp(end,1-(1-t)**2)
      // Lift each section out along the cutting plane before presenting the crumb.
      if(cross)pivot.position.x+=side*.32*Math.sin(Math.PI*t)
      else pivot.position.z-=side*.42*Math.sin(Math.PI*t)
    }
    opened.value=t
    renderer.render(scene,camera)
    el.dataset.cut=String(t>.99)
  }
  function resize(){
    const {clientWidth:w,clientHeight:h}=el
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(2,devicePixelRatio))
    renderer.setSize(w,h,false)
    camera.left=-Math.max(1,w/h)
    camera.right=-camera.left
    camera.top=Math.max(1,h/w)
    camera.bottom=-camera.top
    camera.updateProjectionMatrix()
    draw()
  }
  function tick(now){
    const dt=Math.min(.09,Math.max(0,(now-last)/1000))
    last=now
    const ease=reduced()?1:1-Math.exp(-dt*6.5)
    level=T.MathUtils.clamp(level+Math.sign(target-level)*Math.min(Math.abs(target-level),reduced()?1:dt*1.52),0,1)
    entrance+=(1-entrance)*ease
    if(Math.abs(target-level)<.002)level=target
    if(entrance>.999)entrance=1
    draw()
    if(enabled&&(level!==target||entrance!==1))frame=requestAnimationFrame(tick)
  }
  function play(){
    cancelAnimationFrame(frame)
    if(!enabled||document.hidden)return
    last=performance.now()
    frame=requestAnimationFrame(tick)
  }
  function reset(){
    dx=dy=0
    zoom=1
    draw()
  }
  function magnify(step){
    zoom=T.MathUtils.clamp(zoom+step,.72,1.72)
    draw()
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return
    drag=[e.clientX,e.clientY,dx,dy]
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!drag||!e.isPrimary)return
    dx=drag[2]+(e.clientY-drag[1])*.012
    dy=drag[3]+(e.clientX-drag[0])*.012
    draw()
  }
  canvas.onlostpointercapture=()=>drag=null
  canvas.onkeydown=e=>{
    const f={ArrowLeft:()=>dy-=.2,ArrowRight:()=>dy+=.2,ArrowDown:()=>dx+=.2,ArrowUp:()=>dx-=.2,'+':()=>magnify(.16),'-':()=>magnify(-.16),Home:reset}
    if(Object.hasOwn(f,e.key)){e.preventDefault();f[e.key]();draw()}
  }
  tray.querySelector('[data-zoom="in"]').onclick=()=>magnify(.16)
  tray.querySelector('[data-zoom="out"]').onclick=()=>magnify(-.16)
  tray.querySelector('[data-zoom="reset"]').onclick=reset
  document.addEventListener('visibilitychange',play)
  const observer=new ResizeObserver(resize)
  observer.observe(el)
  resize()
  play()
  return {
    split(value){target=Number(value);reset();play()},
    toggle(value){enabled=value;if(enabled){resize();play()}else cancelAnimationFrame(frame)},
    dispose(){document.removeEventListener('visibilitychange',play);enabled=false;observer.disconnect();cancelAnimationFrame(frame);canvas.remove();canvas.onkeydown=canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=null}
  }
}


