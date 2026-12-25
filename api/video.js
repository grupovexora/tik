import {clean} from '../public/links.js'
export {clean}
function media(path){
 if(typeof path!=='string'||!path.trim())return
 try{
 if(!/^(https:\/\/|\/)/.test(path))return
 const u=new URL(path,'https://www.tikwm.com')
 if(u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&/(^|\.)(tikwm\.com|tiktokcdn\.com|tiktokcdn-us\.com|tiktokv\.com|tiktok\.com|byteoversea\.com|tiktokcdn-eu\.com)$/.test(u.hostname))return u.href
 }catch{}
}
export function parse(data,url){
 if(!data||data.images?.length)return
 const hd=media(data.hdplay),sd=media(data.play)
 if(!hd&&!sd)return
 return {url,hd,sd,title:String(data.title||'Video de TikTok').slice(0,160),author:String(data.author?.unique_id||'TikTok').slice(0,64)}
}
export default async function handler(req,res){
 function send(code,obj){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
 if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')||req.headers['sec-fetch-site']==='cross-site')return send(405,{error:'Solicitud no admitida.'})
 let url
 try{url=clean(req.body.url)}catch{return send(400,{error:'Pega el enlace público de un video de TikTok.'})}
 try{
 const r=await fetch('https://www.tikwm.com/api/?'+new URLSearchParams({url,hd:'1'}),{signal:AbortSignal.timeout(22000),redirect:'error'})
 if(r.status===429)return send(429,{error:'TikWM recibió demasiadas consultas. Espera unos minutos antes de reintentar.'})
 if(!r.ok)throw Error()
 const response=await r.json()
 if(response.data?.images?.length)return send(422,{error:'Esta publicación es una galería de fotos. Elige un video.'})
 const result=response.code===0&&parse(response.data,url)
 if(!result)return send(422,{error:'TikWM no devolvió un MP4 compatible. Comprueba el enlace o inténtalo más tarde.'})
 send(200,result)
 }catch{send(502,{error:'TikWM no responde. Vuelve a intentar en unos minutos.'})}
}
