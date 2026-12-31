(()=>{
const box=$('#private'),management=$('#management'),form=$('#access'),add=$('#addMember');
let serial=0,adminSerial=0,delay,currentProfile=null;
const msg=(id,es,ca)=>$(id).textContent=tr(es,ca);
const pass=$('#card .pass'),details=document.createElement('section'),download=document.createElement('button'),cardState=document.createElement('p');
details.className='member-details';
download.type='button';download.className='downloadMemberCard';
cardState.className='member-card-state';
pass.append(cardState);
pass.after(download,details);
const memberStyle=document.createElement('style');
memberStyle.textContent=`
#private #card .pass{position:relative;padding:clamp(22px,6vw,36px);border-radius:8px;box-shadow:0 12px 30px #151e3620}
#private #card .pass h2{font-size:clamp(27px,6vw,44px);line-height:1.12;overflow-wrap:anywhere}
#private .member-card-state{margin:18px 0 0;color:#d9e7ff;font-size:14px}
#private .downloadMemberCard{margin:18px 0 0;border-radius:4px;font-weight:bold}
#private .member-details{margin:28px 0;padding:20px;background:#f2f4f8;border-radius:8px}
#private .member-details h3{margin:0 0 10px;font-size:23px}
#private .member-details dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:18px 0}
#private .member-details dt{font-size:13px;font-weight:bold;color:#484d52}
#private .member-details dd{margin:5px 0 0;color:#101115;white-space:pre-line;overflow-wrap:anywhere}
#private .member-details .member-wide{grid-column:1/-1}
#private .member-details p{margin:12px 0 0;font-size:14px}
#private .member-season{margin-top:24px;padding-top:18px;border-top:1px solid #b5c3d6}
#private .member-season>div{background:white;border-radius:6px;padding:14px;margin:12px 0}
#private .member-season button{margin-top:10px;font-weight:bold;border-radius:4px}
@media(max-width:470px){#private .member-details dl{grid-template-columns:1fr}}
`;
document.head.append(memberStyle);
function statusLabel(v){return v==='active'?tr('Alta','Alta'):v==='inactive'?tr('Baja','Baixa'):tr('Sin informar','Sense informar')}
function seasonNote(y){
 return Number(y)===2026?tr('2026 · Sin cuota para todos los socios (0,00 €)','2026 · Sense quota per a tots els socis (0,00 €)'):Number(y)===2025?tr('2025 · Titulares 25,00 € · Beneficiarios 5,00 €','2025 · Titulars 25,00 € · Beneficiaris 5,00 €'):'';
}
function duesLabel(v){return v==='paid'?tr('Al día','Al dia'):v==='pending'?tr('Pendiente','Pendent'):v==='exempt'?tr('Exenta','Exempta'):tr('Sin informar','Sense informar')}
const categoryLabel=v=>v==='individual'?tr('Titular · Individual','Titular · Individual'):v==='family-primary'?tr('Titular · Familiar','Titular · Familiar'):v==='family-beneficiary'?tr('Beneficiario · Familiar','Beneficiari · Familiar'):tr('Sin informar','Sense informar');
const feeAmount=v=>Number.isSafeInteger(v)?new Intl.NumberFormat(lang===2?'ca-ES':'es-ES',{style:'currency',currency:'EUR'}).format(v/100):'—';
function dateLabel(v){return /^\d{4}-\d{2}-\d{2}$/.test(v||'')?v.split('-').reverse().join('/'):'—'}
const methodLabel=k=>k==='bizum'?'Bizum':tr('Transferencia','Transferència');
function paymentPanel(row,s,profile){
 const cfg=profile.payments;
 const line=(parent,text)=>{const p=document.createElement('p');p.textContent=text;parent.append(p);return p};
 if(s.report){
  line(row,methodLabel(s.report)+' · '+tr('Pago comunicado. Pendiente de verificación por el club. No repitas el pago.','Pagament comunicat. Pendent de verificació pel club. No repeteixis el pagament.'));return;
 }
 if(!s.amountCents){line(row,tr('Importe por confirmar. Consulta al club antes de pagar.','Import pendent de confirmar. Consulta el club abans de pagar.'));return}
 if(!cfg?.iban&&!cfg?.bizum){line(row,tr('El club todavía no ha habilitado el cobro de esta cuota.','El club encara no ha habilitat el cobrament d’aquesta quota.'));return}
 const concept='BMW '+profile.num+' '+s.year;
 const box=document.createElement('div');box.style.overflowWrap='anywhere';
 line(row,tr('Realiza un único pago desde tu banco y avisa al club después.','Fes un únic pagament des del teu banc i avisa el club després.'));
 for(const k of ['bizum','iban']){
  if(!cfg[k])continue;
  const b=document.createElement('button');b.type='button';b.textContent=methodLabel(k);b.style.marginRight='8px';row.append(b);
  b.onclick=()=>{
   box.replaceChildren();
   line(box,tr('Beneficiario · ','Beneficiari · ')+cfg.holder);
   line(box,(k==='iban'?'IBAN':'Bizum')+' · '+cfg[k]).style.fontWeight='bold';
   line(box,tr('Concepto · ','Concepte · ')+concept+' · '+feeAmount(s.amountCents));
   line(box,tr('Verifica el beneficiario en tu banco antes de pagar. Este botón solo envía un aviso.','Verifica el beneficiari al teu banc abans de pagar. Aquest botó només envia un avís.'));
   const send=document.createElement('button');send.type='button';send.textContent=tr('Ya he pagado por ','Ja he pagat per ')+methodLabel(k);box.append(send);
   send.onclick=async()=>{
    if(!confirm(tr('¿Ya has realizado el pago? Avisar al club.','Ja has fet el pagament? Avisa el club.')+' '+concept+' · '+feeAmount(s.amountCents)))return;
    send.disabled=true;
    try{
     await api('member/report',{method:k,year:s.year,version:s.version,configVersion:cfg.version});
     if(currentProfile===profile)await refresh();
    }catch(e){
     if(e===409||e===401)return refresh();
     line(box,tr('No se pudo confirmar el aviso. Actualiza la página.','No s’ha pogut confirmar l’avís. Actualitza la pàgina.'));
    }
   };
  };
 }
 row.append(box);
}

function renderDetails(profile){
 const fields=profile.fields||{};
 pass.querySelector('small').textContent=tr('Carnet digital','Carnet digital');
 cardState.textContent=tr('Estado del socio: ','Estat del soci: ')+statusLabel(fields.status);
 download.textContent=tr('Guardar identificación (PNG)','Desa la identificació (PNG)');
 download.hidden=fields.status!=='active';
 details.replaceChildren();
 const h=document.createElement('h3'),list=document.createElement('dl'),note=document.createElement('p');
 h.textContent=tr('Mis datos','Les meves dades');
 for(const [label,value,wide] of [
  [tr('Correo electrónico','Correu electrònic'),fields.email,true],
  [tr('Teléfono','Telèfon'),fields.phone],
  [tr('Fecha de alta','Data d’alta'),dateLabel(fields.joined)],
  [tr('Población','Població'),fields.city],
  [tr('Provincia','Província'),fields.province],
  [tr('Estado de socio','Estat de soci'),statusLabel(fields.status)],
  [tr('Cuota en ficha anterior','Quota a la fitxa anterior'),duesLabel(fields.dues)],
  [tr('Mis vehículos BMW','Els meus vehicles BMW'),fields.vehicles,true]
 ]){
  const item=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
  if(wide)item.className='member-wide';
  dt.textContent=label;dd.textContent=typeof value==='string'&&value.trim()?value:'—';
  item.append(dt,dd);list.append(item);
 }
 note.textContent=tr('Estos son los datos registrados por el club. Si hay algún error, contacta con administración.','Aquestes són les dades registrades pel club. Si hi ha cap error, contacta amb administració.');
 details.append(h,list,note);
 const seasons=Array.isArray(profile.seasons)?profile.seasons:[];
 const section=document.createElement('section');section.className='member-season';
 const sh=document.createElement('h3');sh.textContent=tr('Mis cuotas, pagos y carnets','Les meves quotes, pagaments i carnets');section.append(sh);
 for(const year of [2025,2026]){
  const note=document.createElement('p');note.textContent=seasonNote(year);section.append(note);
 }
 if(!seasons.length){
  const n=document.createElement('p');n.textContent=tr('Todavía no hay cuotas anuales registradas.','Encara no hi ha quotes anuals registrades.');section.append(n);
 }
 for(const s of seasons){
  const row=document.createElement('div'),heading=document.createElement('strong'),p=document.createElement('p');
  heading.textContent=String(s.year)+' · '+categoryLabel(s.category);
  p.textContent=duesLabel(s.status)+' · '+feeAmount(s.amountCents)+(s.paidOn?' · '+tr('Pago: ','Pagament: ')+dateLabel(s.paidOn):'');
  row.append(heading,p);
  if(s.status==='pending'&&fields.status!=='inactive')paymentPanel(row,s,profile);
  if(s.cardIssued&&fields.status==='active'){
   const button=document.createElement('button');button.type='button';button.textContent=tr('Guardar carnet ','Desa el carnet ')+s.year;
   button.onclick=()=>downloadCard(s.year);row.append(button);
  }else{
   const state=document.createElement('p');state.textContent=tr('Carnet anual todavía no disponible','Carnet anual encara no disponible');row.append(state);
  }
  section.append(row);
 }
 details.append(section);
}
function downloadCard(year=null){
 const p=currentProfile;
 if(!p||p.fields?.status!=='active'||$('#card').hidden||box.hidden||location.hash!=='#socios'||p.expiry<=Date.now())return;
 const annual=year===null?null:p.seasons?.find(s=>s.year===year&&s.cardIssued&&['paid','exempt'].includes(s.status)&&s.category);
 if(year!==null&&!annual)return;
 // Generate only the identity card on-device; never include contact data or credentials.
 const c=document.createElement('canvas');c.width=1080;c.height=680;
 const g=c.getContext('2d');if(!g)return;
 const bg=g.createLinearGradient(0,0,1080,680);bg.addColorStop(0,'#101115');bg.addColorStop(1,'#11276d');g.fillStyle=bg;g.fillRect(0,0,1080,680);
 for(const [x,color] of [[56,'#67c9ff'],[110,'#193bc1'],[164,'#e52739']]){g.fillStyle=color;g.beginPath();g.moveTo(x+14,58);g.lineTo(x+62,58);g.lineTo(x+48,97);g.lineTo(x,97);g.fill()}
 g.fillStyle='#fff';g.font='bold 31px Arial';g.fillText('BMW CAR CLUB CATALUNYA',248,88,780);
 g.font='bold 25px Arial';g.fillText(annual?tr('CARNET · TEMPORADA ','CARNET · TEMPORADA ')+annual.year:tr('IDENTIFICACIÓN DE SOCIO','IDENTIFICACIÓ DE SOCI'),58,174,956);
 const name=String(p.name), maxWidth=956;let size=65,lines=[];
 function wrap(){const result=[];let line='';for(const word of name.split(/\s+/)){const trial=line?line+' '+word:word;if(line&&g.measureText(trial).width>maxWidth){result.push(line);line=word}else line=trial}if(line)result.push(line);return result}
 do{g.font='bold '+size+'px Arial';lines=wrap();if(lines.length<=3&&lines.every(l=>g.measureText(l).width<=maxWidth))break;size-=3}while(size>24);
 lines.slice(0,3).forEach((line,i)=>g.fillText(line,58,265+i*(size+10),maxWidth));
 if(annual){g.font='bold 28px Arial';g.fillText(categoryLabel(annual.category),58,478,maxWidth)}
 g.font='bold 33px Arial';g.fillText(tr('Número de socio · ','Número de soci · ')+p.num,58,525,maxWidth);
 g.font='22px Arial';g.fillStyle='#d9e7ff';g.fillText(tr('Identificación del club · Consulta de vigencia en la web','Identificació del club · Consulta de vigència al web'),58,600,maxWidth);
 g.fillStyle='#67c9ff';g.fillRect(0,665,1080,15);
 const a=document.createElement('a');a.download='BMW-Car-Club-Catalunya-'+p.num+(annual?'-'+annual.year:'')+'.png';a.href=c.toDataURL('image/png');a.click();
}
download.onclick=()=>downloadCard();
function wipe(){
 clearTimeout(delay);serial++;currentProfile=null;details.replaceChildren();cardState.textContent='';download.hidden=true;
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
 currentProfile=profile;renderDetails(profile);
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
 f.querySelector('p').textContent=tr('La baja retira el acceso y los carnets. Si dejas la fecha de baja vacía se usará la de hoy. Para volver, selecciona Alta, borra la fecha de baja, guarda y pulsa Reactivar en la lista.','La baixa retira l’accés i els carnets. Si deixes la data de baixa buida es farà servir la d’avui. Per tornar, selecciona Alta, esborra la data de baixa, desa i prem Reactiva a la llista.');
 submit.textContent=tr('Guardar cambios','Desa els canvis');
 cancel.textContent=tr('Cancelar','Cancel·la');
 cancel.onclick=()=>modal.close();
 modal.oncancel=e=>{if(submit.disabled)e.preventDefault()};
 f.onsubmit=async e=>{
  e.preventDefault();
  const {name,...fields}=Object.fromEntries(new FormData(f));
  if(fields.status!=='inactive'&&(fields.left||(p.fields.status==='inactive'&&!fields.status))){
   f.querySelector('[role=alert]').textContent=tr('Para volver al club selecciona Alta y borra la fecha de baja.','Per tornar al club selecciona Alta i esborra la data de baixa.');return;
  }
  if(fields.status==='inactive'&&(p.active||p.fields.status!=='inactive')&&!confirmLeave(p))return;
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

async function notifyMember(num,year=null){
 const n=adminSerial;
 if(modal.open||management.hidden||$('#admin').hidden||$('#editor').hidden)return;
 let p;
 try{p=await api('members',year?{action:'feeReminder',num,year}:{action:'profile',num})}catch(e){if(n===adminSerial)problem(e);return}
 if(n!==adminSerial||management.hidden||$('#admin').hidden||$('#editor').hidden||modal.open)return;
 if(year&&p.blocked){
  const reason={
   amount:tr('Revisa el importe y la modalidad de la cuota.','Revisa l’import i la modalitat de la quota.'),
   methods:tr('Activa Bizum o transferencia antes de enviar el aviso.','Activa Bizum o transferència abans d’enviar l’avís.'),
   reported:tr('El socio ya ha comunicado el pago. Comprueba el ingreso.','El soci ja ha comunicat el pagament. Comprova l’ingrés.'),
   status:tr('La cuota ya no está pendiente o el socio no tiene acceso.','La quota ja no està pendent o el soci no té accés.')
  }[p.blocked];
  $('#report').textContent=reason;window.alert(reason);await reload();return;
 }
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
 if(year){
  modal.querySelector('h2').textContent=tr('Notificar cuota pendiente','Notifica la quota pendent');
  const via=p.channels.map(methodLabel).join(' o ');
  const total=feeAmount(p.amountCents);
  subject.value=tr('Cuota pendiente de ','Quota pendent de ')+year+' · BMW Car Club Catalunya';
  body.value=tr(
   `Hola, ${p.name}.

Ya puedes abonar tu cuota de ${year} de BMW Car Club Catalunya.

N.º de socio: ${p.num}
Importe pendiente: ${total}
Forma de pago: ${via}

Consulta los datos de pago en tu área privada:
${accessUrl}

Después de pagar desde tu banco, pulsa «Ya he pagado» en el área privada. Si ya has pagado, no repitas el pago.

¡Gracias!
BMW Car Club Catalunya`,
   `Hola, ${p.name}.

Ja pots abonar la quota de ${year} de BMW Car Club Catalunya.

Núm. de soci: ${p.num}
Import pendent: ${total}
Forma de pagament: ${via}

Consulta les dades de pagament a la teva àrea privada:
${accessUrl}

Després de pagar des del banc, prem «Ja he pagat» a l’àrea privada. Si ja has pagat, no repeteixis el pagament.

Gràcies!
BMW Car Club Catalunya`);
 }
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

/* Annual fee ledger. Records are manual accounting information only: no payment is collected. */
const duesButton=document.createElement('button');
duesButton.type='button';duesButton.style.background='var(--blue)';duesButton.style.fontWeight='bold';
const methodsButton=document.createElement('button');
methodsButton.type='button';add.before(methodsButton);
methodsButton.onclick=async()=>{
 const token=adminSerial;
 let cfg;
 try{cfg=await api('members',{action:'paymentMethods'})}catch(e){if(token===adminSerial)problem(e);return}
 if(token!==adminSerial||modal.open||management.hidden)return;
 modal.innerHTML='<h2 id="profileHeading"></h2><form autocomplete="off"><p></p><div class="fields"></div><div class="actions"><div role="alert"></div><button type="submit"></button><button type="button"></button></div></form>';
 const f=modal.querySelector('form'),submit=f.querySelector('[type=submit]'),close=f.querySelector('[type=button]');
 modal.querySelector('h2').textContent=methodsButton.textContent;
 f.querySelector('p').textContent=tr('Introduce solo datos de cobro del club verificados por el banco. Para Bizum, confirma que el número admite cuotas. Deja vacío cada método que quieras desactivar. Los datos se mostrarán a socios con cuotas pendientes.','Introdueix només dades de cobrament del club verificades pel banc. Per a Bizum, confirma que el número admet quotes. Deixa buit cada mètode que vulguis desactivar. Les dades es mostraran als socis amb quotes pendents.');
 for(const [key,label] of [['holder',tr('Titular de la cuenta','Titular del compte')],['bizum',tr('Bizum · móvil del club (+34)','Bizum · mòbil del club (+34)')],['iban',tr('Transferencia · IBAN español','Transferència · IBAN espanyol')]]){
  const l=document.createElement('label'),i=document.createElement('input');l.className='wide';l.textContent=label;i.name=key;i.value=cfg[key];i.maxLength=key==='holder'?120:40;l.append(i);f.querySelector('.fields').append(l);
 }
 close.textContent=tr('Cerrar','Tanca');close.onclick=()=>modal.close();
 submit.textContent=tr('Guardar métodos','Desa els mètodes');
 modal.oncancel=e=>{if(submit.disabled)e.preventDefault()};
 f.onsubmit=async e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(f));
  if(!confirm(tr('¿Guardar estos datos de cobro para los socios?','Vols desar aquestes dades de cobrament per als socis?')+'\n'+[data.holder,data.bizum,data.iban].join('\n')))return;
  submit.disabled=close.disabled=true;
  try{
   const saved=await api('members',{action:'saveMethods',version:cfg.version,...data});
   if(token!==adminSerial)return;
   modal.close();
   const active=['bizum','iban'].filter(k=>saved[k]).map(methodLabel);
   $('#report').textContent=active.length?tr('Métodos activos · ','Mètodes actius · ')+active.join(' · '):tr('Cobros desactivados','Cobraments desactivats');
  }catch(err){
   if(token!==adminSerial)return;
   if(err===401)problem(err);
   else f.querySelector('[role=alert]').textContent=err===400?tr('Revisa el titular, el móvil y el IBAN.','Revisa el titular, el mòbil i l’IBAN.'):tr('No se ha guardado. Cierra y vuelve a abrir.','No s’ha desat. Tanca i torna a obrir.');
  }finally{submit.disabled=close.disabled=false}
 };
 modal.showModal();
};
function duesButtonLabel(){methodsButton.textContent=tr('Configurar Bizum y transferencia','Configura Bizum i transferència');duesButton.textContent=tr('Gestión de cuotas y carnets','Gestió de quotes i carnets')}
duesButtonLabel();add.before(duesButton);
const duesStyle=document.createElement('style');duesStyle.textContent=`
#profileDialog .dues-toolbar{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:12px}
#profileDialog .dues-summary{padding:12px;background:#edf2fa;border-radius:4px;font-weight:bold}
#profileDialog .dues-row{border:1px solid #d5d9e3;padding:12px;border-radius:5px;margin:9px 0;overflow-wrap:anywhere}
#profileDialog .dues-row p{margin:5px 0 10px}
#profileDialog .dues-edit{margin:12px 0}
#profileDialog .dues-issue{display:flex;align-items:center;gap:7px;margin:16px 0}
#profileDialog .dues-issue input{width:auto;margin:0}
#profileDialog .dues-history{font-size:14px;white-space:pre-line;overflow-wrap:anywhere}
@media(max-width:500px){#profileDialog .dues-toolbar{grid-template-columns:1fr}}
`;document.head.append(duesStyle);
function openDues(target=null,preset='pending'){
 if(modal.open||management.hidden||$('#admin').hidden||$('#editor').hidden)return;
 const token=adminSerial;
 modal.innerHTML='<small>BMW Car Club Catalunya</small><h2 id="profileHeading"></h2><section data-dues><div class="dues-toolbar"><label class="yearLabel"><span></span><input type="number" min="2000" max="2100" step="1"></label><label class="searchLabel"><span></span><input type="search"></label><label class="statusLabel"><span></span><select></select></label><div><button type="button" class="refreshDues"></button></div></div><p class="dues-summary" role="status"></p><div class="dues-list"></div><div class="dues-edit" hidden></div><p class="dues-note"></p><div class="actions"><div role="alert"></div><button type="button" class="closeDues"></button></div></section>';
 const root=modal.querySelector('[data-dues]'),find=s=>root.querySelector(s),year=find('.yearLabel input'),search=find('.searchLabel input'),status=find('.statusLabel select'),list=find('.dues-list'),edit=find('.dues-edit'),toolbar=find('.dues-toolbar'),summary=find('.dues-summary'),alert=find('[role=alert]');
 let seq=0,rows=[],loadedYear=0,saving=false;
 function alive(){return token===adminSerial&&modal.open&&!management.hidden&&!$('#admin').hidden&&!$('#editor').hidden&&modal.querySelector('[data-dues]')===root}
 modal.querySelector('h2').textContent=tr('Gestión de cuotas y carnets','Gestió de quotes i carnets');
 find('.yearLabel span').textContent=tr('Temporada','Temporada');year.value=groupYear.value;
 find('.searchLabel span').textContent=tr('Buscar socio','Cerca soci');
 find('.statusLabel span').textContent=tr('Estado de cuota','Estat de quota');
 for(const [v,t] of [['all',tr('Todos','Tots')],['',tr('Sin registrar','Sense registrar')],['paid',duesLabel('paid')],['pending',duesLabel('pending')],['exempt',duesLabel('exempt')]])status.add(new Option(t,v));
 find('.refreshDues').textContent=tr('Actualizar','Actualitza');find('.closeDues').textContent=tr('Cerrar','Tanca');
 find('.dues-note').textContent=tr('Registro manual, sin cobro automático. Un carnet anual se emite expresamente para un socio de alta con cuota pagada o exenta y modalidad indicada. La identificación anterior no se modifica.','Registre manual, sense cobrament automàtic. Un carnet anual s’emet expressament per a un soci d’alta amb quota pagada o exempta i modalitat indicada. La identificació anterior no es modifica.');
 function effectiveIssued(row){return !!row.issuedAt&&row.enabled&&row.memberStatus==='active'&&['paid','exempt'].includes(row.status)&&!!row.category}
 function render(){
  if(!alive())return;
  list.replaceChildren();
  const counted=k=>rows.filter(r=>r.status===k).length;
  summary.textContent=(seasonNote(loadedYear)||loadedYear)+' · '+tr('Al día ','Al dia ')+counted('paid')+' · '+tr('Pendientes ','Pendents ')+counted('pending')+' · '+tr('Exentas ','Exemptes ')+counted('exempt')+' · '+tr('Sin registrar ','Sense registrar ')+counted('')+' · '+tr('Carnets disponibles ','Carnets disponibles ')+rows.filter(effectiveIssued).length;
  const q=search.value.trim().toLowerCase();
  for(const p of rows){
   if((status.value!=='all'&&p.status!==status.value)||!(p.name+' '+p.num).toLowerCase().includes(q))continue;
   const row=document.createElement('div'),h=document.createElement('strong'),info=document.createElement('p'),btn=document.createElement('button');
   row.className='dues-row';h.textContent=p.num+' · '+p.name;
   info.textContent=(p.status?duesLabel(p.status):tr('Sin registrar','Sense registrar'))+' · '+feeAmount(p.amountCents)+' · '+categoryLabel(p.category)+' · '+(effectiveIssued(p)?tr('Carnet emitido','Carnet emès'):tr('Carnet no disponible','Carnet no disponible'));
   if(loadedYear===2026&&p.priorStatus&&p.priorStatus!=='exempt')info.textContent+=tr(' · Revisar historial anterior',' · Revisa l’historial anterior');
   if(p.review)info.textContent+=tr(' · Revisar importe',' · Revisa l’import');
   btn.type='button';btn.textContent=tr('Editar cuota y carnet','Edita la quota i el carnet');btn.onclick=()=>editor(p);
   row.append(h,info,btn);list.append(row);
  }
  if(!list.children.length){const p=document.createElement('p');p.textContent=tr('No hay socios para este filtro.','No hi ha socis per a aquest filtre.');list.append(p)}
 }
 async function loadYear(){
  const y=Number(year.value),n=++seq;alert.textContent='';list.replaceChildren();rows=[];summary.textContent=tr('Cargando…','Carregant…');
  if(!Number.isInteger(y)||y<2000||y>2100){alert.textContent=tr('Indica una temporada entre 2000 y 2100.','Indica una temporada entre 2000 i 2100.');summary.textContent='';return}
  try{const data=await api('members',{action:'duesList',year:y});if(alive()&&n===seq){loadedYear=y;rows=data;render();
    if(target&&n===1){
     const record=rows.find(row=>row.num===target.num);
     if(!record||record.memberStatus==='inactive'||record.status!==(target.feeStatus||'')){
      alert.textContent=tr('La ficha ha cambiado. Actualiza la lista.','La fitxa ha canviat. Actualitza la llista.');reload();return;
     }
     editor(record,true);
    }}}
  catch(err){if(!alive()||n!==seq)return;if(err===401)problem(err);else{summary.textContent='';alert.textContent=tr('No se pudieron consultar las cuotas.','No s’han pogut consultar les quotes.')}}
 }
 function showList(){edit.hidden=true;edit.replaceChildren();toolbar.hidden=summary.hidden=list.hidden=false;alert.textContent='';render()}
 function editor(p,direct=false){
  if(!alive()||!loadedYear)return;
  toolbar.hidden=summary.hidden=list.hidden=true;edit.hidden=false;alert.textContent='';
  edit.innerHTML='<h3></h3><form autocomplete="off"><div class="fields"><label class="feeStatus"><span></span><select required name="status"></select></label><label class="category"><span></span><select name="category"></select></label><label class="amount"><span></span><input name="amount" type="number" min="0" max="999999.99" step="0.01" inputmode="decimal"></label><label class="paidOn"><span></span><input name="paidOn" type="date"></label></div><p class="membership"></p><label class="dues-issue"><input type="checkbox" name="issue"><span></span></label><div class="actions"><button type="submit"></button><button type="button" class="back"></button><button type="button" class="history"></button></div><div class="dues-history"></div></form>';
  const y=loadedYear,f=edit.querySelector('form'),q=s=>f.querySelector(s),st=f.elements.status,cat=f.elements.category,amount=f.elements.amount,paid=f.elements.paidOn,issue=f.elements.issue,submit=q('[type=submit]'),history=q('.history'),back=q('.back');
  edit.querySelector('h3').textContent=p.num+' · '+p.name+' · '+y;
  q('.feeStatus span').textContent=tr('Estado de cuota','Estat de quota');
  q('.category span').textContent=tr('Modalidad de socio','Modalitat de soci');
  q('.amount span').textContent=tr('Importe (€), opcional','Import (€), opcional');
  q('.paidOn span').textContent=tr('Fecha de pago, opcional','Data de pagament, opcional');
  for(const v of ['pending','paid','exempt'])st.add(new Option(duesLabel(v),v));
  for(const v of ['','individual','family-primary','family-beneficiary'])cat.add(new Option(categoryLabel(v),v));
  st.value=p.status||'pending';cat.value=p.category||'';amount.value=p.amountCents===null?'':(p.amountCents/100).toFixed(2);paid.value=p.paidOn||'';
  q('.membership').textContent=tr('Estado de ficha: ','Estat de fitxa: ')+statusLabel(p.memberStatus)+(p.enabled?'':tr(' · Acceso suspendido',' · Accés suspès'));
  q('.dues-issue span').textContent=tr('Emitir / mantener carnet de esta temporada','Emet / mantén el carnet d’aquesta temporada');
  issue.checked=effectiveIssued(p);
  submit.textContent=tr('Guardar cuota y carnet','Desa la quota i el carnet');back.textContent=tr('Volver','Torna');history.textContent=tr('Ver historial','Mostra l’historial');
  if(y===2026){
   st.value='exempt';st.disabled=true;amount.value='0';
   if(p.priorStatus&&p.priorStatus!=='exempt')q('.membership').textContent+=tr(' · Registro anterior en el historial. Guardar sustituirá su estado por exenta.',' · Registre anterior a l’historial. Desar canviarà l’estat a exempta.');
  }
  if(seasonNote(y)){
   const note=document.createElement('p');note.textContent=seasonNote(y);f.prepend(note);
   q('.amount span').textContent=tr('Importe (€)','Import (€)');
  }
  function eligibility(){
   if(y===2025){
    amount.readOnly=true;
    cat.required=st.value!=='exempt';
    amount.value=!cat.required||!cat.value?'':cat.value==='family-beneficiary'?'5.00':'25.00';
   }
   paid.disabled=st.value!=='paid';if(paid.disabled)paid.value='';
   if(st.value==='exempt'&&amount.value!==''&&Number(amount.value)!==0)amount.value='';
   amount.disabled=st.value==='exempt';
   issue.disabled=!p.enabled||(p.memberStatus!=='active'&&!(direct&&preset==='paid'))||!cat.value||!['paid','exempt'].includes(st.value);
   if(issue.disabled)issue.checked=false;
  }
  if(direct&&p.status!==preset){
   if(p.status)q('.membership').textContent+=' · '+tr('Cuota actual: ','Quota actual: ')+duesLabel(p.status);
   st.value=preset;
   if(preset==='paid'){
    submit.textContent=tr('Confirmar cuota pagada','Confirma la quota pagada');
    submit.style.background='#08623f';
    q('.membership').textContent+=tr(' · Al confirmar, el socio quedará de alta y al corriente. Se mantendrá su acceso actual.',' · En confirmar, el soci quedarà d’alta i al corrent. Es mantindrà l’accés actual.');
    st.disabled=true;
   }
  }
  st.onchange=()=>{if(st.value===p.status){paid.value=p.paidOn||'';issue.checked=effectiveIssued(p)}eligibility()};cat.onchange=eligibility;eligibility();
  back.onclick=()=>{if(!saving)showList()};
  history.onclick=async()=>{
   history.disabled=true;const box=q('.dues-history');box.textContent=tr('Cargando historial…','Carregant l’historial…');
   try{
    const entries=await api('members',{action:'duesHistory',year:y,num:p.num});
    if(!alive()||!edit.contains(f))return;
    box.replaceChildren();
    if(!entries.length){box.textContent=tr('No hay cambios anteriores registrados.','No hi ha canvis anteriors registrats.');return}
    const brief=r=>[duesLabel(r.status),categoryLabel(r.category),feeAmount(r.amountCents),r.paidOn?dateLabel(r.paidOn):'—',r.issuedAt?tr('Carnet emitido','Carnet emès'):tr('Sin carnet','Sense carnet')].join(' · ');
    for(const e of entries){const d=document.createElement('p');d.textContent=new Date(e.changedAt).toLocaleString(lang===2?'ca-ES':'es-ES')+'\n'+brief(e.previous)+' → '+brief(e.current);box.append(d)}
   }catch(err){if(alive()&&edit.contains(f)){if(err===401)problem(err);else box.textContent=tr('No se pudo consultar el historial.','No s’ha pogut consultar l’historial.')}}
   finally{history.disabled=false}
  };
  f.onsubmit=async e=>{
   e.preventDefault();if(!alive()||saving)return;
   const value=amount.value.trim();let cents=value===''?null:Math.round(Number(value)*100);
   if(value!==''&&(!Number.isFinite(Number(value))||!Number.isSafeInteger(cents)||cents<0||cents>99999999)){alert.textContent=tr('Revisa el importe.','Revisa l’import.');return}
   if(st.value==='exempt')cents=null;
   if(st.value==='pending'&&p.status&&p.status!=='pending'&&!confirm(p.num+' · '+p.name+' · '+y+'\n'+tr('¿Cambiar la cuota de «'+duesLabel(p.status)+'» a pendiente? Se retirará el carnet de esta temporada si está emitido.','Vols canviar la quota de «'+duesLabel(p.status)+'» a pendent? Es retirarà el carnet de la temporada si està emès.')))return;
   saving=true;submit.disabled=back.disabled=true;alert.textContent='';
   try{
    const result=await api('members',{action:'duesSave',...(direct&&preset==='paid'?{markPaid:true,memberVersion:target.version}:{}),num:p.num,year:y,status:st.value,category:cat.value,amountCents:cents,paidOn:paid.disabled?'':paid.value,issueCard:!issue.disabled&&issue.checked,version:p.version});
    if(alive()){Object.assign(p,result);
     if(direct){
      modal.close();
      selected=result.status==='pending'?'pending':'current';
      $('#report').textContent=p.num+' · '+p.name+' · '+y+' · '+duesLabel(result.status);
      reload();return;
     }
     showList();reload();alert.textContent=tr('Cuota y carnet guardados.','Quota i carnet desats.')}
   }catch(err){
    if(!alive())return;
    if(err===401)problem(err);else alert.textContent=err===409?tr('Otro cambio modificó esta ficha. Vuelve y actualiza antes de guardar.','Un altre canvi ha modificat aquesta fitxa. Torna i actualitza abans de desar.'):tr('No se guardó. Revisa estado, modalidad, importe y fecha.','No s’ha desat. Revisa estat, modalitat, import i data.');
   }finally{saving=false;submit.disabled=back.disabled=false}
  };
 }
 find('.refreshDues').onclick=loadYear;year.onchange=loadYear;search.oninput=status.onchange=render;
 find('.closeDues').onclick=()=>{if(!saving)modal.close()};modal.oncancel=e=>{if(saving)e.preventDefault()};
 modal.showModal();loadYear();
}
duesButton.onclick=()=>openDues();

function clearAdmin(){
 if(modal.open)modal.close();
 selected='current';$('#onlySuspended').checked=false;groupYear.value=thisYear;adminSerial++;clearKey();add.reset();$('#records').replaceChildren();$('#filter').value='';filter();$('#report').textContent='';
}
function confirmLeave(p){
 return confirm(tr('¿Dar de baja a ','Vols donar de baixa ')+p.num+' · '+p.name+'?\n'+tr('Se cerrará su sesión y se retirarán el acceso y los carnets digitales. Se conservarán la ficha y las cuotas.','Es tancarà la sessió i es retiraran l’accés i els carnets digitals. Es conservaran la fitxa i les quotes.'));
}
const groupYear=$('#groupYear'),groups=[...document.querySelectorAll('#memberGroups button')];
const thisYear=new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Europe/Madrid'}).format(new Date());
for(let y=2000;y<=2100;y++)groupYear.add(new Option(String(y),String(y)));
groupYear.value=thisYear;
let selected='current',requestId=0;
groupYear.onchange=reload;
$('#onlySuspended').onchange=filter;
for(const button of groups)button.onclick=()=>{selected=button.dataset.group;filter()};
function filter(){
 const q=$('#filter').value.toLowerCase().trim();
 const counts={current:0,inactive:0,pending:0};
 for(const r of $('#records').children){
  const matches=(!$('#onlySuspended').checked||r.dataset.suspended==='true')&&r.firstChild.textContent.toLowerCase().includes(q);
  if(matches)counts[r.dataset.group]++;
  r.hidden=!matches||r.dataset.group!==selected;
 }
 for(const button of groups){
  button.setAttribute('aria-pressed',String(button.dataset.group===selected));
  button.querySelector('b').textContent=counts[button.dataset.group];
 }
 if(groupYear.value==='2026'&&selected!=='inactive'){$('#groupInfo').textContent=seasonNote(2026);return}
 $('#groupInfo').textContent=(groupYear.value==='2025'?seasonNote(2025)+' · ':'')+(!counts[selected]?tr('Sin resultados. ','Sense resultats. '):'')+
  (selected==='inactive'?tr('Fichas de baja de todas las temporadas.','Fitxes de baixa de totes les temporades.'):
  tr('Las cuotas marcadas como pendientes en ','Les quotes marcades com a pendents el ')+groupYear.value+tr(' se muestran en un apartado separado.',' es mostren en un apartat separat.'));
}
$('#filter').oninput=filter;
function list(rows){
 $('#records').replaceChildren();
 for(const p of rows){
  const r=document.createElement('div'),label=document.createElement('strong');
  label.textContent=p.num+' · '+p.name;r.append(label);
  const state=document.createElement('span');
  const left=p.status==='inactive';
  r.dataset.suspended=String(!left&&!p.active);
  if(groupYear.value==='2026'){p.feeStatus='exempt';p.report=null}
  r.dataset.group=left?'inactive':p.feeStatus==='pending'?'pending':'current';
  state.textContent=left?statusLabel(p.status)+(p.left?' · '+dateLabel(p.left):'')+(p.active?tr(' · Acceso aún habilitado',' · Accés encara habilitat'):''):p.active?(p.pending?tr('Clave provisional','Clau provisional'):tr('Activo','Actiu')):tr('Suspendido','Suspès');if(!left)state.textContent+=' · '+tr('Cuota ','Quota ')+groupYear.value+' · '+duesLabel(p.feeStatus);
  if(!left&&p.feeStatus==='paid'){
   state.style.cssText='color:#075b38;background:#d9f6e5;padding:9px 12px;border-left:5px solid #087546;font-weight:bold';
   state.textContent=(p.status==='active'?tr('Activo · Al corriente','Actiu · Al corrent'):tr('Al corriente','Al corrent'))+tr(' · Cuota ',' · Quota ')+groupYear.value+tr(' pagada',' pagada')+(!p.active?tr(' · Acceso suspendido',' · Accés suspès'):p.pending?tr(' · Clave provisional',' · Clau provisional'):'');
  }
  r.append(state);
  if(!left&&p.report){
   const notice=document.createElement('span');
   notice.textContent=methodLabel(p.report)+' · '+tr('Pago comunicado. Verifica el ingreso antes de marcar la cuota pagada.','Pagament comunicat. Verifica l’ingrés abans de marcar la quota pagada.');
   notice.style.fontWeight='bold';r.append(notice);
  }
  const edit=document.createElement('button');
  edit.type='button';edit.textContent=tr('Editar ficha','Edita la fitxa');
  edit.onclick=()=>editProfile(p.num);r.append(edit);
  if(!left&&groupYear.value!=='2026'){
   const fee=document.createElement('button');
   fee.type='button';fee.className='feeAction';fee.style.background='#874600';
   fee.textContent=p.feeStatus==='pending'?tr('Gestionar cuota pendiente','Gestiona la quota pendent'):tr('Marcar cuota pendiente','Marca la quota pendent');
   fee.onclick=()=>openDues(p);r.append(fee);
   if(p.feeStatus!=='paid'){
    const paid=document.createElement('button');
    paid.type='button';paid.className='paidAction';paid.style.background='#08623f';
    paid.textContent=tr('Marcar cuota pagada','Marca la quota pagada');
    paid.onclick=()=>openDues(p,'paid');r.append(paid);
   }
  }
  if(!left&&p.active&&p.feeStatus==='pending'&&!p.report){
   const reminder=document.createElement('button');
   const season=Number(groupYear.value);
   reminder.type='button';reminder.className='feeReminder';reminder.style.background='#99410b';
   reminder.textContent=tr('Notificar cuota pendiente','Notifica la quota pendent');
   reminder.onclick=()=>notifyMember(p.num,season);r.append(reminder);
  }
  const notify=document.createElement('button');notify.type='button';notify.textContent=tr('Notificar socio','Notifica el soci');
  notify.onclick=()=>notifyMember(p.num);r.append(notify);
  function action(text,op){
   const b=document.createElement('button');b.type='button';b.textContent=text;
   b.onclick=()=>{
    if(confirm(text+' · '+label.textContent+'? '+tr('La clave y la sesión anteriores dejarán de funcionar.','La clau i la sessió anteriors deixaran de funcionar.')))
     save({num:p.num,version:p.version,action:op});
   };r.append(b);
  }
  if(!left)action(p.active?tr('Nueva clave','Nova clau'):tr('Reactivar','Reactiva'),'renew');
  if(p.active)action(tr('Suspender','Suspèn'),'disable');
  if(!left||p.active||!p.left){
   const b=document.createElement('button');b.type='button';
   b.textContent=left?tr('Completar baja','Completa la baixa'):tr('Dar de baja','Dona de baixa');
   b.style.background='#ac1928';
   b.onclick=()=>{if(confirmLeave(p))save({action:'leave',num:p.num,version:p.version})};
   r.append(b);
  }
  $('#records').append(r);
 }
 filter();
 if(!rows.length)msg('#report','Todavía no hay socios con ficha.','Encara no hi ha socis amb fitxa.');
}
function problem(e){
 if(e===401){error(e);clearAdmin();return}
 if(e===400)msg('#report','Revisa las fechas de alta y baja en Editar ficha.','Revisa les dates d’alta i baixa a Edita la fitxa.');
 else if(e===409)msg('#report','Número duplicado o ficha modificada. Actualiza la lista.','Número duplicat o fitxa modificada. Actualitza la llista.');
 else msg('#report','No se pudo completar la operación. Actualiza la lista.','No s’ha pogut completar l’operació. Actualitza la llista.');
}
async function reload(){
 const n=adminSerial,id=++requestId;
 const valid=()=>n===adminSerial&&id===requestId;
 $('#records').replaceChildren();filter();
 msg('#groupInfo','Cargando…','Carregant…');
 try{const rows=await api('members?year='+groupYear.value);if(valid())list(rows)}
 catch(e){if(valid()){filter();problem(e)}}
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
  if(data.action==='add'){selected='current';$('#onlySuspended').checked=false;filter()}
  if(result.key){
   $('#issuedNum').textContent=result.num;$('#issuedKey').value=result.key;
   $('#issued').hidden=false;$('#issuedKey').focus();$('#issuedKey').select();
  }else if(result.left)msg('#report','Baja registrada · '+result.num+' · '+dateLabel(result.left),'Baixa registrada · '+result.num+' · '+dateLabel(result.left));
  else msg('#report','Acceso suspendido.','Accés suspès.');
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
 if(!box.hidden){$('.copy').hidden=true;if(currentProfile)renderDetails(currentProfile)}
 duesButtonLabel();
 if(management.open&&!management.hidden)reload();
}));
window.addEventListener('pagehide',()=>{wipe();clearAdmin()});
window.addEventListener('pageshow',e=>{if(e.persisted){routeMember();if(location.hash==='#administracion')route()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!box.hidden&& !$('#card').hidden)refresh()});
routeMember();
})();
