// Club events: public published projection; private admin editing/versioned history.
const out=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const idOK=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v);
const dateOK=v=>typeof v==='string'&&(!v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v));
const timeOK=v=>typeof v==='string'&&(!v||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v));
const statuses=['draft','published','cancelled'];
function query(ctx){return (q,...args)=>ctx.storage.sql.exec(q,...args).toArray()}
const exists=(db,name)=>db("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",name).length>0;
function tables(db){
 db("CREATE TABLE IF NOT EXISTS club_routes (id TEXT PRIMARY KEY, status TEXT NOT NULL CHECK(status IN ('draft','published','cancelled')), date TEXT NOT NULL, time TEXT NOT NULL, payload TEXT NOT NULL, version INTEGER NOT NULL, updated_at INTEGER NOT NULL)");
 db('CREATE INDEX IF NOT EXISTS club_routes_date ON club_routes(status,date,time)');
 db('CREATE TABLE IF NOT EXISTS club_routes_history (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL, changed_at INTEGER NOT NULL, previous TEXT NOT NULL, current TEXT NOT NULL)');
 db('CREATE INDEX IF NOT EXISTS club_routes_history_id ON club_routes_history(id,seq)');
}
function dto(row,admin=false){
 return {id:row.id,status:row.status,date:row.date,time:row.time,...JSON.parse(row.payload),...(admin?{version:row.version,updatedAt:row.updated_at}:{})};
}
export function publicRoutes(ctx){
 const db=query(ctx);
 if(!exists(db,'club_routes'))return out([]);
 return out(db("SELECT * FROM club_routes WHERE status IN ('published','cancelled') ORDER BY date,time,id").map(row=>dto(row)));
}
export function manageRoutes(ctx,req,data,session){
 const db=query(ctx);
 // The Worker already authenticates the admin cookie. Recheck before any action.
 if(ctx.storage.kv.get('session')?.token!==session.token||session.until<=Date.now())return out({},401);
 const available=exists(db,'club_routes');
 if(req.method==='GET'){
  return out(available?db('SELECT * FROM club_routes ORDER BY date DESC,time DESC,id').map(row=>dto(row,true)):[]);
 }
 if(req.method!=='POST'||!data||typeof data!=='object')return out({},400);
 if(data.action==='history'){
  if(!idOK(data.id))return out({},400);
  if(!exists(db,'club_routes_history'))return out([]);
  return out(db('SELECT changed_at,previous,current FROM club_routes_history WHERE id=? ORDER BY seq DESC',data.id).map(r=>({changedAt:r.changed_at,previous:JSON.parse(r.previous),current:JSON.parse(r.current)})));
 }
 if(data.action!=='save')return out({},400);
 const isNew=data.id===null;
 if(!isNew&&!idOK(data.id))return out({},400);
 if(!Number.isSafeInteger(data.version)||data.version<0||!statuses.includes(data.status)||!dateOK(data.date)||!timeOK(data.time))return out({},400);
 const payload={};
 for(const [k,max] of Object.entries({titleEs:120,titleCa:120,type:20,place:200,routeEs:2000,routeCa:2000,infoEs:2000,infoCa:2000,link:500})){
  if(typeof data[k]!=='string'||data[k].length>max)return out({},400);
  payload[k]=data[k].trim();
 }
 if(!payload.titleEs||!['route','meeting','other'].includes(payload.type))return out({},400);
 if(payload.link){try{const u=new URL(payload.link);if(u.protocol!=='https:'||u.username||u.password||!u.hostname)return out({},400);payload.link=u.href;if(payload.link.length>500)return out({},400)}catch{return out({},400)}}
 if(data.status!=='draft'&&(!data.date||!data.time||!payload.place))return out({},400);
 if(isNew&&(data.status!=='draft'||data.version!==0))return out({},400);
 const id=isNew?crypto.randomUUID():data.id;
 const [prior]=available?db('SELECT * FROM club_routes WHERE id=?',id):[];
 if(!isNew&&!prior)return out({},404);
 if(prior&&prior.version!==data.version)return out({},409);
 if(data.status==='cancelled'&&(!prior||prior.status==='draft'))return out({},400);
 const now=Date.now(),version=data.version+1;
 const current={id,status:data.status,date:data.date,time:data.time,...payload,version,updatedAt:now};
 ctx.storage.transactionSync(()=>{
  tables(db);
  db('INSERT INTO club_routes(id,status,date,time,payload,version,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,date=excluded.date,time=excluded.time,payload=excluded.payload,version=excluded.version,updated_at=excluded.updated_at',id,data.status,data.date,data.time,JSON.stringify(payload),version,now);
  db('INSERT INTO club_routes_history(id,changed_at,previous,current) VALUES(?,?,?,?)',id,now,JSON.stringify(prior?dto(prior,true):null),JSON.stringify(current));
 });
 return out(current);
}
