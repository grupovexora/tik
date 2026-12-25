import http from 'node:http'
import fs from 'node:fs'
import handler from './api/video.js'
http.createServer(async(req,res)=>{
 if(req.url==='/api/video'){
 let s=''
 for await(const b of req){s+=b;if(s.length>8192)return res.end()}
 try{req.body=JSON.parse(s)}catch{}
 return handler(req,res)
 }
 const path=req.url==='/'?'/index.html':req.url
 if(!['/index.html','/app.js','/links.js','/style.css'].includes(path)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',path.endsWith('js')?'text/javascript':path.endsWith('css')?'text/css':'text/html')
 res.end(fs.readFileSync('public'+path))
}).listen(3000,'127.0.0.1')
