(()=>{
const box=$('#private'),management=$('#management'),form=$('#access'),add=$('#addMember');
let serial=0,adminSerial=0,delay;
const msg=(id,es,ca)=>$(id).textContent=tr(es,ca);
function wipe(){
 clearTimeout(delay);serial++;
 $('#card').hidden=true;form.hidden=true;form.reset();
 $('#fullName').textContent=$('#memberId').textContent=$('#feedback').textContent='';
}
function show(profile){
 wipe();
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
function clearKey(){
 $('#issued').hidden=true;$('#issuedKey').value='';$('#issuedNum').textContent='';
}
function clearAdmin(){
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
  state.textContent=p.active?tr('Activo','Actiu'):tr('Suspendido','Suspès');r.append(state);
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
