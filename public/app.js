import {collect,clean} from './links.js'
const $=id=>document.getElementById(id),video=document.querySelector('video'),dialog=document.querySelector('dialog')
const say=s=>$('status').textContent=s
let history=[],busy=false,controller,timer,author
const bar=document.querySelector('progress')
$('help').onclick=()=>$('guide').showModal()
$('cancel').onclick=()=>controller?.abort()
function start(ms){
 lock(true)
 controller=new AbortController()
 timer=setTimeout(()=>controller.abort(new DOMException('Tiempo agotado','TimeoutError')),ms)
 return controller.signal
}
function stopped(){
 if(!controller.signal.aborted)return false
 say(controller.signal.reason.name==='TimeoutError'?'Tiempo agotado. Vuelve a intentarlo.':'Operación cancelada.')
 return true
}
let queue=[],current=-1,selected=null,notice=''
function pasteLabel(){$('paste').textContent=$('url').value?'Limpiar':'Pegar'}

try{const h=JSON.parse(localStorage.tikvx);if(Array.isArray(h))history=h.filter(x=>{try{return x&&typeof x.title==='string'&&clean(x.url)===x.url}catch{return false}})}catch{}
function remember(){
 try{localStorage.tikvx=JSON.stringify(history)}
 catch{say('El navegador no permite guardar la biblioteca. Los cambios solo durarán esta sesión.')}
}
function updateStar(){
 const active=!!history.find(x=>x.url===selected?.url)?.fav
 $('star').textContent=active?'★ Favorito':'☆ Favorito'
 $('star').setAttribute('aria-pressed',active)
 $('star').hidden=$('private').checked
}
$('private').onchange=updateStar
$('star').onclick=()=>{
 if(!selected||$('private').checked)return
 let item=history.find(x=>x.url===selected.url)
 if(!item){item={...selected};history.unshift(item)}
 item.fav=!item.fav
 remember();updateStar()
}
$('copy').onclick=async()=>{
 const url=selected.url
 try{await navigator.clipboard.writeText(url);say('Enlace de TikTok copiado.')}
 catch{prompt('Copia el enlace original',url)}
}
function renderQueue(){
 $('batch').hidden=queue.length<2&&!notice
 $('count').textContent=queue.length+' en cola · '+queue.filter(x=>x.status==='✓').length+' solicitudes de descarga'+notice
 $('queue').replaceChildren()
 queue.forEach((item,i)=>{
  const btn=document.createElement('button')
  btn.textContent=(i+1)+' '+item.status
  btn.title=item.title||item.url
  btn.setAttribute('aria-label','Consultar video '+(i+1)+' '+btn.title)
  btn.setAttribute('aria-current',i===current)
  btn.disabled=busy
  btn.onclick=()=>openVideo(i)
  $('queue').append(btn)
 })
}
$('empty').onclick=()=>{$('url').value='';$('url').oninput();$('url').focus()}

function lock(value){
 busy=value;renderQueue()
 $('working').hidden=!value
 bar.removeAttribute('value')
 if(!value)clearTimeout(timer)
 $('private').disabled=value
 for(const id of ['empty','historyBtn','submit','url','paste','save','quality'])$(id).disabled=value
}
function reset(){
 selected=null;say('')
 $('result').hidden=$('fallback').hidden=true
 video.removeAttribute('src');video.load()

}
$('url').oninput=()=>{
 queue=[];current=-1;notice='';renderQueue();reset();pasteLabel()
 const n=collect($('url').value).links.length
 $('url').rows=Math.min(4,Math.max(n,$('url').value.split('\n').length))
 $('submit').textContent=n>1?'Abrir cola ('+n+') →':'Buscar video →'
}
$('url').onkeydown=e=>{
 if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();$('form').requestSubmit()}
}
$('paste').onclick=async()=>{
 if($('url').value){$('url').value='';$('url').oninput();$('url').focus();return}
 try{const text=await navigator.clipboard.readText();if(!busy){$('url').value=text;$('url').oninput()}}
 catch{$('url').focus();say('Mantén presionado el campo y elige Pegar.')}
}
$('form').onsubmit=async e=>{
 e.preventDefault();if(busy)return
 const {links,invalid,duplicates}=collect($('url').value)
 if(!links.length)return say('Pega el enlace público de un video de TikTok.')
 if(links.length>10)return say('Puedes consultar hasta 10 videos distintos por cola.')
 notice=(invalid?' · '+invalid+' inválidos':'')+(duplicates?' · '+duplicates+' repetidos':'')
 queue=links.map(url=>({url,status:''}))
 openVideo(0)
}
async function openVideo(i){
 if(busy)return
 current=i
 const item=queue[i]
 item.status='…'
 reset();pasteLabel();const signal=start(27000);say('Buscando versiones disponibles…')
 try{
 const r=await fetch('/api/video',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:item.url}),signal})
 if(!r.headers.get('content-type')?.includes('application/json'))return say('No se encontró la API. Comprueba que el proyecto incluye api/video.js.')
 const data=await r.json()
 author=data.author
 if(!r.ok)return say(data.error||'Error del servidor.')
 item.status=item.requested?'✓':'▶';item.title=data.title
 selected={url:data.url,title:data.title,author:data.author,date:Date.now()}
 const q=$('quality');q.replaceChildren()
 if(data.hd)q.add(new Option('MP4 · Alta calidad',data.hd))
 if(data.sd&&data.sd!==data.hd)q.add(new Option('MP4 · Estándar',data.sd))
 $('result').hidden=false
 document.querySelector('h2').textContent=data.title
 q.onchange=()=>{
 say('');$('fallback').hidden=true
 $('meta').textContent='@'+data.author
 video.onloadedmetadata=()=>$('meta').textContent='@'+data.author+' · '+video.videoWidth+' × '+video.videoHeight+' px'+(Number.isFinite(video.duration)?' · '+Math.round(video.duration)+' s':'')
 video.onerror=()=>{if(video.hasAttribute('src'))$('meta').textContent='Vista previa no disponible. Prueba otra calidad.'}
 video.src=q.value
 }
 q.onchange()
 if(!$('private').checked){
 const fav=!!history.find(x=>x.url===data.url)?.fav
 let regular=0
 history=[{...selected,fav},...history.filter(x=>x.url!==data.url)].filter(h=>h.fav||++regular<=50)
 remember()
 }
 updateStar()
 $('result').scrollIntoView({block:'nearest'})
 }catch{if(!stopped())say('No se pudo conectar. Comprueba la red y vuelve a intentarlo.')}finally{
 if(item.status==='…')item.status=signal.aborted?'↻':'!'
 lock(false)
 }
}
$('save').onclick=async()=>{
 const signal=start(90000)
 $('fallback').hidden=true
 say('Preparando el MP4…')
 const url=$('quality').value
 try{
 const r=await fetch(url,{signal})
 if(!r.ok)throw Error()
 const began=performance.now()
 const total=Number(r.headers.get('content-length')),limit=150000000
 const reader=r.body.getReader(),parts=[]
 let size=0
 if(total>limit){await reader.cancel();throw Error()}
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  size+=value.length
  if(size>limit){await reader.cancel();throw Error()}
  parts.push(value)
  if(total)bar.value=Math.min(1,size/total)
  say('Recibidos '+(size/1e6).toFixed(1)+' MB'+(total?' de '+(total/1e6).toFixed(1)+' MB':'')+' · '+(size/1000/Math.max(1,performance.now()-began)).toFixed(2)+' MB/s')
 }
 const blob=new Blob(parts,{type:'video/mp4'})
 if(await blob.slice(4,8).text()!=='ftyp')throw Error()
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='VeXora-'+author.replace(/[^a-zA-Z0-9_-]/g,'')+'-'+Date.now()+'.mp4'
 signal.throwIfAborted();a.click();queue[current].requested=true;queue[current].status='✓';setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 say('Descarga solicitada. Revisa las descargas de tu navegador.')
 }catch{
 if(stopped())return
 $('fallback').href=url;$('fallback').hidden=false
 say('Abre el video y usa el menú del navegador para guardarlo. Si el enlace venció, busca de nuevo.')
 }finally{lock(false)}
}
function filtered(){
 const term=$('search').value.trim().toLowerCase()
 return history.filter(h=>(!$('only').checked||h.fav)&&[h.title,h.author,h.url].join(' ').toLowerCase().includes(term))
}
function renderHistory(){
 const rows=filtered()
 $('list').textContent=rows.length?'':history.length?'Sin coincidencias.':'Aún no hay consultas guardadas.'
 $('clear').disabled=!history.some(x=>!x.fav)
 $('export').disabled=!rows.length
 for(const h of rows){
 const row=document.createElement('div');row.className='row'
 const b=document.createElement('button');b.textContent=h.title
 const meta=document.createElement('small')
 meta.textContent=[h.author?'@'+h.author:'',h.date?new Date(h.date).toLocaleDateString('es-GT'):''].filter(Boolean).join(' · ')
 b.append(meta)
 b.onclick=()=>{dialog.close();$('url').value=h.url;$('url').oninput();$('form').requestSubmit()}
 const star=document.createElement('button')
 star.textContent=h.fav?'★':'☆';star.setAttribute('aria-label',(h.fav?'Quitar de favoritos ':'Marcar favorito ')+h.title)
 star.onclick=()=>{h.fav=!h.fav;remember();renderHistory()}
 const del=document.createElement('button');del.textContent='×';del.setAttribute('aria-label','Eliminar '+h.title)
 del.onclick=()=>{history=history.filter(x=>x!==h);remember();renderHistory()}
 row.append(b,star,del);$('list').append(row)
 }
}
$('export').onclick=()=>{
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([filtered().map(h=>h.url).join('\n')],{type:'text/plain'}))
 link.download='VeXora-enlaces.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
$('search').oninput=$('only').onchange=renderHistory
$('historyBtn').onclick=()=>{renderHistory();dialog.showModal()}
dialog.onclose=updateStar
$('close').onclick=()=>dialog.close()
$('clear').onclick=()=>{if(confirm('¿Borrar todas las consultas excepto los favoritos?')){history=history.filter(h=>h.fav);remember();renderHistory()}}
