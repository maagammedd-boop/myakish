import {products} from './catalog.js'

// This public portfolio has no accounts or privileged operations.
const storageKey='myakish.demo.basket'
let fallback={}
export function demo(action,data){
  let saved=fallback
  try{saved=JSON.parse(sessionStorage.getItem(storageKey)||'{}')}catch{}
  const cart={}
  for(const p of products){
    const n=saved?.[p.id]
    if(Number.isInteger(n)&&n>=1&&n<=20)cart[p.id]=n
  }
  const result={cart}
  if(action==='cart'){
    const {id,delta}=data
    if(!Number.isInteger(id)||!products[id]||![1,-1].includes(delta))throw Error('Проверьте выбранное изделие')
    const next=(cart[id]||0)+delta
    if(next<0||next>20)throw Error('Можно добавить до 20 штук')
    if(next)cart[id]=next
    else delete cart[id]
  }else if(action==='checkout'){
    result.total=products.reduce((sum,p)=>sum+(cart[p.id]||0)*p.price,0)
    if(!result.total)throw Error('Корзина пуста')
    result.number=crypto.randomUUID().slice(0,8).toUpperCase()
    result.cart={}
  }else if(action!=='session')throw Error('Действие недоступно')
  fallback=result.cart
  try{sessionStorage.setItem(storageKey,JSON.stringify(result.cart))}catch{}
  return result
}
