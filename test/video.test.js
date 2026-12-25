
import test from 'node:test'
import assert from 'node:assert/strict'
import {clean,parse} from '../api/video.js'
test('enlaces compartidos',()=>{
 for(const path of ['www.tiktok.com/@autor/video/1234567890123456789','vm.tiktok.com/ZMabc123/','www.tiktok.com/t/ZTabc123/'])assert.equal(clean('Mira https://'+path+'?tracking=1'),'https://'+path)
})
test('dominios ajenos',()=>assert.throws(()=>clean('https://vm.tiktok.com.example.org/ZMabc123/')))
test('solo MP4 sin marca según el proveedor',()=>{
 assert.equal(parse({wmplay:'/video/a'}),undefined)
 assert.equal(parse({play:'https://example.org/video'}),undefined)
 assert.equal(parse({play:'/video/a'}).sd,'https://www.tikwm.com/video/a')
 assert.equal(parse({play:'/video/a',images:['a']}),undefined)
})
test('rechaza páginas sin video y entradas largas',()=>{
 assert.throws(()=>clean('https://www.tiktok.com/explore'))
 assert.throws(()=>clean('https://vm.tiktok.com/ZMabc123/?'+'x'.repeat(2050)))
})
test('conserva dos calidades válidas',()=>{
 const v=parse({play:'/sd',hdplay:'/hd'})
 assert.equal(v.hd,'https://www.tikwm.com/hd')
 assert.equal(v.sd,'https://www.tikwm.com/sd')
})
import {collect} from '../public/links.js'
test('cola normalizada sin duplicados',()=>{
 const link='https://vm.tiktok.com/ZX123456/'
 assert.deepEqual(collect(link+'?foo=1\n'+link+' https://abc.example.com'),{links:[link],invalid:1,duplicates:1})
})
test('rechaza archivos inseguros o vacíos',()=>{
 for(const play of ['javascript:alert(1)','http://tikwm.com/test','//example.org/demo','null',' '])assert.equal(parse({play}),undefined)
})
import handler from '../api/video.js'
test('API conserva calidad y elimina seguimiento antes de consultar',async t=>{
 let response
 const res={writeHead(status){this.status=status},end(s){response=JSON.parse(s)}}
 const req={method:'POST',headers:{'content-type':'application/json'},body:{url:'https://vm.tiktok.com/ZTabcdef/?tracking=1'}}
 t.mock.method(globalThis,'fetch',async url=>{
  assert.equal(new URL(url).searchParams.get('url'),'https://vm.tiktok.com/ZTabcdef/')
  return Response.json({code:0,data:{play:'/sd',hdplay:'/hd'}})
 })
 await handler(req,res)
 assert.equal(res.status,200)
 assert.equal(response.hd,'https://www.tikwm.com/hd')
})
test('límite de consultas, galería, caída y origen ajeno',async t=>{
 const req={method:'POST',headers:{'content-type':'application/json'},body:{url:'https://vm.tiktok.com/ZTabcdef/'}}
 const res={writeHead(status){this.status=status},end(){}}
 const list=[new Response(null,{status:429}),Response.json({data:{images:['img']}}),new Response(null,{status:503})]
 t.mock.method(globalThis,'fetch',async()=>list.shift())
 for(const status of [429,422,502]){
  await handler(req,res)
  assert.equal(res.status,status)
 }
 req.headers['sec-fetch-site']='cross-site'
 await handler(req,res)
 assert.equal(res.status,405)
})
