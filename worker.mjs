import {member,manage} from './members.mjs';
import {publicRoutes,manageRoutes} from './routes.mjs';
const cookie='__Host-bmw', ttl=1800;
const hash=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const reply=(body,status=200,token)=>Response.json(body,{status,headers:{
 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
 ...(token===undefined?{}:{'Set-Cookie':cookie+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(token?ttl:0)})
}});
export default {
 fetch(req,env){
  const u=new URL(req.url);
  if(!u.pathname.startsWith('/api/')) return new Response(null,{status:404});
  if(req.method!=='GET' && (req.method!=='POST'||req.headers.get('Origin')!==u.origin||req.headers.get('Content-Type')!=='application/json'))return reply({},403);
  return env.CLUB.get(env.CLUB.idFromName('bmw')).fetch(req);
 }
};
export class Club {
 constructor(ctx,env){this.ctx=ctx;this.env=env}
 async fetch(req){
  const path=new URL(req.url).pathname, post=req.method==='POST', db=this.ctx.storage;
  const get=key=>db.kv.get(key);
  if(!post&&path==='/api/texts')return reply(get('texts')||{});
  if(!post&&path==='/api/routes')return publicRoutes(this.ctx);
  const key=this.env.BMW_ADMIN_KEY;
  if(!key||Array.from(key.trim()).length<12)return reply({},503);
  const id=req.headers.get('Cookie')?.match(/(?:^|; *)__Host-bmw=([a-f0-9-]{36})(?:;|$)/)?.[1];
  const fingerprint=String(await hash(key));
  let data;
  if(post){
   if(Number(req.headers.get('content-length')||0)>24000)return reply({},413);
   try{data=await req.json()}catch{return reply({},400)}
  }
  if(path.startsWith('/api/member/'))return member(this.ctx,req,path,data);
  if(post&&path==='/api/login'){
   const attempt=await hash(typeof data?.key==='string'?data.key:'');
   const expected=await hash(key);
   const now=Date.now();
   const failures=(get('fails')||[]).filter(t=>t>now-300000);
   if(failures.length>=10)return reply({},429);
   if(!crypto.subtle.timingSafeEqual(attempt,expected)){
    db.kv.put('fails',[...failures,now]);return reply({},401);
   }
   const token=crypto.randomUUID();
   db.kv.put('session',{token,fingerprint,until:now+ttl*1000});
   db.kv.delete('fails');
   return reply({ok:true},200,token);
  }
  const session=get('session');
  if(!session||session.token!==id||session.until<=Date.now()||session.fingerprint!==fingerprint)return reply({},401,'');
  if(path==='/api/members')return manage(this.ctx,req,data,session);
  if(path==='/api/routes-admin')return manageRoutes(this.ctx,req,data,session);
  if(!post&&path==='/api/session')return reply({until:session.until});
  if(post&&path==='/api/logout'){db.kv.delete('session');return reply({},200,'')}
  if(post&&path==='/api/save'){
   const {page,es,ca,revision}=data||{};
   if(!['club','hazte-socio','rutas','noticias','contacto','ventajas','tienda'].includes(page)||
    ![es,ca].every(v=>typeof v==='string'&&v.trim()&&v.length<=2500))return reply({},400);
   const texts=get('texts')||{};
   if(revision!==(texts[page]?.revision||0))return reply({},409);
   texts[page]={es:es.trim(),ca:ca.trim(),revision:revision+1};
   db.kv.put('texts',texts);return reply(texts);
  }
  return reply({},404);
 }
}
