const cookie='__Host-bmw-member';
const life=3600;
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const out=(data,status=200,token)=>Response.json(data,{status,headers:{
 'Cache-Control':'private, no-store',
 ...(token===undefined?{}:{'Set-Cookie':cookie+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(token?life:0)})
}});
const normalize=v=>typeof v==='string'?v.trim().toUpperCase():'';
function database(ctx){
 const sql=ctx.storage.sql;
 sql.exec('CREATE TABLE IF NOT EXISTS members (num TEXT PRIMARY KEY, name TEXT NOT NULL, secret TEXT, session TEXT UNIQUE, expiry INTEGER, version INTEGER NOT NULL DEFAULT 1)');
 return (q,...args)=>sql.exec(q,...args).toArray();
}
export async function member(ctx,req,path,data){
 const db=database(ctx);
 const now=Date.now();
 if(path==='/api/member/login'&&req.method==='POST'){
  const num=normalize(data?.num),key=normalize(data?.key).replace(/[ -]/g,'').toLowerCase();
  if(!/^[a-z0-9-]{1,24}$/i.test(num)||!/^([0-9a-f]{32})$/.test(key))return out({},401);
  const token=random();
  const [secret,session]=await Promise.all([digest(num+'|'+key),digest(token)]);
  const expiry=now+life*1000;
  const failures=(ctx.storage.kv.get('attempts:'+num)||[]).filter(t=>t>now-300000);
  if(failures.length>=10)return out({},429);
  const [row]=db('UPDATE members SET session=?,expiry=? WHERE num=? AND secret=? RETURNING num,name,expiry',session,expiry,num,secret);
  if(row)ctx.storage.kv.delete('attempts:'+num);
  else if(db('SELECT 1 FROM members WHERE num=? AND secret IS NOT NULL',num).length)
   ctx.storage.kv.put('attempts:'+num,[...failures,now]);
  return row?out(row,200,token):out({},401);
 }
 const token=req.headers.get('Cookie')?.match(/(?:^|; *)__Host-bmw-member=([a-f0-9]{32})(?:;|$)/)?.[1];
 if(!token)return out({},401,'');
 const session=await digest(token);
 if(path==='/api/member/logout'&&req.method==='POST'){
  db('UPDATE members SET session=NULL,expiry=NULL WHERE session=?',session);
  return out({},200,'');
 }
 if(path!=='/api/member/me'||req.method!=='GET')return out({},404);
 const [row]=db('SELECT num,name,expiry FROM members WHERE session=? AND expiry>? AND secret IS NOT NULL',session,Date.now());
 return row?out(row):out({},401,'');
}
export async function manage(ctx,req,data,session){
 const db=database(ctx);
 if(req.method==='GET')return out(db('SELECT num,name,secret IS NOT NULL AS active,version FROM members ORDER BY name COLLATE NOCASE,num'));
 const num=normalize(data?.num),name=typeof data?.name==='string'?data.name.trim():'';
 const action=data?.action;
 if(action==='profile'||action==='edit'){
  if(!/^[A-Z0-9-]{1,24}$/.test(num))return out({},400);
  db('CREATE TABLE IF NOT EXISTS member_profiles (num TEXT PRIMARY KEY, detail TEXT NOT NULL)');
  const [row]=db('SELECT m.name,m.version,p.detail FROM members m LEFT JOIN member_profiles p ON p.num=m.num WHERE m.num=?',num);
  if(!row)return out({},404);
  if(action==='profile')return out({num,name:row.name,version:row.version,fields:JSON.parse(row.detail||'{}')});
  if(row.version!==data.version)return out({},409);
  if(!name||name.length>80||!data.fields)return out({},400);
  const fields={};
  for(const [k,max] of Object.entries({email:254,phone:32,doc:24,birth:10,address:180,zip:16,city:100,province:100,vehicles:800,joined:10,left:10,dues:12,status:12})){
   const v=data.fields[k];
   if(typeof v!=='string'||v.length>max)return out({},400);
   fields[k]=v.trim();
  }
  for(const d of [fields.birth,fields.joined,fields.left]){
   if(d&&(!/^\d{4}-\d\d-\d\d$/.test(d)||isNaN(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d))return out({},400);
  }
  if((fields.left&&fields.joined&&fields.left<fields.joined)||
     (fields.email&&!/^[^\s@]+@[^\s@]+$/.test(fields.email))||
     !['','paid','pending','exempt'].includes(fields.dues)||
     !['','active','inactive'].includes(fields.status))return out({},400);
  ctx.storage.transactionSync(()=>{
   db('UPDATE members SET name=?,version=version+1 WHERE num=?',name,num);
   db('INSERT OR REPLACE INTO member_profiles(num,detail) VALUES(?,?)',num,JSON.stringify(fields));
  });
  return out({num});
 }

 if(!/^[A-Z0-9-]{1,24}$/.test(num)||!['add','renew','disable'].includes(action))return out({},400);
 const key=action==='disable'?null:random();
 const secret=key?await digest(num+'|'+key):null;
 if(ctx.storage.kv.get('session')?.token!==session.token||session.until<=Date.now())return out({},401);
 let result;
 if(action==='add'){
  if(!name||name.length>80)return out({},400);
  result=db('INSERT OR IGNORE INTO members(num,name,secret) VALUES(?,?,?) RETURNING num',num,name,secret);
 }else{
  if(!Number.isSafeInteger(data.version))return out({},400);
  result=db('UPDATE members SET secret=?,session=NULL,expiry=NULL,version=version+1 WHERE num=? AND version=? RETURNING num',secret,num,data.version);
 }
 if(result.length)ctx.storage.kv.delete('attempts:'+num);
 return result.length?out({num,key:key?.match(/.{4}/g).join('-')}):out({},409);
}
