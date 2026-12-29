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
 else if(e===503)msg('#feedback','El servicio de contraseñas no está disponible ahora. Conserva tu clave y vuelve a intentarlo.','El servei de contrasenyes no està disponible ara. Conserva la clau i torna-ho a provar.');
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
  else if(err===503)msg('#passwordError','El servidor no pudo preparar la contraseña. Tu clave provisional sigue siendo válida. Inténtalo de nuevo más tarde.','El servidor no ha pogut preparar la contrasenya. La clau provisional continua sent vàlida. Torna-ho a provar més tard.');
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
#profileDialog button:disabled{opacity:.5;cursor:not-allowed}
#profileDialog .credentials{margin:18px 0;padding:14px;border:1px solid #999da0}
#profileDialog .choice{display:flex;align-items:center;gap:8px}
#profileDialog .choice input{display:inline-block;width:auto;margin:0}
#profileDialog .loginDetails{overflow-wrap:anywhere}
#profileDialog .credentialFields button{margin:8px 8px 8px 0}
#profileDialog [hidden]{display:none!important}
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


/* Manual contact only: prepare individual drafts, never send or store them. */
function contactPhone(value){
 const raw=typeof value==='string'?value.trim():'';
 if(!/^[+\d\s().-]+$/.test(raw))return '';
 let phone=raw.replace(/[\s().-]/g,'');
 if(phone.startsWith('00'))phone='+'+phone.slice(2);
 if(/^[6789]\d{8}$/.test(phone))phone='+34'+phone;
 return /^\+[1-9]\d{7,14}$/.test(phone)?phone:'';
}
function contactEmail(value){
 const email=typeof value==='string'?value.trim():'';
 return email.length<=254&&/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(email)?email:'';
}
function contactLink(channel,phone,email,subject,body){
 if(!body.trim()||body.length>1000)return '';
 if(channel==='whatsapp'&&phone)return 'https://wa.me/'+phone.slice(1)+'?text='+encodeURIComponent(body);
 if(channel==='email'&&email&&subject.trim()&&subject.length<=120&&!/[\r\n]/.test(subject))
  return 'mailto:'+encodeURIComponent(email).replace(/%40/i,'@')+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body.replace(/\r?\n/g,'\r\n'));
 return '';
}

function provisionalFormat(value){
 const raw=typeof value==='string'?value.trim().replace(/[ -]/g,'').toLowerCase():'';
 return /^[0-9a-f]{32}$/.test(raw)?raw.match(/.{4}/g).join('-'):'';
}
function accessMessage(body,num,url,key,isCA){
 return body.trim()+'\n\n'+(isCA?'Usuari (número de soci): ':'Usuario (número de socio): ')+num+'\n'+(isCA?'Accés a l’àrea privada: ':'Acceso al área privada: ')+url+'\n'+(isCA?'Clau provisional: ':'Clave provisional: ')+key+'\n'+(isCA?'En el primer accés hauràs de triar una contrasenya personal. No comparteixis aquesta clau.':'En el primer acceso deberás elegir una contraseña personal. No compartas esta clave.');
}
function accessDraft(channel,phone,email,subject){
 if(channel==='whatsapp'&&phone)return 'https://wa.me/'+phone.slice(1);
 if(channel==='email'&&email&&subject.trim()&&subject.length<=120&&!/[\r\n]/.test(subject))
  return 'mailto:'+encodeURIComponent(email).replace(/%40/i,'@')+'?subject='+encodeURIComponent(subject);
 return '';
}


function gmailDraft(email,subject,body=null){
 if(!email||!subject.trim()||subject.length>120||/[\r\n]/.test(subject))return '';
 if(body!==null&&(!body.trim()||body.length>1000))return '';
 return 'https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(email)+'&su='+encodeURIComponent(subject)+(body===null?'':'&body='+encodeURIComponent(body));
}

async function notifyMember(num){
 const n=adminSerial;
 if(modal.open||management.hidden||$('#admin').hidden||$('#editor').hidden)return;
 let p;
 try{p=await api('members',{action:'profile',num})}catch(e){if(n===adminSerial)problem(e);return}
 if(n!==adminSerial||management.hidden||$('#admin').hidden||$('#editor').hidden||modal.open)return;
 const phone=contactPhone(p.fields?.phone),email=contactEmail(p.fields?.email);
 modal.innerHTML='<small>BMW Car Club Catalunya</small><h2 id="profileHeading"></h2><form autocomplete="off"><p class="recipient"></p><div class="fields"><label class="wide email"><span></span><input readonly type="text"></label><label class="wide phone"><span></span><input readonly type="text"></label><label class="wide subject"><span></span><input type="text" maxlength="120"></label><label class="wide body"><span></span><textarea rows="7" maxlength="1000" required></textarea></label></div><p class="note"></p><fieldset class="wide credentials" hidden><legend></legend><label class="choice"><input class="include" type="checkbox"><span></span></label><div class="credentialFields"><p class="loginDetails"></p><label><span class="keyLabel"></span><input class="key" type="password" autocomplete="off" maxlength="64"></label><p class="keyHint"></p><button type="button" class="copyAccess"></button><button type="button" class="renewAccess"></button><textarea class="fallbackCopy" rows="9" readonly hidden></textarea></div></fieldset><div class="actions"><div role="alert"></div><button type="button" class="whatsapp"></button><button type="button" class="mail"></button><button type="button" class="gmail"></button><button type="button" class="cancel"></button></div></form>';
 const f=modal.querySelector('form'),find=s=>f.querySelector(s);
 modal.querySelector('h2').textContent=tr('Notificar socio','Notifica el soci');
 find('.recipient').textContent=p.num+' · '+p.name;
 const phoneField=find('.phone input'),emailField=find('.email input'),subject=find('.subject input'),body=find('.body textarea');
 find('.phone span').textContent=tr('WhatsApp (número internacional)','WhatsApp (número internacional)');
 find('.email span').textContent=tr('Correo electrónico','Correu electrònic');
 find('.subject span').textContent=tr('Asunto del correo','Assumpte del correu');
 find('.body span').textContent=tr('Mensaje','Missatge');
 phoneField.value=phone;emailField.value=email;
 phoneField.placeholder=emailField.placeholder=tr('Sin contacto válido: edita la ficha','Sense contacte vàlid: edita la fitxa');
 subject.value=tr('Alta de socio · BMW Car Club Catalunya','Alta de soci · BMW Car Club Catalunya');
 body.value=tr('Hola, '+p.name+':\n\nTe confirmamos tu alta como socio/a de BMW Car Club Catalunya. ¡Te damos la bienvenida al club!\n\nSi necesitas información sobre el área privada o tu acceso, contacta con la administración del club.\n\nBMW Car Club Catalunya','Hola, '+p.name+':\n\nEt confirmem l’alta com a soci/sòcia de BMW Car Club Catalunya. Et donem la benvinguda al club!\n\nSi necessites informació sobre l’àrea privada o el teu accés, contacta amb l’administració del club.\n\nBMW Car Club Catalunya');
 if(p.fields?.status==='inactive'){
  subject.value=tr('Comunicación del club','Comunicació del club');
  body.value=tr('Hola, '+p.name+':\n\nBMW Car Club Catalunya','Hola, '+p.name+':\n\nBMW Car Club Catalunya');
  find('.recipient').textContent+=' · '+tr('Baja','Baixa');
 }
 const credentials=find('.credentials'),group=find('.credentialFields'),include=find('.include'),keyInput=find('.key'),copy=find('.copyAccess'),renew=find('.renewAccess'),fallback=find('.fallbackCopy');
 const pending=!!p.active&&!!p.pending&&p.fields?.status!=='inactive';
 const accessUrl=new URL('#socios',window.location.origin).href;
 credentials.hidden=!pending;include.checked=pending;
 find('.credentials legend').textContent=tr('Datos de acceso inicial','Dades d’accés inicial');
 find('.choice span').textContent=tr('Incluir usuario y clave provisional','Inclou usuari i clau provisional');
 find('.loginDetails').textContent=tr('Usuario: ','Usuari: ')+p.num+' · '+accessUrl;
 find('.keyLabel').textContent=tr('Clave provisional','Clau provisional');
 find('.keyHint').textContent=tr('Si conservas la clave inicial, introdúcela aquí. Si no, genera otra solo para este socio. Nunca se muestra ni recupera su contraseña personal.','Si conserves la clau inicial, introdueix-la aquí. Si no, genera’n una altra només per a aquest soci. Mai no es mostra ni recupera la seva contrasenya personal.');
 copy.textContent=tr('Copiar aviso de acceso completo','Copia l’avís d’accés complet');
 renew.textContent=tr('Generar nueva clave provisional','Genera una nova clau provisional');
 if(pending&&!$('#issued').hidden&&$('#issuedNum').textContent===num)keyInput.value=$('#issuedKey').value;
 let copied=false;
 find('.note').textContent=tr('Se abrirá un borrador en el canal que elijas. Comprueba el destinatario, usa solo el canal autorizado por el socio y pulsa Enviar en tu aplicación. No incluyas contraseñas ni datos sensibles. La web no envía ni confirma la entrega.','S’obrirà un esborrany al canal que triïs. Comprova el destinatari, fes servir només el canal autoritzat pel soci i prem Envia a la teva aplicació. No hi incloguis contrasenyes ni dades sensibles. El web no envia ni confirma el lliurament.');
 const whatsapp=find('.whatsapp'),mail=find('.mail'),gmail=find('.gmail'),cancel=find('.cancel');
 whatsapp.textContent=tr('Abrir WhatsApp','Obre WhatsApp');
 mail.textContent=tr('Abrir correo (app)','Obre el correu (app)');
 gmail.textContent=tr('Abrir Gmail (web)','Obre Gmail (web)');
 cancel.textContent=tr('Cerrar','Tanca');
 function accessMode(){return pending&&include.checked}
 function updateMode(){
  group.hidden=!accessMode();
  whatsapp.disabled=!phone||(accessMode()&&!copied);
  mail.disabled=gmail.disabled=!email||(accessMode()&&!copied);
  copy.disabled=!accessMode()||!provisionalFormat(keyInput.value)||!body.value.trim();
  renew.disabled=!accessMode();
 }
 function resetCopy(){
  copied=false;fallback.value='';fallback.hidden=true;
  updateMode();
 }
 include.onchange=resetCopy;keyInput.oninput=resetCopy;body.oninput=resetCopy;
 copy.onclick=async()=>{
  if(n!==adminSerial||!modal.open||management.hidden||$('#admin').hidden||$('#editor').hidden||!accessMode())return;
  const key=provisionalFormat(keyInput.value);
  if(!key||!body.value.trim())return;
  const value=accessMessage(body.value,p.num,accessUrl,key,lang===2);
  // Never put this value in an external link, localStorage or server logs.
  try{
   await navigator.clipboard.writeText(value);
   if(n!==adminSerial||!modal.open||!accessMode()||provisionalFormat(keyInput.value)!==key||accessMessage(body.value,p.num,accessUrl,key,lang===2)!==value)return;
   copied=true;
   find('[role=alert]').textContent=tr('Aviso copiado. Abre WhatsApp o correo y PEGA el texto completo antes de enviarlo.','Avís copiat. Obre WhatsApp o correu i ENGANXA el text complet abans d’enviar-lo.');
  }catch{
   if(n!==adminSerial||!modal.open||!accessMode()||provisionalFormat(keyInput.value)!==key||accessMessage(body.value,p.num,accessUrl,key,lang===2)!==value)return;
   fallback.value=value;fallback.hidden=false;fallback.focus();fallback.select();copied=true;
   find('[role=alert]').textContent=tr('Copia el texto seleccionado (Ctrl+C). Después abre el canal y pégalo.','Copia el text seleccionat (Ctrl+C). Després obre el canal i enganxa’l.');
  }
  updateMode();
 };
 renew.onclick=async()=>{
  if(n!==adminSerial||!modal.open||management.hidden||$('#admin').hidden||$('#editor').hidden||!accessMode())return;
  if(!confirm(tr('¿Generar una nueva clave SOLO para ','Generar una nova clau NOMÉS per a ')+p.name+' ('+p.num+')? '+tr('La anterior dejará de funcionar.','L’anterior deixarà de funcionar.')))return;
  modal.close();await save({num:p.num,version:p.version,action:'renewPending'});
  if(n===adminSerial&&!$('#issued').hidden&&$('#issuedNum').textContent===num)await notifyMember(num);
 };
 updateMode();
 whatsapp.style.background='#167445';mail.style.background='var(--blue)';gmail.style.background='#b3261e';
 if(!phone&&!email)find('[role=alert]').textContent=tr('Añade un teléfono o correo válido en Editar ficha.','Afegeix un telèfon o correu vàlid a Edita la fitxa.');
 f.onsubmit=e=>e.preventDefault();
 function prepare(channel){
  if(n!==adminSerial||management.hidden||$('#admin').hidden||$('#editor').hidden||!modal.open)return;
  const destination=channel==='whatsapp'?phone:email;
  if(accessMode()&&!copied)return;
  const link=channel==='gmail'?gmailDraft(email,subject.value,accessMode()?null:body.value):accessMode()?accessDraft(channel,phone,email,subject.value):contactLink(channel,phone,email,subject.value,body.value);
  if(!link){find('[role=alert]').textContent=tr('Revisa el mensaje, el asunto y el destinatario.','Revisa el missatge, l’assumpte i el destinatari.');return}
  if(!confirm(tr('¿Abrir el borrador individual para ','Obrir l’esborrany individual per a ')+p.name+' ('+destination+')?'))return;
  if(channel==='whatsapp'||channel==='gmail')window.open(link,'_blank','noopener,noreferrer');
  else window.location.href=link;
  find('[role=alert]').textContent=accessMode()?tr('Pega el aviso de acceso copiado en tu aplicación. Verifica el destinatario antes de enviar.','Enganxa l’avís d’accés copiat a l’aplicació. Verifica el destinatari abans d’enviar.'):tr('Borrador solicitado. Revisa tu aplicación y envíalo allí; la entrega no está confirmada.','Esborrany sol·licitat. Revisa la teva aplicació i envia’l allà; el lliurament no està confirmat.');
 }
 whatsapp.onclick=()=>prepare('whatsapp');mail.onclick=()=>prepare('email');gmail.onclick=()=>prepare('gmail');
 cancel.onclick=()=>modal.close();
 modal.oncancel=null;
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
  const notify=document.createElement('button');notify.type='button';notify.textContent=tr('Notificar socio','Notifica el soci');
  notify.onclick=()=>notifyMember(p.num);r.append(notify);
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
