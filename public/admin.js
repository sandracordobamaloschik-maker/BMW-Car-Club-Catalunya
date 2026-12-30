let saved={},timer,revision=0,loaded=false,profileTimer,profileSerial=0;
const tr=(a,b)=>lang===1?a:b;
const message=(a,b)=>$('#status').textContent=tr(a,b);
const picker=$('#page');
const editable=[1,2,3,5,6,8,10];
for(const n of editable)picker.add(new Option(pages[n][1],n));
async function api(path,data){
 const res=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'});
 if(!res.ok)throw res.status;
 return res.json();
}
function apply(){
 // Also protect an older cached page shell until the user reloads it.
 document.querySelectorAll('#list a[href="#administracion"], .grid a[href="#administracion"], nav a[href="#administracion"]').forEach(el=>el.remove());
 const code=document.documentElement.lang;
 const current=location.hash.slice(1);
 $('#intro p').textContent=saved.club?.[code]||$('#intro p').dataset[code];
 if(saved[current]){
  $('.copy p').textContent=saved[current][code];
  $('.copy small').textContent='BMW Car Club Catalunya';
 }
 $('#admin').hidden=current!=='administracion';
 for(const opt of picker.options)opt.textContent=pages[opt.value][lang];
}
function fill(){
 const n=Number(picker.value),p=pages[n],record=saved[p[0]];
 revision=record?.revision||0;
 for(const [code,j] of [['es',3],['ca',4]])$('#'+code).value=record?.[code]??(n===1?$('#intro p').dataset[code]:p[j]);
 message('Los cambios se publicarán en la web.','Els canvis es publicaran al web.');
}
picker.onchange=fill;
function lock(){
 clearTimeout(timer);if($('#adminBackProfile'))$('#adminBackProfile').hidden=true;
 $('#editor').hidden=true;
 $('#login').hidden=false;
 $('#editor').reset();
 $('#login').reset();
}
function error(status){
 if(status===401){lock();message('Clave incorrecta o sesión caducada.','Clau incorrecta o sessió caducada.')}
 else if(status===503){lock();$('#login').hidden=true;message('Acceso pendiente de activación.','Accés pendent d’activació.')}
 else if(status===429)message('Vuelve a intentarlo en 5 minutos.','Torna-ho a provar en 5 minuts.');
 else if(status===409)message('Hay una versión más reciente. Copia tu texto y recarga la página.','Hi ha una versió més recent. Copia el text i torna a carregar la pàgina.');
 else message('No se pudo completar la operación.','No s’ha pogut completar l’operació.');
}
async function load(){
 saved=await api('texts');loaded=true;apply();
}
async function session(){
 try{
  const result=await api('session');
  await load();
  if($('#admin').hidden)return;
  $('#login').hidden=true;$('#editor').hidden=false;if($('#adminBackProfile'))$('#adminBackProfile').hidden=false;fill();
  clearTimeout(timer);timer=setTimeout(()=>error(401),Math.max(0,result.until-Date.now()));
 }catch(e){if(e===401){lock();message('Acceso restringido','Accés restringit')}else error(e)}
}
$('#login').onsubmit=async e=>{
 e.preventDefault();
 const key=$('#login input').value;
 $('#login').reset();
 try{await api('login',{key});await session()}catch(e){error(e)}
};
$('#logout').onclick=async()=>{
 try{await api('logout',{});lock();message('Sesión cerrada','Sessió tancada')}catch(e){error(e)}
};
$('#editor').onsubmit=async e=>{
 e.preventDefault();
 const data={page:pages[picker.value][0],es:$('#es').value,ca:$('#ca').value,revision};
 const btn=$('#editor button');btn.disabled=picker.disabled=true;
 try{
  saved=await api('save',data);revision=saved[data.page].revision;apply();
  message('Textos publicados','Textos publicats');
 }catch(e){error(e)}finally{btn.disabled=picker.disabled=false}
};
// Admin navigation is only offered in the private profile after a server-side session check.
function clearAdminProfile(){
 profileSerial++;clearTimeout(profileTimer);
 if($('#adminProfileMenu'))$('#adminProfileMenu').hidden=true;if($('#adminProfileStatus'))$('#adminProfileStatus').textContent='';
}
async function refreshAdminProfile(){
 clearTimeout(profileTimer);
 const seq=++profileSerial;
 if(location.hash!=='#socios'||!$('#adminProfileMenu')){clearAdminProfile();return}
 try{
  const result=await api('session');
  if(seq!==profileSerial||location.hash!=='#socios')return;
  if(!Number.isFinite(result.until)||result.until<=Date.now()){clearAdminProfile();return}
  $('#adminProfileMenu').hidden=false;
  profileTimer=setTimeout(refreshAdminProfile,Math.min(60000,Math.max(1000,result.until-Date.now()+100)));
 }catch{if(seq===profileSerial)clearAdminProfile()}
}
if($('#adminProfileExit'))$('#adminProfileExit').onclick=async()=>{
 clearTimeout(profileTimer);const seq=++profileSerial;
 try{await api('logout',{});if(seq===profileSerial)clearAdminProfile()}
 catch(err){
  if(seq!==profileSerial)return;
  if(err===401)clearAdminProfile();
  else{
   $('#adminProfileStatus').textContent=tr('No se pudo cerrar la sesión de administración. Inténtalo de nuevo.','No s’ha pogut tancar la sessió d’administració. Torna-ho a provar.');
   profileTimer=setTimeout(refreshAdminProfile,30000);
  }
 }
};
function route(){
 clearAdminProfile();
 apply();
 if(!$('#admin').hidden)session();
 else{
  lock();$('#login').hidden=true;load().catch(()=>{});
  if(location.hash==='#socios')refreshAdminProfile();
 }
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&location.hash==='#socios')refreshAdminProfile();
});
window.addEventListener('pagehide',clearAdminProfile);
window.addEventListener('pageshow',e=>{if(e.persisted&&location.hash==='#socios')refreshAdminProfile()});
window.addEventListener('hashchange',route);
document.querySelectorAll('.languages button').forEach(b=>b.addEventListener('click',apply));
route();
