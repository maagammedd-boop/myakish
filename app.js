import {products,categories,nutrition} from './catalog.js'
const $=s=>document.querySelector(s)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const page=location.pathname.endsWith("/menu.html")?'menu':'home'
let cuts=false
function facts(values,short=false){
  const labels=short?['ккал','Б','Ж','У']:['ккал','Белки','Жиры','Углеводы']
  return '<div class="facts '+(short?'mini':'')+'">'+values.map((v,i)=>
    `<span><b>${v.toLocaleString('ru-RU')}${i&&!short?' г':''}</b> ${labels[i]}</span>`
  ).join('')+'</div>'
}
const portion=p=>nutrition([[p.id,p.weight]])
const modelled=p=>!p.photo||p.id<9
const asset=(p,cut=false)=>'./assets/'+(cut?'cut':'')+p.id+'.webp'
function safe(value){
  return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
$('#'+page).hidden=false
if(page==='menu')document.title='Меню пекарни — Мякиш'
$(page==='menu'?'#menuToggle':'#homeLink').setAttribute('aria-current','page')
const link=i=>i?'./menu.html?cat='+i:'./menu.html'
$('#choices').innerHTML=categories.map((name,i)=>`<a href="${link(i)}">${name}</a>`).join('')
function dropdown(show){
  $('#choices').hidden=!show
  $('#menuToggle').setAttribute('aria-expanded',show)
}
function navigation(show){
  $('#nav').classList.toggle('open',show)
  $('#burger').setAttribute('aria-expanded',show)
}
$('#menuToggle').onclick=()=>dropdown($('#choices').hidden)
$('#burger').onclick=()=>navigation(!$('#nav').classList.contains('open'))
document.addEventListener('click',e=>{
  if(!e.target.closest('.dropdown'))dropdown(false)
  if(!e.target.closest('#burger,.dropdown'))navigation(false)
})
document.addEventListener('keydown',e=>{if(e.key==='Escape'){dropdown(false);navigation(false)}})
const cart=$('#cart'),detail=$('#detail'),toast=$('#toast')
const close='<button class="close" aria-label="Закрыть">×</button>'
let timer,state
function notify(message){
  clearTimeout(timer)
  ;(document.querySelector('dialog[open]')||document.body).append(toast)
  toast.textContent=message
  toast.classList.add('show')
  timer=setTimeout(()=>toast.classList.remove('show'),3000)
}
import {demo} from './cart.js'
async function request(path,data){
  const result=await demo(path,data)
  if(result.cart){
    state=result
    $('#count').textContent=Object.values(state.cart).reduce((a,b)=>a+b,0)
    $('#basket').setAttribute('aria-label','Корзина, товаров '+$('#count').textContent)
  }
  return result
}
let queue=Promise.resolve()
function task(action){
  queue=queue.then(action).catch(e=>notify(e.message))
}
task(()=>request('session'))
window.addEventListener('pageshow',e=>{if(e.persisted)task(()=>request('session'))})
function quantity(i){
  return `<div class="qty"><button data-minus="${i}" aria-label="Убрать одну штуку">−</button>${state.cart[i]}<button data-plus="${i}" aria-label="Добавить ещё">+</button></div>`
}
function renderCart(){
  const rows=Object.entries(state.cart).filter(([id])=>products[id])
  let sum=0
  cart.innerHTML=close+'<h2>Корзина</h2>'+rows.map(([i,n])=>{
    const p=products[i]
    sum+=p.price*n
    return `<div class="cartrow"><img alt="" src="${asset(p)}"><div>${safe(p.name)}<small>${p.price*n} ₽</small></div>${quantity(i)}</div>`
  }).join('')+(rows.length?`<div class="total-food">Примерно на всю корзину${facts(nutrition(rows.map(([i,n])=>[i,n*products[i].weight])))}</div><div class="buy">Итого <b>${sum} ₽</b></div><p><strong>Это не настоящий заказ.</strong> Все действия останутся в этом браузере. Оплаты, доставки и выдачи нет.</p><button id="order" class="cta">Оформить пробный заказ</button>`:'<p>Здесь пока пусто. Загляните в меню и выберите что-нибудь к чаю.</p><a class="cta" href="./menu.html">Смотреть меню</a>')
}
$('#basket').onclick=()=>task(async()=>{
  await request('session')
  renderCart()
  cart.showModal()
})
let viewer=null
detail.addEventListener('close',()=>{if(!detail.open){viewer?.dispose();viewer=null}})
function openProduct(i,cut=cuts){
  viewer?.dispose()
  viewer=null
  const p=products[i]
  if(!p)return
  detail.innerHTML=close+`<div class="dish">
    <div class="display">
    <div class="pair"><img src="${asset(p)}" alt="${safe(p.name)}"><img src="${asset(p,true)}" alt="${safe(p.name)} в разрезе"></div>
    <div class="object"></div>
    <div class="zoom" hidden><button data-zoom="out" aria-label="Отдалить">−</button><button data-zoom="in" aria-label="Приблизить">+</button><button data-zoom="reset" aria-label="Сбросить поворот и масштаб">↺</button></div>
    <button id="mode" hidden>Фото</button>
    <span class="guide" role="status">Загружаем 3D…</span></div>
    <div class="switch" id="view"><button>Целиком</button><button>В разрезе</button></div>
    <div class="details"><div class="eyebrow">${categories[p.category]} · ${p.weight} г</div><h3 id="product-name">${safe(p.name)}</h3><p>${safe(p.description)}</p>
    <div class="switch" id="unit"><button>Порция · ${p.weight} г</button><button>100 г</button></div>
    <div id="values"></div><small>Примерные значения КБЖУ</small>
    <button class="cta" data-plus="${i}">В корзину · ${p.price} ₽</button></div></div>`
  function tabs(id,initial,select){
    const buttons=[...$(id).children]
    function choose(index){
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',j===index))
      select(index)
    }
    buttons.forEach((b,j)=>b.onclick=()=>choose(j))
    choose(initial)
  }
  tabs('#view',Number(cut&&modelled(p)),index=>{
    cut=Boolean(index)
    viewer?.split(cut)
    const pair=detail.querySelector('.pair')
    pair.classList.toggle('cut',Boolean(index))
    ;[...pair.children].forEach((img,j)=>img.setAttribute('aria-hidden',index!==j))
  })
  tabs('#unit',0,index=>$('#values').innerHTML=facts(nutrition([[i,index?100:p.weight]])))
  detail.showModal()
  detail.scrollTop=0
  const stage=detail.querySelector('.object'),panel=detail.querySelector('.display')
  const mode=$('#mode'),guide=panel.querySelector('.guide')
  if(!modelled(p)){
    $('#view').hidden=guide.hidden=true
    panel.style.gridRow='span 2'
    return
  }
  import("./assets/atelier.js").then(module=>module.show(stage,p.template??i,cut)).then(instance=>{
    if(!instance)return
    viewer=instance
    mode.hidden=false
    const switchMode=active=>{
      panel.classList.toggle('three',active)
      mode.textContent=active?'Фото':'В 3D'
      panel.querySelector('.zoom').hidden=!active
      guide.textContent=active?'Потяните, чтобы повернуть':''
      viewer.toggle(active)
    }
    mode.onclick=()=>switchMode(!panel.classList.contains('three'))
    switchMode(true)
    viewer.split(cut)
  }).catch(()=>{guide.textContent='3D недоступно · показано фото'})
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button')
  if(e.target.matches('dialog')){
    const r=e.target.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()
  }
  if(!btn)return
  const {plus,minus,item}=btn.dataset
  if(btn.matches('.close'))btn.closest('dialog').close()
  if(item!=null)openProduct(+item)
  if(plus!=null||minus!=null)task(async()=>{
    const i=Number(plus??minus)
    await request('cart',{id:i,delta:plus!=null?1:-1})
    if(cart.open)renderCart()
    else{
      detail.close()
      notify(products[i].name+' в корзине · '+state.cart[i]+' шт.')
      if(!reduced.matches)$('#count').animate([{transform:'scale(1.45)'},{transform:'scale(1)'}],{duration:420})
    }
  })
  if(btn.id==='order'){
    btn.disabled=true;btn.textContent="Оформляем…";cart.querySelectorAll(".qty button").forEach(b=>b.disabled=true)
    task(async()=>{
      try{
        const r=await request('checkout',{})
        cart.innerHTML=close+'<h2>Готово! Это демонстрация</h2><p>Пробный заказ № '+r.number+' на сумму '+r.total+' ₽ оформлен только в этом браузере. Данные не отправлены в пекарню. Оплаты и выдачи нет.</p><a class="cta" href="./menu.html">Вернуться в меню</a>'
      }finally{btn.disabled=false;btn.textContent="Оформить пробный заказ";cart.querySelectorAll(".qty button").forEach(b=>b.disabled=false)}
    })
  }
})
const likes=new Set()
function readLikes(){
  likes.clear()
  try{
    for(const id of JSON.parse(localStorage.getItem('myakish.likes')||'[]'))
      if(Number.isInteger(id)&&products[id])likes.add(id)
  }catch{}
}
readLikes()
const savedPage=()=>page==='menu'&&new URLSearchParams(location.search).has('saved')
function refreshLikes(){
  $('#saved').classList.toggle('filled',likes.size>0)
  $('#saved').setAttribute('aria-label','Избранное, товаров '+likes.size)
  document.querySelectorAll('[data-like]').forEach(btn=>{
    const id=Number(btn.dataset.like)
    btn.setAttribute('aria-pressed',likes.has(id))
    btn.setAttribute('aria-label',(likes.has(id)?'Убрать из избранного — ':'В избранное — ')+products[id].name)
  })
}
refreshLikes()
$('#saved').onclick=()=>location.assign(savedPage()?'./menu.html':'./menu.html?saved=1')
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-like]')
  if(!btn)return
  const id=Number(btn.dataset.like)
  if(likes.has(id))likes.delete(id)
  else likes.add(id)
  try{localStorage.setItem('myakish.likes',JSON.stringify([...likes]))}
  catch{notify('Избранное доступно только до обновления страницы')}
  if(savedPage())filter()
  refreshLikes()
})
function syncLikes(){
  readLikes()
  if(savedPage())filter()
  refreshLikes()
}
window.addEventListener('storage',syncLikes)
window.addEventListener('pageshow',e=>{if(e.persisted)syncLikes()})
function cards(target,items){
  target.innerHTML=items.map(p=>`<article class="product">
    <button class="select" data-item="${p.id}">
      <div class="photo pair ${cuts?'cut':''}">
        <img src="${asset(p)}" loading="lazy" alt="">
        <img src="${asset(p,true)}" loading="lazy" alt="">
        ${!modelled(p)?'':'<span class="badge"><svg><use href="#cube"/></svg> 3D</span>'}
      </div>
      <h3>${safe(p.name)}</h3>
    </button>
    <button class="like" data-like="${p.id}"><svg><use href="#heart"/></svg></button>
    ${facts(portion(p),true)}
    <div class="buy"><span>${p.price} ₽ <small>${p.weight} г</small></span><button class="add" data-plus="${p.id}" aria-label="Добавить в корзину — ${safe(p.name)}">+</button></div>
  </article>`).join('')||'<div class="empty"><p>Здесь появится выпечка, которую вы отметите сердечком.</p><a class="cta" href="./menu.html">Смотреть меню</a></div>'
  target.querySelectorAll('article').forEach((el,i)=>el.style.animationDelay=Math.min(i,8)*.045+'s')
  refreshLikes()
}
function filter(){
  const n=Number(new URLSearchParams(location.search).get('cat'))
  const cat=categories[n]?n:0
  $('#menu h1').textContent=savedPage()?'Избранное':'Меню пекарни'
  document.title=$('#menu h1').textContent+' — Мякиш'
  $('#filters').innerHTML=savedPage()?'<a href="./menu.html">← Вернуться в меню</a>':categories.map((name,i)=>`<button data-cat="${i}" aria-pressed="${cat===i}">${name}</button>`).join('')
  cards($('#list'),products.filter(p=>p&&(savedPage()?likes.has(p.id):!cat||cat===p.category)))
  if(!$('#list .product')&&!savedPage())$('#list').innerHTML='<div class="empty">Сейчас в этом разделе нет выпечки.</div>'
  $('#allCut').hidden=!$('#list .badge')
}
if(page==='menu'){
  $('#allCut').onclick=e=>{
    cuts=!cuts
    e.currentTarget.setAttribute('aria-pressed',cuts)
    $('#allCut span').textContent=cuts?'Целиком':'В разрезе'
    document.querySelectorAll('.photo').forEach(el=>el.classList.toggle('cut',cuts))
  }
  $('#filters').onclick=e=>{
    if(!e.target.matches('button'))return
    const index=+e.target.dataset.cat
    history.pushState(null,'',link(index))
    filter()
    $('#filters').children[index].focus({preventScroll:true})
  }
  addEventListener('popstate',filter)
  filter()
}
if(page==='home'){
  const pastry=$('#pastry'), images=[...pastry.children]
  let index=0,touch=null,swiped=false,slides=[]
  function update(){
    const p=slides[index]
    $('#heroCut').hidden=!p
    $('.controls').hidden=slides.length<2
    if(!p)return
    $('#heroFood').innerHTML='<b>'+safe(p.name)+'</b><small>'+(modelled(p)?'Смотреть в 3D':'Подробнее')+' · '+p.price+' ₽</small>'+facts(portion(p),true)
    images.forEach((img,j)=>{
      img.classList.toggle('present',j===index)
      img.setAttribute('aria-hidden',j!==index)
    })
    $('#current').textContent='0'+(index+1)
    $('.pager').lastChild.textContent='0'+slides.length
    $('.pager i').style.setProperty('--parts',slides.length)
    $('.pager i').style.setProperty('--offset',index*100+'%')
  }
  function showcase(){
    const visible=products.filter(Boolean)
    slides=[1,0,3].map(i=>products[i]).filter(Boolean)
    if(!slides.length)slides=visible.slice(0,3)
    index=0
    images.forEach((img,j)=>{
      const p=slides[j]
      img.hidden=!p
      if(!p){img.removeAttribute('src');return}
      const wide=[1,0,3].includes(p.id)&&!p.photo
      img.classList.toggle('square-shot',!wide)
      img.src=wide?'./assets/sunrise'+p.id+'.webp':asset(p)
      img.alt=p.name
    })
    update()
    const mac=products[6]
    $('#macaron').hidden=!mac
    document.querySelector('a[href="./#macaron"]').hidden=!mac
    if(mac)$('#recipeFood').innerHTML='В одной порции · '+mac.weight+' г'+facts(portion(mac))
    const picks=[...new Set([0,4,3,7].map(i=>products[i]).filter(Boolean).concat(visible))].slice(0,4)
    $('.favorites').hidden=!picks.length
    cards($('#picks'),picks)
  }
  showcase()
  addEventListener('catalog-change',showcase)
  function slide(dir){
    if(!slides.length)return
    index=(index+dir+slides.length)%slides.length
    update()
  }
  const showSlide=cut=>{if(slides[index])openProduct(slides[index].id,cut)}
  $('#heroCut').onclick=()=>showSlide(true)
  $('#next').onclick=()=>slide(1)
  $('#prev').onclick=()=>slide(-1)
  pastry.onclick=()=>{if(!swiped)showSlide(false)}
  pastry.onpointerdown=e=>{touch=e.isPrimary?e.clientX:null;swiped=false}
  pastry.onpointercancel=()=>touch=null
  pastry.onpointerup=e=>{
    if(touch!==null&&Math.abs(e.clientX-touch)>48){
      slide(e.clientX<touch?1:-1)
      swiped=true
    }
    touch=null
  }
  const lazy=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting)){
      lazy.disconnect()
      import('./flight.js').catch(()=>$('#about').classList.add('still'))
    }
  },{rootMargin:'320px'})
  lazy.observe($('#macaron'))
  lazy.observe($('#about'))
}
$('#replay').onclick=()=>window.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'})
addEventListener('catalog-change',()=>{
  readLikes()
  if(page==='menu')filter()
  if(detail.open)detail.close()
  task(async()=>{
    await request('session')
    if(cart.open&&$('#order'))renderCart()
    refreshLikes()
  })
})
if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'})
document.querySelector('#recipeCut').onclick=e=>{e.stopPropagation();openProduct(6,true)}
