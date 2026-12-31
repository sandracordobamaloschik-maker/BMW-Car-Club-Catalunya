import {scryptSync} from 'node:crypto';
const cookie='__Host-bmw-member';
const life=3600;
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const out=(data,status=200,token)=>Response.json(data,{status,headers:{
 'Cache-Control':'private, no-store',
 ...(token===undefined?{}:{'Set-Cookie':cookie+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(token?life:0)})
}});
// Prefixes version the KDF; never reinterpret an existing personal hash as a provisional key.
const personal=secret=>typeof secret==='string'&&(secret.startsWith('pb1:')||secret.startsWith('sc1:'));
const normalize=v=>typeof v==='string'?v.trim().toUpperCase():'';
function database(ctx){
 const sql=ctx.storage.sql;
 sql.exec('CREATE TABLE IF NOT EXISTS members (num TEXT PRIMARY KEY, name TEXT NOT NULL, secret TEXT, session TEXT UNIQUE, expiry INTEGER, version INTEGER NOT NULL DEFAULT 1)');
 return (q,...args)=>sql.exec(q,...args).toArray();
}
// Member-scoped, read-only projection of the authenticated account.
function ownProfile(ctx,db,row){
 const {num,name,expiry}=row;
 const fields={};
 try{
 if(db("SELECT 1 FROM sqlite_master WHERE type='table' AND name='member_profiles'").length){
  const [stored]=db('SELECT detail FROM member_profiles WHERE num=?',num);
  let detail={};
  try{detail=JSON.parse(stored?.detail||'{}')||{}}catch{}
  for(const key of ['email','phone','city','province','vehicles','joined','dues','status']){
   if(typeof detail[key]==='string')fields[key]=detail[key];
  }
 }
 }catch{/* Profile unavailable: retain access without claiming membership status. */}
 const seasons=[];
 try{
  if(hasTable(db,'member_dues'))for(const item of db('SELECT year,status,category,amount_cents,paid_on,issued_at,version FROM member_dues WHERE num=? ORDER BY year DESC',num)){
   seasons.push({version:item.version,year:item.year,status:item.status,category:item.category,amountCents:item.amount_cents,paidOn:item.paid_on,cardIssued:!!item.issued_at&&fields.status==='active'&&['paid','exempt'].includes(item.status)&&!!item.category});
  }
 }catch{}
 for(const s of seasons)Object.assign(s,seasonView(s.year,s));
 const reports=hasTable(db,'fee_reports')?db('SELECT * FROM fee_reports WHERE num=?',num):[];
 for(const s of seasons)if(s.status==='pending'&&!s.review)s.report=reports.find(r=>r.year===s.year&&r.version===s.version)?.method;
 const canPay=fields.status!=='inactive'&&seasons.some(s=>s.status==='pending'&&s.amountCents>0&&!s.report);
 return {num,name,expiry,fields,seasons,payments:canPay?methods(ctx):null};
}
function tariff(category){
 return category==='family-beneficiary'?500:['individual','family-primary'].includes(category)?2500:null;
}
function seasonView(year,row){
 if(year===2026)return {...row,status:'exempt',amountCents:0,paidOn:'',priorStatus:row.status};
 if(year===2025&&row.status==='pending'&&row.amountCents!==tariff(row.category))return {...row,amountCents:null,review:true};
 return row;
}
function methods(ctx){
 return ctx.storage.kv.get('paymentMethods')||{version:0,holder:'',bizum:'',iban:''};
}
function validIban(v){
 if(!/^ES[0-9]{22}$/.test(v))return false;
 let rem=0;
 for(const d of v.slice(4)+'1428'+v.slice(2,4))rem=(rem*10+Number(d))%97;
 return rem===1;
}
function configure(ctx,data){
 const prev=methods(ctx);
 if(data.action==='paymentMethods')return out(prev);
 if(data.version!==prev.version)return out({},409);
 if(![data.holder,data.bizum,data.iban].every(x=>typeof x==='string'))return out({},400);
 const holder=data.holder.trim(),bizum=data.bizum.replace(/\s/g,'').replace(/^\+34/,''),iban=data.iban.replace(/\s/g,'').toUpperCase();
 if(holder.length>120||((bizum||iban)&&!holder)||(bizum&&!/^[67]\d{8}$/.test(bizum))||(iban&&!validIban(iban)))return out({},400);
 const next={holder,bizum,iban,version:prev.version+1};
 ctx.storage.kv.put('paymentMethods',next);
 return out(next);
}
function reportPayment(ctx,db,num,data){
 const config=methods(ctx);
 if(!['bizum','iban'].includes(data?.method)||!yearOK(data.year))return out({},400);
 if(!config[data.method]||config.version!==data.configVersion||readStatus(db,num)==='inactive'||!hasTable(db,'member_dues'))return out({},409);
 const [due]=db("SELECT * FROM member_dues WHERE num=? AND year=? AND status='pending'",num,data.year);
 if(!due||due.year===2026||(due.year===2025&&due.amount_cents!==tariff(due.category))||!due.amount_cents||due.version!==data.version)return out({},409);
 db('CREATE TABLE IF NOT EXISTS fee_reports(num TEXT,year INTEGER,version INTEGER,method TEXT,reported INTEGER,PRIMARY KEY(num,year,version))');
 const result=db('INSERT OR IGNORE INTO fee_reports VALUES(?,?,?,?,?) RETURNING method',num,due.year,due.version,data.method,Date.now());
 return result.length?out({reported:true}):out({},409);
}

export async function member(ctx,req,path,data){
 const db=database(ctx);
 const now=Date.now();
 if(path==='/api/member/login'&&req.method==='POST'){
  const num=normalize(data?.num),key=data?.key;
  if(!/^[A-Z0-9-]{1,24}$/.test(num)||typeof key!=='string'||!key||key.length>128)return out({},401);
  const [account]=db('SELECT secret FROM members WHERE num=? AND secret IS NOT NULL',num);
  if(!account)return out({},401);
  const attempts='attempts:'+num;
  const failures=(ctx.storage.kv.get(attempts)||[]).filter(t=>t>now-300000);
  if(failures.length>=10)return out({},429);
  ctx.storage.kv.put(attempts,[...failures,now]);
  const pending=!personal(account.secret);
  let candidate;
  try{
   if(pending)candidate=await temporary(num,key);
   else {
    const [format,salt,hash]=account.secret.split(':');
    if(!/^[a-f0-9]{32}$/.test(salt)||!/^[a-f0-9]{64}$/.test(hash))return out({},401);
    candidate=format==='sc1'?deriveScrypt(key,salt):await deriveLegacy(key,salt);
   }
  }catch{return out({},503)}
  if(candidate.length!==account.secret.length||!crypto.subtle.timingSafeEqual(bytes(candidate),bytes(account.secret)))return out({},401);
  const token=random(),session=(pending?'setup:':'')+await digest(token),expiry=Date.now()+(pending?600:life)*1000;
  const [row]=db('UPDATE members SET session=?,expiry=? WHERE num=? AND secret=? RETURNING num,name,expiry',session,expiry,num,account.secret);
  if(!row)return out({},401);
  ctx.storage.kv.delete(attempts);
  return out(pending?{pending:true,num,expiry}:ownProfile(ctx,db,row),200,token);
 }
 const token=req.headers.get('Cookie')?.match(/(?:^|; *)__Host-bmw-member=([a-f0-9]{32})(?:;|$)/)?.[1];
 if(!token)return out({},401,'');
 const raw=await digest(token);
 const session=db('SELECT 1 FROM members WHERE session=?','setup:'+raw).length?'setup:'+raw:raw;
 if(path==='/api/member/logout'&&req.method==='POST'){
  db('UPDATE members SET session=NULL,expiry=NULL WHERE session=?',session);
  return out({},200,'');
 }
 const [row]=db('SELECT num,name,expiry,secret FROM members WHERE session=? AND expiry>? AND secret IS NOT NULL',session,Date.now());
 if(!row)return out({},401,'');
 const {num,name,expiry,secret}=row,pending=!personal(secret);
 if(pending&&!session.startsWith('setup:'))return out({},401,'');
 if(path==='/api/member/password'&&req.method==='POST'){
  if(!pending)return out({},403);
  const pw=data?.password;
  if(typeof pw!=='string'||pw.length>128||Array.from(pw.trim()).length<12||await temporary(num,pw)===secret)return out({},400);
  let replacement;
  try{replacement=deriveScrypt(pw,random())}catch{return out({},503)}
  const next=random(),nextSession=await digest(next);
  const [updated]=db('UPDATE members SET secret=?,session=?,expiry=? WHERE session=? AND secret=? AND expiry>? RETURNING num,name,expiry',replacement,nextSession,Date.now()+life*1000,session,secret,Date.now());
  return updated?out(ownProfile(ctx,db,updated),200,next):out({},401);
 }
 if(path==='/api/member/report'&&req.method==='POST')return pending?out({},403):reportPayment(ctx,db,num,data);
 if(path!=='/api/member/me'||req.method!=='GET')return out({},404);
 return out(pending?{pending:true,num,expiry}:ownProfile(ctx,db,row));
}
const bytes=s=>new TextEncoder().encode(s);
const temporary=(num,key)=>digest(num+'|'+normalize(key).replace(/[ -]/g,'').toLowerCase());
// OWASP scrypt alternative: 32 MiB memory, r=8, p=3.
// A synchronous native call bounds concurrent memory within the Club object.
// Cloudflare's production PBKDF2 ceiling can reject 600k rounds.
function deriveScrypt(password,salt){
 const bits=scryptSync(password.normalize('NFC'),bytes(salt),32,{N:32768,r:8,p:3,maxmem:64*1024*1024});
 return 'sc1:'+salt+':'+Array.from(bits,b=>b.toString(16).padStart(2,'0')).join('');
}
async function deriveLegacy(password,salt){
 const key=await crypto.subtle.importKey('raw',bytes(password.normalize('NFC')),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:bytes(salt)},key,256);
 return 'pb1:'+salt+':'+Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,'0')).join('');
}

const hasTable=(db,name)=>db("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",name).length>0;
const categories=['individual','family-primary','family-beneficiary'];
function readStatus(db,num){
 if(!hasTable(db,'member_profiles'))return '';
 const [p]=db('SELECT detail FROM member_profiles WHERE num=?',num);
 try{const fields=JSON.parse(p?.detail||'{}');return ['active','inactive'].includes(fields?.status)?fields.status:''}catch{return ''}
}
function ledgerTables(db){
 db("CREATE TABLE IF NOT EXISTS member_dues (num TEXT NOT NULL, year INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','paid','exempt')), category TEXT NOT NULL, amount_cents INTEGER, paid_on TEXT NOT NULL, issued_at INTEGER, updated_at INTEGER NOT NULL, version INTEGER NOT NULL, PRIMARY KEY(num,year))");
 db('CREATE TABLE IF NOT EXISTS member_dues_history (id INTEGER PRIMARY KEY AUTOINCREMENT, num TEXT NOT NULL, year INTEGER NOT NULL, changed_at INTEGER NOT NULL, previous TEXT NOT NULL, current TEXT NOT NULL)');
 db('CREATE INDEX IF NOT EXISTS member_dues_history_lookup ON member_dues_history(num,year,id)');
}
const yearOK=y=>Number.isSafeInteger(y)&&y>=2000&&y<=2100;
const realDate=v=>typeof v==='string'&&(!v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v));
function annualRow(row){
 if(!row)return {status:'',category:'',amountCents:null,paidOn:'',issuedAt:null,version:0};
 return {status:row.status,category:row.category,amountCents:row.amount_cents,paidOn:row.paid_on,issuedAt:row.issued_at,version:row.version};
}
function manageDues(ctx,db,data,session){
 const year=data.year,action=data.action,num=normalize(data.num);
 if(!yearOK(year))return out({},400);
 if(ctx.storage.kv.get('session')?.token!==session.token||session.until<=Date.now())return out({},401);
 const exists=hasTable(db,'member_dues');
 if(action==='duesList'){
  const records=exists?db('SELECT * FROM member_dues WHERE year=?',year):[];
  const byNum=new Map(records.map(row=>[row.num,row]));
  return out(db('SELECT num,name,secret IS NOT NULL AS enabled FROM members ORDER BY name COLLATE NOCASE,num').map(m=>({num:m.num,name:m.name,enabled:!!m.enabled,memberStatus:readStatus(db,m.num),...seasonView(year,annualRow(byNum.get(m.num)))})));
 }
 if(!/^[A-Z0-9-]{1,24}$/.test(num))return out({},400);
 const [m]=db('SELECT num,version,secret IS NOT NULL AS enabled FROM members WHERE num=?',num);
 if(!m)return out({},404);
 if(action==='duesHistory'){
  if(!hasTable(db,'member_dues_history'))return out([]);
  return out(db('SELECT changed_at,previous,current FROM member_dues_history WHERE num=? AND year=? ORDER BY id DESC',num,year).map(r=>({changedAt:r.changed_at,previous:JSON.parse(r.previous),current:JSON.parse(r.current)})));
 }
 const {status,category,amountCents,paidOn,issueCard,version}=data;
 if(!['pending','paid','exempt'].includes(status)||!['',...categories].includes(category)||
  !(amountCents===null||(Number.isSafeInteger(amountCents)&&amountCents>=0&&amountCents<=99999999))||
  !realDate(paidOn)||(paidOn&&status!=='paid')||(status==='exempt'&&amountCents!==null&&amountCents!==0)||
  typeof issueCard!=='boolean'||!Number.isSafeInteger(version)||version<0)return out({},400);
 if(year===2026&&(status!=='exempt'||amountCents||paidOn))return out({},400);
 if(year===2025&&status!=='exempt'&&(!category||amountCents!==tariff(category)))return out({},400);
 const markPaid=data.markPaid===true;
 const currentStatus=readStatus(db,num);
 if(markPaid&&(status!=='paid'||currentStatus==='inactive'||data.memberVersion!==m.version))return out({},409);
 if(issueCard&&(!m.enabled||(!markPaid&&currentStatus!=='active')||!categories.includes(category)||!['paid','exempt'].includes(status)))return out({},400);
 const before=annualRow(exists?db('SELECT * FROM member_dues WHERE num=? AND year=?',num,year)[0]:undefined);
 if(before.version!==version)return out({},409);
 const now=Date.now();
 const after={status,category,amountCents,paidOn,issuedAt:issueCard?(before.issuedAt||now):null,version:version+1};
 ctx.storage.transactionSync(()=>{
  if(markPaid&&!currentStatus){
   db('CREATE TABLE IF NOT EXISTS member_profiles (num TEXT PRIMARY KEY, detail TEXT NOT NULL)');
   const fields=JSON.parse(db('SELECT detail FROM member_profiles WHERE num=?',num)[0]?.detail||'{}');
   fields.status='active';
   db('INSERT OR REPLACE INTO member_profiles(num,detail) VALUES(?,?)',num,JSON.stringify(fields));
   db('UPDATE members SET version=version+1 WHERE num=?',num);
  }
  ledgerTables(db);
  db('INSERT INTO member_dues (num,year,status,category,amount_cents,paid_on,issued_at,updated_at,version) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(num,year) DO UPDATE SET status=excluded.status,category=excluded.category,amount_cents=excluded.amount_cents,paid_on=excluded.paid_on,issued_at=excluded.issued_at,updated_at=excluded.updated_at,version=excluded.version',num,year,status,category,amountCents,paidOn,after.issuedAt,now,after.version);
  db('INSERT INTO member_dues_history(num,year,changed_at,previous,current) VALUES(?,?,?,?,?)',num,year,now,JSON.stringify(before),JSON.stringify(after));
 });
 return out({num,year,...after});
}

function archive(ctx,db,num,name,fields){
 const now=Date.now();
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid'}).format(now);
 fields.status='inactive';
 fields.left=fields.left||today;
 if(!realDate(fields.left)||fields.left>today||fields.joined>fields.left)return out({},400);
 ctx.storage.transactionSync(()=>{
  db('UPDATE members SET name=?,secret=NULL,session=NULL,expiry=NULL,version=version+1 WHERE num=?',name,num);
  db('INSERT OR REPLACE INTO member_profiles(num,detail) VALUES(?,?)',num,JSON.stringify(fields));
  if(!hasTable(db,'member_dues'))return;
  ledgerTables(db);
  for(const row of db('SELECT * FROM member_dues WHERE num=? AND issued_at IS NOT NULL',num)){
   const before=annualRow(row),after={...before,issuedAt:null,version:before.version+1};
   db('UPDATE member_dues SET issued_at=NULL,updated_at=?,version=? WHERE num=? AND year=?',now,after.version,num,row.year);
   db('INSERT INTO member_dues_history(num,year,changed_at,previous,current) VALUES(?,?,?,?,?)',num,row.year,now,JSON.stringify(before),JSON.stringify(after));
  }
 });
 return out({num,left:fields.left});
}

export async function manage(ctx,req,data,session){
 const db=database(ctx);
 if(req.method==='GET'){
  const extra=hasTable(db,'member_profiles')?`json_extract(p.detail,'$.status') AS status,json_extract(p.detail,'$.left') AS "left"`:'NULL AS status,NULL AS "left"';
  const join=hasTable(db,'member_profiles')?'LEFT JOIN member_profiles p ON p.num=m.num':'';
  const year=Number(new URL(req.url).searchParams.get('year'));
  if(year&&!yearOK(year))return out({},400);
  const fees=year!==2026&&year&&hasTable(db,'member_dues');
  const fee=fees?'(SELECT d.status FROM member_dues d WHERE d.num=m.num AND d.year=?)':year===2026?"'exempt'":'NULL';
  const report=fees&&hasTable(db,'fee_reports')?"(SELECT r.method FROM fee_reports r JOIN member_dues d USING(num,year,version) WHERE r.num=m.num AND r.year=? AND d.status='pending')":'NULL';
  return out(db(`SELECT m.num,name,${report} AS report,${fee} AS feeStatus,${extra},secret IS NOT NULL AS active,(secret NOT LIKE 'pb1:%' AND secret NOT LIKE 'sc1:%') AS pending,version FROM members m ${join} ORDER BY name COLLATE NOCASE,m.num`,...(report!=='NULL'?[year]:[]),...(fees?[year]:[])));
 }
 const num=normalize(data?.num),name=typeof data?.name==='string'?data.name.trim():'';
 const action=data?.action;
 if(['paymentMethods','saveMethods'].includes(action))return configure(ctx,data);
 if(['duesList','duesHistory','duesSave'].includes(action))return manageDues(ctx,db,data,session);
 if(['profile','edit','leave','feeReminder'].includes(action)){
  if(!/^[A-Z0-9-]{1,24}$/.test(num))return out({},400);
  db('CREATE TABLE IF NOT EXISTS member_profiles (num TEXT PRIMARY KEY, detail TEXT NOT NULL)');
  const [row]=db(`SELECT m.name,m.version,m.secret IS NOT NULL AS active,(m.secret NOT LIKE 'pb1:%' AND m.secret NOT LIKE 'sc1:%') AS pending,p.detail FROM members m LEFT JOIN member_profiles p ON p.num=m.num WHERE m.num=?`,num);
  if(!row)return out({},404);
  if(action==='feeReminder'){
   const {year}=data;
   const fields=JSON.parse(row.detail||'{}');
   if(!yearOK(year)||!row.active||fields.status==='inactive'||!hasTable(db,'member_dues'))return out({blocked:'status'});
   const fee=seasonView(year,annualRow(db('SELECT * FROM member_dues WHERE num=? AND year=?',num,year)[0]));
   if(fee.status!=='pending')return out({blocked:'status'});
   if(hasTable(db,'fee_reports')&&db('SELECT 1 FROM fee_reports WHERE num=? AND year=? AND version=?',num,year,fee.version).length)return out({blocked:'reported'});
   if(!fee.amountCents)return out({blocked:'amount'});
   const cfg=methods(ctx);
   const channels=['bizum','iban'].filter(k=>cfg[k]);
   if(!channels.length)return out({blocked:'methods'});
   return out({num,name:row.name,fields:{phone:fields.phone,email:fields.email},channels,amountCents:fee.amountCents,year});
  }
  if(action==='profile')return out({num,name:row.name,version:row.version,active:!!row.active,pending:!!row.pending,fields:JSON.parse(row.detail||'{}')});
  if(row.version!==data.version)return out({},409);
  const previous=JSON.parse(row.detail||'{}');
  if(action==='leave')return archive(ctx,db,num,row.name,previous);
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
  if(fields.status==='inactive')return archive(ctx,db,num,name,fields);
  if(fields.left||(previous.status==='inactive'&&fields.status!=='active'))return out({},400);
  ctx.storage.transactionSync(()=>{
   db('UPDATE members SET name=?,version=version+1 WHERE num=?',name,num);
   db('INSERT OR REPLACE INTO member_profiles(num,detail) VALUES(?,?)',num,JSON.stringify(fields));
  });
  return out({num});
 }

 if(!/^[A-Z0-9-]{1,24}$/.test(num)||!['add','renew','renewPending','disable'].includes(action))return out({},400);
 const key=action==='disable'?null:random();
 const secret=key?await digest(num+'|'+key):null;
 if(ctx.storage.kv.get('session')?.token!==session.token||session.until<=Date.now())return out({},401);
 let result;
 if(action==='add'){
  if(!name||name.length>80)return out({},400);
  result=db('INSERT OR IGNORE INTO members(num,name,secret) VALUES(?,?,?) RETURNING num',num,name,secret);
 }else{
  if(!Number.isSafeInteger(data.version))return out({},400);
  if(key&&readStatus(db,num)==='inactive')return out({},409);
  const condition=action==='renewPending'?" AND secret IS NOT NULL AND secret NOT LIKE 'pb1:%' AND secret NOT LIKE 'sc1:%'":"";
  result=db('UPDATE members SET secret=?,session=NULL,expiry=NULL,version=version+1 WHERE num=? AND version=?'+condition+' RETURNING num',secret,num,data.version);
 }
 if(result.length)ctx.storage.kv.delete('attempts:'+num);
 return result.length?out({num,key:key?.match(/.{4}/g).join('-')}):out({},409);
}
