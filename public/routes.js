(()=>{
const copy=document.querySelector('.copy'),section=document.createElement('section');
section.id='clubRoutes';section.hidden=true;copy.after(section);
const style=document.createElement('style');style.textContent=`
#clubRoutes{max-width:1050px;margin:auto;padding:30px 6% 60px}
#clubRoutes .route-intro{white-space:pre-line}
#clubRoutes .route-card{padding:22px;border:1px solid #d5d9e3;background:#f8f9fb;border-radius:8px;margin:16px 0;overflow-wrap:anywhere}
#clubRoutes .route-card h3{margin:8px 0;font-size:clamp(22px,3vw,31px);color:#101115}
#clubRoutes .route-card p{white-space:pre-wrap;margin:8px 0}
#clubRoutes .route-status{color:var(--blue);font-size:13px;font-weight:bold;text-transform:uppercase}
#clubRoutes .route-status.cancelled{color:#a32034}
#clubRoutes a{color:var(--blue);font-weight:bold;text-decoration:underline}
#showRoutesAdmin{grid-column:1/-1}
#routesAdminDialog{width:min(740px,96vw);padding:22px clamp(14px,4vw,36px);color:#101115}
#routesAdminDialog h2{font-size:28px}
#routesAdminDialog .fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
#routesAdminDialog label{font-size:15px;font-weight:bold;min-width:0}
#routesAdminDialog :is(input,textarea,select){display:block;font:16px Arial;width:100%;margin-top:5px;padding:10px;border:1px solid #999;background:white;color:#101115}
#routesAdminDialog .wide{grid-column:1/-1}
#routesAdminDialog button{background:var(--blue);color:white;padding:11px 15px;margin:6px 6px 6px 0;border-radius:4px}
#routesAdminDialog button.secondary{background:#24272c}
#routesAdminDialog button:disabled{opacity:.5}
#routesAdminDialog .route-admin-card{background:#f2f4f8;border:1px solid #d5d9e3;padding:14px;margin:12px 0;overflow-wrap:anywhere}
#routesAdminDialog .route-admin-card p{margin:6px 0}
#routesAdminDialog .route-editor{margin-top:18px}
#routesAdminDialog .route-actions{display:flex;flex-wrap:wrap;gap:6px}
#routesAdminDialog [role=alert]{color:#a32034;white-space:pre-wrap}
@media(max-width:500px){#routesAdminDialog .fields{grid-template-columns:1fr}}
`;document.head.append(style);
const trR=(es,ca)=>lang===1?es:ca;
const typeText=v=>v==='meeting'?trR('Concentración','Concentració'):v==='other'?trR('Actividad','Activitat'):trR('Ruta','Ruta');
const statusText=v=>v==='published'?trR('Publicada','Publicada'):v==='cancelled'?trR('Cancelada','Cancel·lada'):trR('Borrador','Esborrany');
const localText=(e,base)=>lang===2?(e[base+'Ca']||e[base+'Es']):e[base+'Es'];
const dateText=v=>v?v.split('-').reverse().join('/'):'—';
function node(tag,text){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el}
let publicSeq=0,publicRows=[],publicIntro=null,publicError=false,publicReady=false;
function renderPublic(){
 if(location.hash!=='#rutas')return;
 copy.hidden=true;section.hidden=false;section.replaceChildren();
 const h=node('h2',trR('Convocatorias del club','Convocatòries del club'));section.append(h);
 const intro=node('p',publicIntro?.[lang===2?'ca':'es']||trR('Consulta aquí las rutas y concentraciones organizadas por el club.','Consulta aquí les rutes i concentracions organitzades pel club.'));intro.className='route-intro';section.append(intro);
 if(!publicReady){section.append(node('p',trR('Cargando convocatorias…','Carregant convocatòries…')));return}
 if(publicError){section.append(node('p',trR('No se pudieron consultar las convocatorias. Inténtalo más tarde.','No s’han pogut consultar les convocatòries. Torna-ho a provar més tard.')));return}
 if(!publicRows.length){section.append(node('p',trR('Todavía no hay convocatorias publicadas.','Encara no hi ha convocatòries publicades.')));return}
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const groups=[[trR('Próximas convocatorias','Properes convocatòries'),publicRows.filter(e=>e.date>=today)],[trR('Convocatorias anteriores','Convocatòries anteriors'),publicRows.filter(e=>e.date<today).reverse()]];
 for(const [label,rows] of groups){
  if(!rows.length)continue;
  section.append(node('h3',label));
  for(const e of rows){
   const card=node('article');card.className='route-card';card.style.display='block';
   const badge=node('div',typeText(e.type)+(e.status==='cancelled'?' · '+statusText(e.status):''));badge.className='route-status '+e.status;
   card.append(badge,node('h3',localText(e,'title')),node('p',dateText(e.date)+' · '+e.time+' · '+trR('Hora local peninsular','Hora local peninsular')),node('p',trR('Punto de encuentro: ','Punt de trobada: ')+e.place));
   for(const [base,label] of [['route',trR('Recorrido','Recorregut')],['info',trR('Información adicional','Informació addicional')]]){
    const value=localText(e,base);if(value)card.append(node('strong',label),node('p',value));
   }
   if(e.link){try{const u=new URL(e.link);if(u.protocol==='https:'&&!u.username&&!u.password){const anchor=node('a',trR('Ver enlace de la convocatoria ↗','Veure l’enllaç de la convocatòria ↗'));anchor.href=u.href;anchor.target='_blank';anchor.rel='noopener noreferrer';card.append(anchor)}}catch{}}
   section.append(card);
  }
 }
}
async function publicRoute(){
 const n=++publicSeq;
 if(location.hash!=='#rutas'){section.hidden=true;section.replaceChildren();return}
 publicReady=false;publicError=false;publicRows=[];publicIntro=null;renderPublic();
 const [events,texts]=await Promise.allSettled([api('routes'),api('texts')]);
 if(n!==publicSeq||location.hash!=='#rutas')return;
 publicReady=true;publicError=events.status!=='fulfilled';if(!publicError)publicRows=events.value;
 if(texts.status==='fulfilled')publicIntro=texts.value?.rutas||null;
 renderPublic();
}
window.addEventListener('hashchange',publicRoute);
document.querySelectorAll('.languages button').forEach(b=>b.addEventListener('click',()=>{manageButton.textContent=trR('Gestionar rutas y concentraciones','Gestiona rutes i concentracions');renderPublic()}));
const manageButton=node('button',trR('Gestionar rutas y concentraciones','Gestiona rutes i concentracions'));
manageButton.type='button';manageButton.id='showRoutesAdmin';$('#adminTools').append(manageButton);
const dialog=node('dialog');dialog.id='routesAdminDialog';dialog.setAttribute('aria-labelledby','routesAdminTitle');document.body.append(dialog);
let adminSeq=0;
function canManage(){return location.hash==='#administracion'&&!$('#editor').hidden&&!$('#admin').hidden}
function clearDialog(){adminSeq++;if(dialog.open)dialog.close();dialog.replaceChildren()}
dialog.addEventListener('close',()=>{adminSeq++;dialog.replaceChildren()});
new MutationObserver(()=>{if(!canManage())clearDialog()}).observe($('#editor'),{attributes:true,attributeFilter:['hidden']});
window.addEventListener('hashchange',()=>{if(!canManage())clearDialog()});
window.addEventListener('pagehide',clearDialog);
async function openAdmin(){
 if(!canManage()||dialog.open)return;
 const token=++adminSeq;
 dialog.innerHTML='<small>BMW Car Club Catalunya</small><h2 id="routesAdminTitle"></h2><p class="notice"></p><div class="route-toolbar"><button type="button" class="new"></button><label class="filter"><span></span><select></select></label></div><div class="route-list"></div><div class="route-editor" hidden></div><div role="alert"></div><button type="button" class="close secondary"></button>';
 const get=s=>dialog.querySelector(s),list=get('.route-list'),edit=get('.route-editor'),filter=get('.filter select'),toolbar=get('.route-toolbar'),alert=get('[role=alert]');
 let rows=[],busy=false;
 function alive(){return token===adminSeq&&dialog.open&&canManage()}
 get('h2').textContent=trR('Rutas y concentraciones','Rutes i concentracions');
 get('.notice').textContent=trR('Crea primero un borrador. Solo las convocatorias publicadas o canceladas aparecen en la web. No se envían avisos ni se abren inscripciones automáticamente.','Crea primer un esborrany. Només les convocatòries publicades o cancel·lades apareixen al web. No s’envien avisos ni s’obren inscripcions automàticament.');
 get('.new').textContent=trR('Nueva convocatoria','Nova convocatòria');get('.close').textContent=trR('Cerrar','Tanca');get('.filter span').textContent=trR('Estado','Estat');
 for(const [v,t] of [['all',trR('Todas','Totes')],...['draft','published','cancelled'].map(v=>[v,statusText(v)])])filter.add(new Option(t,v));
 function showList(){edit.hidden=true;edit.replaceChildren();toolbar.hidden=list.hidden=false;alert.textContent='';renderList()}
 function renderList(){
  if(!alive())return;
  list.replaceChildren();
  for(const e of rows){
   if(filter.value!=='all'&&e.status!==filter.value)continue;
   const box=node('div');box.className='route-admin-card';box.append(node('strong',localText(e,'title')),node('p',statusText(e.status)+' · '+typeText(e.type)+' · '+dateText(e.date)+' '+e.time+' · '+e.place));
   const b=node('button',trR('Editar convocatoria','Edita la convocatòria'));b.type='button';b.onclick=()=>editor(e);
   box.append(b);list.append(box);
  }
  if(!list.children.length)list.append(node('p',trR('No hay convocatorias para este filtro.','No hi ha convocatòries per a aquest filtre.')));
 }
 async function refresh(){
  if(!alive())return;
  list.replaceChildren(node('p',trR('Cargando…','Carregant…')));
  try{const result=await api('routes-admin');if(alive()){rows=result;showList()}}
  catch(err){if(!alive())return;if(err===401){clearDialog();error(401)}else{list.replaceChildren();alert.textContent=trR('No se pudieron consultar las convocatorias.','No s’han pogut consultar les convocatòries.')}}
 }
 function editor(existing=null){
  if(!alive())return;
  const e=existing||{id:null,version:0,status:'draft',type:'route',titleEs:'',titleCa:'',date:'',time:'',place:'',routeEs:'',routeCa:'',infoEs:'',infoCa:'',link:''};
  toolbar.hidden=list.hidden=true;edit.hidden=false;alert.textContent='';edit.replaceChildren();
  const heading=node('h3',existing?statusText(e.status)+' · '+localText(e,'title'):trR('Nueva convocatoria · borrador','Nova convocatòria · esborrany'));
  const f=node('form'),fields=node('div');fields.className='fields';
  function field(key,label,type,wide=false,max=0){
   const l=node('label',label),input=node(type==='textarea'?'textarea':type==='select'?'select':'input');if(wide)l.className='wide';
   if(type==='input'||!['textarea','select'].includes(type))input.type=type;
   if(type==='textarea')input.rows=4;
   if(max)input.maxLength=max;
   input.name=key;l.append(input);fields.append(l);return input;
  }
  const esTitle=field('titleEs',trR('Título en castellano','Títol en castellà'),'text',true,120);esTitle.required=true;
  const caTitle=field('titleCa',trR('Título en catalán (opcional)','Títol en català (opcional)'),'text',true,120);
  const type=field('type',trR('Tipo','Tipus'),'select');
  for(const v of ['route','meeting','other'])type.add(new Option(typeText(v),v));
  field('date',trR('Fecha','Data'),'date');field('time',trR('Hora local peninsular','Hora local peninsular'),'time');
  field('place',trR('Punto de encuentro','Punt de trobada'),'text',true,200);
  field('routeEs',trR('Recorrido en castellano','Recorregut en castellà'),'textarea',true,2000);
  field('routeCa',trR('Recorrido en catalán (opcional)','Recorregut en català (opcional)'),'textarea',true,2000);
  field('infoEs',trR('Información adicional en castellano','Informació addicional en castellà'),'textarea',true,2000);
  field('infoCa',trR('Información adicional en catalán (opcional)','Informació addicional en català (opcional)'),'textarea',true,2000);
  field('link',trR('Enlace HTTPS (opcional)','Enllaç HTTPS (opcional)'),'url',true,500);
  f.append(fields);edit.append(heading,f);
  for(const k of Object.keys(e))if(f.elements[k])f.elements[k].value=e[k];
  const actions=node('div');actions.className='route-actions';f.append(actions);
  function button(label,fn,secondary=false){const b=node('button',label);b.type='button';if(secondary)b.className='secondary';b.onclick=fn;actions.append(b);return b}
  async function save(next){
   if(!alive()||busy)return;
   if(!f.reportValidity())return;
   const data=Object.fromEntries(new FormData(f));
   if(next!=='draft'&&(!data.date||!data.time||!data.place.trim())){alert.textContent=trR('Indica fecha, hora y punto de encuentro antes de publicar o cancelar.','Indica data, hora i punt de trobada abans de publicar o cancel·lar.');return}
   if(next==='published'&&!confirm(trR('¿Publicar esta convocatoria en la web pública?','Publicar aquesta convocatòria al web públic?')))return;
   if(next==='cancelled'&&!confirm(trR('¿Marcar como cancelada esta convocatoria? Seguirá visible con el aviso de cancelación.','Marcar com a cancel·lada aquesta convocatòria? Continuarà visible amb l’avís de cancel·lació.')))return;
   if(next==='draft'&&e.status!=='draft'&&!confirm(trR('¿Retirar esta convocatoria de la web pública y volver a borrador?','Retirar aquesta convocatòria del web públic i tornar a esborrany?')))return;
   busy=true;alert.textContent='';actions.querySelectorAll('button').forEach(b=>b.disabled=true);
   try{
    await api('routes-admin',{action:'save',id:e.id,version:e.version,status:next,...data});
    if(alive()){await refresh();alert.textContent=trR('Convocatoria guardada.','Convocatòria desada.')}
   }catch(err){
    if(!alive())return;
    if(err===401){clearDialog();error(401)}
    else alert.textContent=err===409?trR('La convocatoria cambió. Vuelve y actualiza antes de guardar.','La convocatòria ha canviat. Torna i actualitza abans de desar.'):trR('No se guardó. Revisa los datos y que el enlace sea HTTPS.','No s’ha desat. Revisa les dades i que l’enllaç sigui HTTPS.');
   }finally{busy=false;actions.querySelectorAll('button').forEach(b=>b.disabled=false)}
  }
  f.onsubmit=event=>event.preventDefault();
  button(e.status==='draft'?trR('Guardar borrador','Desa l’esborrany'):e.status==='published'?trR('Guardar cambios publicados','Desa els canvis publicats'):trR('Guardar cambios de cancelada','Desa els canvis de cancel·lada'),()=>save(e.status));
  if(existing&&e.status!=='published')button(trR('Publicar convocatoria','Publica la convocatòria'),()=>save('published'));
  if(e.status==='published')button(trR('Cancelar convocatoria','Cancel·la la convocatòria'),()=>save('cancelled'),true);
  if(e.status!=='draft')button(trR('Retirar publicación','Retira la publicació'),()=>save('draft'),true);
  if(existing){
   const hist=node('div');edit.append(hist);
   button(trR('Ver historial','Mostra l’historial'),async()=>{
    hist.textContent=trR('Cargando…','Carregant…');
    try{const events=await api('routes-admin',{action:'history',id:e.id});if(!alive()||!edit.contains(f))return;hist.replaceChildren();
     for(const x of events){const record=x.current;hist.append(node('p',new Date(x.changedAt).toLocaleString(lang===2?'ca-ES':'es-ES')+' · '+(x.previous?statusText(x.previous.status):trR('Creación','Creació'))+' → '+statusText(record.status)+' · '+record.titleEs+' · '+dateText(record.date)))}
    }catch(err){if(alive()){if(err===401){clearDialog();error(401)}else hist.textContent=trR('No se pudo consultar el historial.','No s’ha pogut consultar l’historial.')}}
   },true);
  }
  button(trR('Volver','Torna'),()=>{if(!busy)showList()},true);
 }
 get('.new').onclick=()=>editor();filter.onchange=renderList;get('.close').onclick=()=>{if(!busy)dialog.close()};dialog.oncancel=e=>{if(busy)e.preventDefault()};
 dialog.showModal();await refresh();
}
manageButton.onclick=openAdmin;
publicRoute();
})();
