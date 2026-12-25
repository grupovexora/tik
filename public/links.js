export function clean(input){
 if(typeof input!=="string"||input.length>2048)throw Error()
 const url=new URL(String(input).match(/https:\/\/[^\s<>"]+/i)?.[0])
 if(!['www.tiktok.com','tiktok.com','m.tiktok.com','vm.tiktok.com','vt.tiktok.com'].includes(url.hostname)||url.username||url.password||url.port||!/^\/(?:@[\w.-]+\/video\/\d{10,22}|(?:t\/)?[\w-]{5,32}|v\/\d+\.html)\/?$/.test(url.pathname)) throw Error()
 if(!/^\/(?:@|t\/|v\/)/.test(url.pathname)&&!['vm.tiktok.com','vt.tiktok.com'].includes(url.hostname))throw Error()
 return url.origin+url.pathname
}
export function collect(text){
 const found=text.match(/https?:\/\/[^\s<>"]+/gi)||[]
 const links=new Set()
 let invalid=0
 for(const raw of found){
  try{links.add(clean(raw.replace(/[.,!?)]+$/,'')))}catch{invalid++}
 }
 return {links:[...links],invalid,duplicates:found.length-invalid-links.size}
}
