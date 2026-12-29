(()=>{
const box=$('#private'),management=$('#management'),form=$('#access'),add=$('#addMember');
let serial=0,adminSerial=0,delay;
const msg=(id,es,ca)=>$(id).textContent=tr(es,ca);
function wipe(){
 clearTimeout(delay);serial++;
 $('#choose').hidden=true;$('#choose').reset();$('#passwordError').textContent='';
 $('#card').hidden=true;form.hidden=true;form.reset();
 $('#fullName').textContent=$('#memberId').textContent=$('#feedback').textContent='';
}
function show(profile){
 wipe();
 if(profile.pending){
  $('#choose').elements.username.value=profile.num;
  $('#choose').hidden=false;
  return;
 }
 $('#fullName').textContent=profile.name;
 $('#memberId').textContent=profile.num;
 $('#card').hidden=false;
 delay=setTimeout(refresh,Math.min(60000,Math.max(1000,profile.expiry-Date.now()+500)));
}
function failed(e){
 wipe();form.hidden=false;
 if(e===429)return msg('#feedback','Espera 5 minutos antes de volver a intentarlo.','Espera 5 minuts abans de tornar-ho a provar.');
 if(e===401)msg('#feedback','Revisa el número y la clave o pide una nueva al club.','Revisa el número i la clau o demana’n una de nova al club.');
 else if(e)msg('#feedback','No se ha podido conectar. Inténtalo de nuevo.','No s’ha pogut connectar. Torna-ho a provar.');
}
async function refresh(){
 if(location.hash!=='#socios')return;
 const n=++serial;
 try{const p=await api('member/me');if(n===serial)show(p)}
 catch(e){if(n===serial)failed(e===401?null:e)}
}
function routeMember(){
 wipe();box.hidden=location.hash!=='#socios';
 if(!box.hidden){$('.copy').hidden=true;refresh()}
}
form.onsubmit=async e=>{
 e.preventDefault();const n=++serial;
 const values=Object.fromEntries(new FormData(form));form.elements.key.value='';
 try{const p=await api('member/login',values);if(n===serial)show(p)}
 catch(e){if(n===serial)failed(e)}
};
$('#exitMember').onclick=async()=>{
 const n=++serial;
 try{await api('member/logout',{});if(n===serial)failed(null)}
 catch(e){if(n===serial&&e===401)failed(null);else msg('#feedback','No se pudo cerrar la sesión. Vuelve a intentarlo.','No s’ha pogut tancar la sessió. Torna-ho a provar.')}
};
$('#choose').onsubmit=async e=>{
 e.preventDefault();
 const f=e.currentTarget,pw=f.elements.password.value;
 if(pw!==f.elements.repeat.value)return msg('#passwordError','Las contraseñas no coinciden.','Les contrasenyes no coincideixen.');
 const n=++serial,button=f.querySelector('button');
 button.disabled=true;
 try{
  const p=await api('member/password',{password:pw});
  if(n===serial){show(p);msg('#feedback','Contraseña guardada.','Contrasenya desada.')}
 }catch(err){
  if(n!==serial)return;
  if(err===401||err===403)failed(401);
  else if(err===400)msg('#passwordError','Elige una contraseña distinta de la clave provisional, con al menos 12 caracteres.','Tria una contrasenya diferent de la clau provisional, amb almenys 12 caràcters.');
  else msg('#passwordError','No se pudo confirmar el cambio. Vuelve a iniciar sesión.','No s’ha pogut confirmar el canvi. Torna a iniciar sessió.');
 }finally{button.disabled=false}
};
$('#cancelChange').onclick=()=>$('#exitMember').click();
function clearKey(){
 $('#issued').hidden=true;$('#issuedKey').value='';$('#issuedNum').textContent='';
}
const modal=document.createElement('dialog');
modal.id='profileDialog';
modal.setAttribute('aria-labelledby','profileHeading');
document.body.append(modal);
const css=document.createElement('style');
css.textContent=`
#profileDialog{width:min(700px,100%);padding:24px clamp(16px,4vw,36px);color:#101115}
#profileDialog h2{font-size:30px}
#profileDialog p{font-size:15px;margin:10px 0 18px}
#profileDialog .fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
#profileDialog label{font-weight:bold;font-size:15px;min-width:0}
#profileDialog :is(input,textarea,select){display:block;font:16px Arial;width:100%;margin-top:7px;padding:11px;background:white;color:black;border:1px solid #999da0}
#profileDialog .wide{grid-column:1/-1}
#profileDialog .actions{position:sticky;bottom:-24px;background:white;padding:10px 0;display:flex;flex-wrap:wrap;gap:8px}
#profileDialog button{background:var(--blue);color:white;padding:12px}
#profileDialog button[type=button]{background:#14171c}
#profileDialog [role=alert]{width:100%;color:#932033}
@media(max-width:500px){#profileDialog .fields{grid-template-columns:1fr}}
`;
document.head.append(css);
const schema=[
 ['name','Nombre y apellidos','Nom i cognoms',80,'text',true],
 ['email','Correo electrónico','Correu electrònic',254,'email'],
 ['phone','Teléfono','Telèfon',32,'tel'],
 ['doc','DNI / NIE','DNI / NIE',24],
 ['birth','Fecha de nacimiento','Data de naixement',10,'date'],
 ['address','Dirección','Adreça',180,'text',true],
 ['zip','Código postal','Codi postal',16],
 ['city','Población','Població',100],
 ['province','Provincia','Província',100],
 ['vehicles','Vehículos BMW (uno por línea)','Vehicles BMW (un per línia)',800,'textarea',true],
 ['joined','Fecha de alta','Data d’alta',10,'date'],
 ['left','Fecha de baja','Data de baixa',10,'date'],
 ['dues','Cuota','Quota',12,[['paid','Al día','Al dia'],['pending','Pendiente','Pendent'],['exempt','Exenta','Exempta']]],
 ['status','Estado del socio','Estat del soci',12,[['active','Alta','Alta'],['inactive','Baja','Baixa']]]
];
modal.onclose=()=>modal.replaceChildren();
async function editProfile(num){
 const n=adminSerial;
 let p;
 try{p=await api('members',{action:'profile',num})}catch(e){if(n===adminSerial)problem(e);return}
 if(n!==adminSerial||management.hidden||modal.open)return;
 modal.innerHTML='<small>BMW Car Club Catalunya</small><h2 id="profileHeading"></h2><form autocomplete="off" method="post"><div class="fields"></div><p></p><div class="actions"><div role="alert"></div><button type="submit"></button><button type="button"></button></div></form>';
 const f=modal.querySelector('form'),submit=f.querySelector('[type=submit]'),cancel=f.querySelector('[type=button]');
 modal.querySelector('h2').textContent=tr('Ficha de socio · ','Fitxa de soci · ')+num;
 for(const [k,es,ca,max,type,wide] of schema){
  const label=document.createElement('label');
  label.textContent=tr(es,ca);
  if(wide)label.className='wide';
  const field=document.createElement(Array.isArray(type)?'select':type==='textarea'?'textarea':'input');
  if(Array.isArray(type)){
   field.add(new Option('—',''));
   for(const [value,a,b] of type)field.add(new Option(tr(a,b),value));
  }else{
   if(field.tagName==='INPUT')field.type=type||'text';else field.rows=3;
   field.maxLength=max;
  }
  field.name=k;field.required=k==='name';field.value=k==='name'?p.name:p.fields[k]||'';
  label.append(field);f.querySelector('.fields').append(label);
 }
 f.querySelector('p').textContent=tr('Solo el nombre es obligatorio. Para retirar el acceso a la web, usa Suspender en el listado.','Només el nom és obligatori. Per retirar l’accés al web, fes servir Suspèn a la llista.');
 submit.textContent=tr('Guardar cambios','Desa els canvis');
 cancel.textContent=tr('Cancelar','Cancel·la');
 cancel.onclick=()=>modal.close();
 modal.oncancel=e=>{if(submit.disabled)e.preventDefault()};
 f.onsubmit=async e=>{
  e.preventDefault();
  const {name,...fields}=Object.fromEntries(new FormData(f));
  submit.disabled=cancel.disabled=true;
  try{
   await api('members',{action:'edit',num,name,version:p.version,fields});
   if(n!==adminSerial)return;
   modal.close();
   msg('#report','Ficha guardada · '+num,'Fitxa desada · '+num);
   await reload();
  }catch(err){
   if(n!==adminSerial)return;
   if(err===401){problem(err);return}
   f.querySelector('[role=alert]').textContent=err===409?tr('La ficha cambió. Vuelve a abrirla.','La fitxa ha canviat. Torna a obrir-la.'):tr('No se guardó. Revisa los datos y las fechas.','No s’ha desat. Revisa les dades i les dates.');
  }finally{submit.disabled=cancel.disabled=false}
 };
 modal.showModal();modal.scrollTop=0;
}

function clearAdmin(){
 if(modal.open)modal.close();
 adminSerial++;clearKey();add.reset();$('#records').replaceChildren();$('#filter').value='';$('#report').textContent='';
}
function filter(){
 const q=$('#filter').value.toLowerCase().trim();
 for(const r of $('#records').children)r.hidden=!r.firstChild.textContent.toLowerCase().includes(q);
}
$('#filter').oninput=filter;
function list(rows){
 $('#records').replaceChildren();
 for(const p of rows){
  const r=document.createElement('div'),label=document.createElement('strong');
  label.textContent=p.num+' · '+p.name;r.append(label);
  const state=document.createElement('span');
  state.textContent=p.active?(p.pending?tr('Clave provisional','Clau provisional'):tr('Activo','Actiu')):tr('Suspendido','Suspès');r.append(state);
  const edit=document.createElement('button');
  edit.type='button';edit.textContent=tr('Editar ficha','Edita la fitxa');
  edit.onclick=()=>editProfile(p.num);r.append(edit);
  function action(text,op){
   const b=document.createElement('button');b.type='button';b.textContent=text;
   b.onclick=()=>{
    if(confirm(text+' · '+label.textContent+'? '+tr('La clave y la sesión anteriores dejarán de funcionar.','La clau i la sessió anteriors deixaran de funcionar.')))
     save({num:p.num,version:p.version,action:op});
   };r.append(b);
  }
  action(p.active?tr('Nueva clave','Nova clau'):tr('Reactivar','Reactiva'),'renew');
  if(p.active)action(tr('Suspender','Suspèn'),'disable');
  $('#records').append(r);
 }
 filter();
 if(!rows.length)msg('#report','Todavía no hay socios con ficha.','Encara no hi ha socis amb fitxa.');
}
function problem(e){
 if(e===401){error(e);clearAdmin();return}
 if(e===409)msg('#report','Número duplicado o ficha modificada. Actualiza la lista.','Número duplicat o fitxa modificada. Actualitza la llista.');
 else msg('#report','No se pudo completar la operación. Actualiza la lista.','No s’ha pogut completar l’operació. Actualitza la llista.');
}
async function reload(){
 const n=adminSerial;
 try{const rows=await api('members');if(n===adminSerial)list(rows)}
 catch(e){if(n===adminSerial)problem(e)}
}
let busy=false;
async function save(data){
 if(busy)return;
 if(!$('#issued').hidden&&!confirm(tr('¿Has guardado la clave anterior?','Has desat la clau anterior?')))return;
 const n=adminSerial;busy=true;
 try{
  const result=await api('members',data);
  if(n!==adminSerial)return;
  clearKey();add.reset();$('#filter').value='';$('#report').textContent='';
  if(result.key){
   $('#issuedNum').textContent=result.num;$('#issuedKey').value=result.key;
   $('#issued').hidden=false;$('#issuedKey').focus();$('#issuedKey').select();
  }else msg('#report','Acceso suspendido.','Accés suspès.');
  await reload();
 }catch(e){if(n===adminSerial)problem(e)}finally{busy=false}
}
add.onsubmit=e=>{e.preventDefault();save({...Object.fromEntries(new FormData(add)),action:'add'})};
$('#forget').onclick=clearKey;
$('#refreshList').onclick=()=>{$('#report').textContent='';reload()};
function sync(){
 management.hidden=$('#editor').hidden;
 if(management.hidden){management.open=false;clearAdmin()}
}
new MutationObserver(sync).observe($('#editor'),{attributes:true,attributeFilter:['hidden']});
management.ontoggle=()=>{if(management.open&&!management.hidden)reload()};
sync();
window.addEventListener('hashchange',routeMember);
document.querySelectorAll('.languages button').forEach(b=>b.addEventListener('click',()=>{
 if(!box.hidden)$('.copy').hidden=true;
 if(management.open&&!management.hidden)reload();
}));
window.addEventListener('pagehide',()=>{wipe();clearAdmin()});
window.addEventListener('pageshow',e=>{if(e.persisted){routeMember();if(location.hash==='#administracion')route()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!box.hidden&& !$('#card').hidden)refresh()});
routeMember();
})();
