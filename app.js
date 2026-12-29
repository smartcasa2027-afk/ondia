{
const SB_URL='https://aiwtakcyvxivnbyhfrpt.supabase.co';
const SB_KEY='sb_publishable_ebOzj15xKz4HEHlzBYP6LA_PTbaXCzx';
const GOOGLE_ID='215867914173-vqaq3e6eku4orafccigtpifcqm5bba2e.apps.googleusercontent.com';
const sb=supabase.createClient(SB_URL,SB_KEY);
const app=document.getElementById('app');
const P=new URLSearchParams(location.search);
const BASE=location.origin+location.pathname;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pesos=c=>'$'+(Number(c)/100).toLocaleString('es-AR',{maximumFractionDigits:2});
const fecha=d=>d?new Date(d+'T12:00').toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric'}):'—';
const hora=t=>new Date(t).toLocaleString('es-AR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const errMsg=e=>(e&&(e.message||e.error_description))||'Algo salió mal. Probá de nuevo.';
let GYM=null,MODS={};
function lum(hex){const n=parseInt(hex.slice(1),16),c=[n>>16,(n>>8)&255,n&255].map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]}
function brand(g){if(!g)return;const s=document.documentElement.style;
  if(g.color){s.setProperty('--am',g.color);s.setProperty('--brand',g.color);s.setProperty('--ink',lum(g.color)>.4?'#000':'#fff')}
  if(g.fondo)s.setProperty('--fondo',g.fondo)}
const oscuro=()=>GYM&&GYM.fondo&&lum(GYM.fondo)<.3
function head(title){
  if(GYM&&GYM.logo)return `<header class="${oscuro()?'oscuro':''}"><img class="logo" src="${esc(GYM.logo)}" alt="${esc(GYM.nombre)}"><span class="muted">OnDía</span></header>`;
  return `<header><div class="gym"><div class="badge">${esc((title||'O')[0])}</div>${esc(title||'OnDía')}</div><span class="muted">OnDía</span></header>`}
async function rpc(fn,args){const {data,error}=await sb.rpc(fn,args||{});if(error)throw error;return data}
async function cargarGym(slug){
  const {data,error}=await sb.from('gimnasios').select('id,slug,nombre,color,fondo,logo').eq('slug',slug).maybeSingle();
  if(error)throw error; if(!data)throw new Error('No encontramos ese gimnasio.');
  GYM=data;brand(GYM);
  const m=await sb.from('modulos').select('modulo,estado');(m.data||[]).forEach(x=>MODS[x.modulo]=x.estado);
}
const modOk=m=>MODS[m]==='activa';
function aviso(m){const e=MODS[m];if(!e||e==='activa')return'';return `<div class="card center"><span class="tag ${e==='mantenimiento'?'no':'wa'}">${e==='mantenimiento'?'En mantenimiento':'En construcción'}</span><p class="muted">Esta sección no está disponible por ahora.</p></div>`}
function modal(html){const d=document.createElement('div');d.className='modal';d.innerHTML=`<div class="card">${html}</div>`;document.body.appendChild(d);return d}

/* ---------- Login con Google (sin secreto: token de Google verificado por Supabase) ---------- */
async function sha256hex(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function pantallaLogin(titulo,sub,despues){
  app.innerHTML=head(GYM&&GYM.nombre)+`<main><div class="card center" style="margin-top:30px">${GYM&&GYM.logo?'':`<div class="badge" style="width:64px;height:64px;font-size:26px;margin:0 auto 12px">${esc((GYM&&GYM.nombre||'O')[0])}</div>`}<h2 style="margin:0 0 6px;font-weight:600">${esc(titulo)}</h2><p class="muted">${esc(sub)}</p><div id="gbtn"></div><div class="err" id="lerr" aria-live="polite"></div></div></main>`;
  const raw=crypto.randomUUID()+crypto.randomUUID(), hashed=await sha256hex(raw);
  const init=()=>{
    google.accounts.id.initialize({client_id:GOOGLE_ID,nonce:hashed,auto_select:false,
      callback:async r=>{const e=document.getElementById('lerr');e.textContent='Entrando…';
        const {error}=await sb.auth.signInWithIdToken({provider:'google',token:r.credential,nonce:raw});
        if(error){e.textContent='No se pudo entrar: '+errMsg(error);return}
        despues()}});
    google.accounts.id.renderButton(document.getElementById('gbtn'),{theme:'outline',size:'large',text:'continue_with',shape:'pill',locale:'es'});
  };
  (function esperar(n){if(window.google&&google.accounts&&google.accounts.id)init();else if(n<100)setTimeout(()=>esperar(n+1),100);else document.getElementById('lerr').textContent='No cargó el botón de Google. Revisá tu conexión.'})(0);
}
async function usuario(){const {data}=await sb.auth.getSession();return data.session&&data.session.user}
async function salir(){await sb.auth.signOut();location.reload()}

/* ---------- Alumno ---------- */
async function alumno(slug){
  await cargarGym(slug);
  const q=P.get('q'); if(q)sessionStorage.setItem('ondia_q',q);
  if(!await usuario())return pantallaLogin('Bienvenido a '+GYM.nombre,'Ingresá con tu cuenta de Google. Lo hacés una sola vez en este celu.',()=>alumno(slug));
  let st=await rpc('alumno_estado',{p_slug:slug});
  if(!st.registrado)return registro(slug);
  const qq=sessionStorage.getItem('ondia_q');
  if(qq){sessionStorage.removeItem('ondia_q');history.replaceState(null,'',BASE+'?g='+encodeURIComponent(slug));
    try{const r=await rpc('alumno_presente',{p_qr:qq});return resultado(r.ok,r.mensaje,slug)}
    catch(e){return resultado(false,errMsg(e),slug)}}
  const vig=st.vigente&&st.clases>0;
  app.innerHTML=head(GYM.nombre)+`<main>
   <div class="card"><h3>Hola, ${esc(st.nombre)}</h3>
   ${!st.confirmado?'<p><span class="tag wa">Pendiente</span> Recepción tiene que confirmar tu registro.</p>':''}
   <div class="big" style="color:${vig?'var(--g)':'var(--r)'}">${st.clases}</div>
   <div class="muted">clases disponibles · vence ${fecha(st.vence)}</div></div>
   <div class="card"><h3>¿Cómo doy el presente?</h3><p class="muted">En la tablet de la entrada elegí tu clase y escaneá el QR con la cámara del celu.</p></div>
   ${modOk('historial')?'':aviso('historial')}
   <button class="btn sec full" id="out">Cerrar sesión</button></main>`;
  document.getElementById('out').onclick=salir;
}
function resultado(ok,msg,slug){
  app.innerHTML=head(GYM.nombre)+`<main class="center"><div class="light" style="background:${ok?'var(--g)':'var(--r)'}">${ok?'✓':'✕'}</div><h2 style="font-weight:600">${ok?'¡Listo!':'No se pudo'}</h2><p style="font-size:17px">${esc(msg)}</p><button class="btn sec" id="vol">Ver mis clases</button></main>`;
  document.getElementById('vol').onclick=()=>alumno(slug);
}
function registro(slug){
  if(!modOk('registro')){app.innerHTML=head(GYM.nombre)+'<main>'+aviso('registro')+'</main>';return}
  const d={dni:'',nombre:'',apellido:'',nac:'',wsp:''};let paso=1;
  const pasos={
    1:()=>`<h3>¡Bienvenido!</h3><p class="muted">Empecemos por tu DNI.</p><label for="f1">DNI</label><input id="f1" inputmode="numeric" placeholder="12345678" value="${esc(d.dni)}" aria-describedby="rerr">`,
    2:()=>`<h3>¿Cómo te llamás?</h3><label for="f1">Nombre</label><input id="f1" value="${esc(d.nombre)}" aria-describedby="rerr"><label for="f2">Apellido</label><input id="f2" value="${esc(d.apellido)}" aria-describedby="rerr">`,
    3:()=>`<h3>Fecha de nacimiento</h3><label for="f1">Nacimiento</label><input id="f1" type="date" value="${esc(d.nac)}" aria-describedby="rerr">`,
    4:()=>`<h3>WhatsApp (opcional)</h3><p class="muted">Para avisarte vencimientos.</p><label for="f1">Número</label><input id="f1" inputmode="tel" placeholder="261 555 1234" value="${esc(d.wsp)}" aria-describedby="rerr">`};
  const dib=()=>{app.innerHTML=head(GYM.nombre)+`<main><div class="card"><div class="step">Paso ${paso} de 4</div><div class="bar"><i style="width:${paso*25}%"></i></div>${pasos[paso]()}<div class="err" id="rerr" aria-live="polite"></div><div style="display:flex;gap:8px;margin-top:12px">${paso>1?'<button class="btn sec" id="atr">Atrás</button>':''}<button class="btn grow" id="sig">${paso<4?'Continuar':'Terminar registro'}</button></div></div></main>`;
    const f1=document.getElementById('f1');f1&&f1.focus();
    app.querySelectorAll('input').forEach(i=>i.oninput=()=>document.getElementById('rerr').textContent='');
    const at=document.getElementById('atr');if(at)at.onclick=()=>{paso--;dib()};
    document.getElementById('sig').onclick=sig};
  const err=m=>document.getElementById('rerr').textContent=m;
  async function sig(){
    const v=id=>(document.getElementById(id)||{}).value||'';
    if(paso===1){d.dni=v('f1').replace(/\D/g,'');if(!/^\d{7,8}$/.test(d.dni))return err('Escribí tu DNI sin puntos (7 u 8 números).')}
    if(paso===2){d.nombre=v('f1').trim();d.apellido=v('f2').trim();if(!d.nombre||!d.apellido)return err('Completá nombre y apellido.')}
    if(paso===3){d.nac=v('f1');if(!d.nac)return err('Elegí tu fecha de nacimiento.')}
    if(paso===4){d.wsp=v('f1').trim();const b=document.getElementById('sig');b.disabled=true;
      try{await rpc('alumno_registrar',{p_slug:slug,p_dni:d.dni,p_nombre:d.nombre,p_apellido:d.apellido,p_nacimiento:d.nac||null,p_whatsapp:d.wsp||null});return alumno(slug)}
      catch(e){b.disabled=false;return err(errMsg(e))}}
    paso++;dib()}
  dib();
}

/* ---------- Tablet ---------- */
let RELOJ=null,TAB_T=null;
const ahoraAR=()=>new Date(new Date().toLocaleString('en-US',{timeZone:'America/Argentina/Buenos_Aires'}));
function hhmm(){const d=ahoraAR();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
function saludo(){const h=ahoraAR().getHours();return h<12?'Buenos días.':h<20?'Buenas tardes.':'Buenas noches.'}
function tabHead(){return `<header>${GYM.logo?`<img class="logo" src="${esc(GYM.logo)}" alt="${esc(GYM.nombre)}">`:`<div class="nom">${esc(GYM.nombre)}</div>`}<div id="hora">${hhmm()}</div></header>`}
function limpiarTab(){if(TAB_T){clearInterval(TAB_T);TAB_T=null}const r=document.getElementById('res');if(r)r.remove()}
async function tablet(tok){
  limpiarTab();document.body.className='tablet';
  if(!RELOJ)RELOJ=setInterval(()=>{const e=document.getElementById('hora');if(e)e.textContent=hhmm()},5000);
  let ini;
  try{ini=await rpc('tablet_inicio',{p_token:tok})}catch(e){app.innerHTML=`<div class="tb"><main><h1>Tablet no autorizada</h1><p>${esc(errMsg(e))}</p></main></div>`;setTimeout(()=>tablet(tok),60000);return}
  GYM=ini.gimnasio;brand(GYM);
  if(ini.qr_estado!=='activa'){app.innerHTML=`<div class="tb">${tabHead()}<main><h1>${ini.qr_estado==='mantenimiento'?'En mantenimiento':'En construcción'}</h1><p>El presente con QR vuelve pronto.</p></main></div>`;setTimeout(()=>tablet(tok),60000);return}
  app.innerHTML=`<div class="tb">${tabHead()}<main>
    <h1>${saludo()}<br><em>¿Qué entrenás hoy?</em></h1>
    <div class="lista">${ini.clases.map((c,i)=>`<button class="tbtn" style="--i:${i}" data-id="${esc(c.id)}"><span>${esc(c.nombre)}</span></button>`).join('')||'<p>No hay clases cargadas.</p>'}</div>
    <div class="pie"><p>¿Primera vez?</p><button class="tsec" id="regb">Registrarse</button></div></main></div>`;
  app.querySelectorAll('.tbtn').forEach(b=>b.onclick=()=>tabletQR(tok,b.dataset.id,b.textContent));
  document.getElementById('regb').onclick=()=>tabletRegistro(tok);
}
function pantallaQR(titulo,url,seg){
  app.innerHTML=`<div class="tb">${tabHead()}<main><div class="escanear"><div><h1>${esc(titulo)}</h1><p>Escaneá con la cámara de tu celular</p><div class="cuenta" id="s">${seg}</div><button class="tsec" id="can">Cancelar</button></div><div class="qrbox"><div id="qr"></div></div></div></main></div>`;
  new QRCode(document.getElementById('qr'),{text:url,width:512,height:512,correctLevel:QRCode.CorrectLevel.M});
}
function tabletRegistro(tok){
  limpiarTab();let seg=60;
  pantallaQR('Registrate',BASE+'?g='+encodeURIComponent(GYM.slug),seg);
  document.getElementById('can').onclick=()=>tablet(tok);
  TAB_T=setInterval(()=>{seg--;const s=document.getElementById('s');if(s)s.textContent=seg;if(seg<=0)tablet(tok)},1000);
}
async function tabletQR(tok,tipo,nombre){
  limpiarTab();
  let r;try{r=await rpc('tablet_qr',{p_token:tok,p_tipo:tipo})}catch(e){alertaTab(false,'No se pudo',errMsg(e),tok);return}
  let seg=30,fin=false,cont=0;
  pantallaQR(nombre,BASE+'?g='+encodeURIComponent(GYM.slug)+'&q='+r.qr,seg);
  document.getElementById('can').onclick=()=>{fin=true;tablet(tok)};
  TAB_T=setInterval(async()=>{
    cont++;seg=Math.max(0,30-Math.floor(cont/2));const s=document.getElementById('s');if(s)s.textContent=seg;
    if(cont%2)return;
    try{const x=await rpc('tablet_resultado',{p_token:tok,p_qr:r.qr});
      if(fin)return;
      if(x.estado==='ok'||x.estado==='rechazado'){fin=true;alertaTab(x.estado==='ok',x.nombre||'',x.mensaje,tok)}
      else if(x.estado==='vencido'||seg<=0){fin=true;tablet(tok)}}catch(e){}
  },500);
}
function alertaTab(ok,titulo,msg,tok){
  limpiarTab();
  const d=document.createElement('div');d.id='res';if(!ok)d.className='rojo';d.setAttribute('role','alert');
  d.innerHTML=`<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${ok?'M22 52 L42 72 L78 32':'M28 28 L72 72 M72 28 L28 72'}"/></svg><h1>${esc(titulo||(ok?'¡Listo!':'No se pudo'))}</h1><p>${esc(msg)}</p>`;
  document.body.appendChild(d);
  setTimeout(()=>tablet(tok),5000);
}

/* ---------- Panel (recepción, dueño, súper admin) ---------- */
async function panel(slug){
  await cargarGym(slug);
  const u=await usuario();
  if(!u)return pantallaLogin('Panel de '+GYM.nombre,'Entrá con tu cuenta de Google.',()=>panel(slug));
  const [mi,su]=await Promise.all([sb.from('miembros').select('rol').eq('gimnasio_id',GYM.id).eq('user_id',u.id).eq('activo',true),rpc('es_super')]);
  const roles=(mi.data||[]).map(x=>x.rol);
  const duenio=su||roles.includes('duenio'), staff=duenio||roles.includes('recepcion');
  if(!staff){app.innerHTML=head(GYM.nombre)+`<main><div class="card center"><h3>Sin acceso</h3><p class="muted">${esc(u.email)} no tiene permiso para el panel de ${esc(GYM.nombre)}.</p><button class="btn sec" id="out">Cerrar sesión</button></div></main>`;document.getElementById('out').onclick=salir;return}
  app.innerHTML=head(GYM.nombre)+`<main><p class="muted">${esc(u.email)} · ${su?'Súper admin':duenio?'Dueño':'Recepción'} · <a href="#" id="out">Salir</a></p>
   <div id="pend"></div><div id="cob"></div><div id="alu"></div><div id="ing"></div>${duenio?'<div id="due"></div>':''}${su?'<div id="sup"></div>':''}</main>`;
  document.getElementById('out').onclick=e=>{e.preventDefault();salir()};
  const ctx={slug,duenio,su};
  await Promise.all([secPend(ctx),secCobro(ctx),secAlumnos(),secIngresos(),duenio&&secDuenio(ctx),su&&secSuper(ctx)]);
}
async function secPend(ctx){
  const el=document.getElementById('pend');
  if(!modOk('confirmar')){el.innerHTML=aviso('confirmar');return}
  const {data}=await sb.from('alumnos').select('id,dni,nombre,apellido,email,creado').eq('gimnasio_id',GYM.id).eq('confirmado',false).order('creado');
  el.innerHTML=`<div class="card"><h3>Pendientes de confirmar</h3>${(data||[]).map(a=>`<div class="row"><div class="grow">${esc(a.nombre)} ${esc(a.apellido)}<div class="muted">DNI ${esc(a.dni)} · ${esc(a.email)}</div></div><button class="btn" data-ok="${esc(a.id)}">Aprobar</button><button class="btn sec" data-no="${esc(a.id)}" aria-label="Rechazar">✕</button></div>`).join('')||'<p class="muted">No hay alumnos pendientes.</p>'}<div class="err" id="perr" aria-live="polite"></div></div>`;
  el.querySelectorAll('[data-ok],[data-no]').forEach(b=>b.onclick=async()=>{b.disabled=true;
    try{await rpc('staff_confirmar',{p_alumno:b.dataset.ok||b.dataset.no,p_ok:!!b.dataset.ok});panel(ctx.slug)}catch(e){b.disabled=false;document.getElementById('perr').textContent=errMsg(e)}});
}
async function secCobro(ctx){
  const el=document.getElementById('cob');
  if(!modOk('cobro')){el.innerHTML=aviso('cobro');return}
  const [al,pl]=await Promise.all([sb.from('alumnos').select('id,nombre,apellido,dni').eq('gimnasio_id',GYM.id).eq('confirmado',true).order('apellido'),sb.from('planes').select('id,nombre,clases,dias,precio_centavos').eq('gimnasio_id',GYM.id).order('precio_centavos')]);
  el.innerHTML=`<div class="card"><h3>Cobrar</h3><label for="ca">Alumno</label><select id="ca"><option value="">Elegí…</option>${(al.data||[]).map(a=>`<option value="${esc(a.id)}">${esc(a.apellido)}, ${esc(a.nombre)} · ${esc(a.dni)}</option>`).join('')}</select>
   <label for="cp">Plan</label><select id="cp"><option value="">Elegí…</option>${(pl.data||[]).map(p=>`<option value="${esc(p.id)}">${esc(p.nombre)} · ${p.clases} clases · ${p.dias} días · ${pesos(p.precio_centavos)}</option>`).join('')}</select>
   <label for="cm">Medio</label><select id="cm"><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option></select>
   <button class="btn full" style="margin-top:12px" id="cbtn">Cobrar y acreditar</button><div class="err" id="cerr" aria-live="polite"></div></div>`;
  document.getElementById('cbtn').onclick=()=>{
    const a=document.getElementById('ca'),p=document.getElementById('cp'),m=document.getElementById('cm').value,er=document.getElementById('cerr');
    if(!a.value||!p.value){er.textContent='Elegí alumno y plan.';return}er.textContent='';
    const ref=crypto.randomUUID();
    const d=modal(`<h3>Confirmar cobro</h3><p>${esc(a.selectedOptions[0].text)}</p><p><b>${esc(p.selectedOptions[0].text)}</b><br>Medio: ${esc(m)}</p><div style="display:flex;gap:8px"><button class="btn sec grow" id="mno">Cancelar</button><button class="btn grow" id="msi">Confirmar</button></div><div class="err" id="merr" aria-live="polite"></div>`);
    d.querySelector('#mno').onclick=()=>d.remove();
    d.querySelector('#msi').onclick=async e=>{e.target.disabled=true;
      try{const r=await rpc('staff_cobrar',{p_alumno:a.value,p_plan:p.value,p_medio:m,p_ref:ref});d.remove();panel(ctx.slug);
        setTimeout(()=>modal(`<h3>Cobro registrado</h3><p>${r.repetido?'Ese cobro ya estaba registrado (no se duplicó).':'Ahora tiene '+r.clases+' clases, vence '+fecha(r.vence)+'.'}</p><button class="btn full" onclick="this.closest('.modal').remove()">OK</button>`),300)}
      catch(x){e.target.disabled=false;d.querySelector('#merr').textContent=errMsg(x)}};
  };
}
async function secAlumnos(){
  const el=document.getElementById('alu');
  const {data}=await sb.from('alumnos').select('nombre,apellido,dni,clases,vence,confirmado').eq('gimnasio_id',GYM.id).eq('confirmado',true).order('apellido');
  const hoy=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Argentina/Buenos_Aires'});
  const lista=f=>(data||[]).filter(a=>!f||(a.nombre+' '+a.apellido+' '+a.dni).toLowerCase().includes(f)).map(a=>{const ok=a.clases>0&&a.vence&&a.vence>=hoy;return `<div class="row"><div class="grow">${esc(a.apellido)}, ${esc(a.nombre)}<div class="muted">DNI ${esc(a.dni)} · vence ${fecha(a.vence)}</div></div><span class="tag ${ok?'ok':'no'}">${a.clases} clases</span></div>`}).join('')||'<p class="muted">Sin alumnos.</p>';
  el.innerHTML=`<div class="card"><h3>Alumnos (${(data||[]).length})</h3><label for="bus">Buscar</label><input id="bus" placeholder="Nombre o DNI"><div id="lal">${lista('')}</div></div>`;
  document.getElementById('bus').oninput=e=>document.getElementById('lal').innerHTML=lista(e.target.value.toLowerCase().trim());
}
async function secIngresos(){
  const el=document.getElementById('ing');
  const desde=new Date();desde.setHours(0,0,0,0);
  const {data}=await sb.from('ingresos').select('creado,alumnos(nombre,apellido),tipos_clase(nombre)').eq('gimnasio_id',GYM.id).gte('creado',desde.toISOString()).order('creado',{ascending:false}).limit(50);
  el.innerHTML=`<div class="card"><h3>Presentes de hoy (${(data||[]).length})</h3>${(data||[]).map(i=>`<div class="row"><div class="grow">${esc(i.alumnos&&i.alumnos.nombre)} ${esc(i.alumnos&&i.alumnos.apellido)}<div class="muted">${esc(i.tipos_clase&&i.tipos_clase.nombre)}</div></div><span class="muted">${hora(i.creado)}</span></div>`).join('')||'<p class="muted">Todavía nadie dio el presente hoy.</p>'}</div>`;
}
async function secDuenio(ctx){
  const el=document.getElementById('due');
  const {data}=await sb.from('config_gimnasio').select('clave,modo').eq('gimnasio_id',GYM.id);
  const M={};(data||[]).forEach(x=>M[x.clave]=x.modo);
  const L=[['confirmar','Confirmar alumnos nuevos']];
  el.innerHTML=`<div class="card"><h3>Automático o manual</h3>${L.map(([k,n])=>`<div class="row"><div class="grow">${n}</div><div class="seg">${['auto','manual'].map(v=>`<button class="${(M[k]||'manual')===v?'on':''}" data-k="${k}" data-v="${v}">${v==='auto'?'Automático':'Manual'}</button>`).join('')}</div></div>`).join('')}
   <p class="muted">Más llaves (cobros, facturación, WhatsApp) aparecen cuando se activen esos módulos.</p></div>
   <div class="card"><h3>Tablets</h3><p class="muted">Creá el link para la tablet de la entrada. Se muestra una sola vez: abrilo en la tablet.</p><button class="btn sec full" id="ntab">Crear link de tablet</button><div class="err" id="terr" aria-live="polite"></div></div>
   <div class="card"><h3>Cuadre de clases</h3><p class="muted">Verifica que el saldo de cada alumno coincida con sus movimientos.</p><button class="btn sec full" id="cua">Revisar cuadre</button><div id="cres" class="muted" style="margin-top:8px"></div></div>
   <div class="card"><h3>Links</h3><p class="muted">Registro / alumnos (para el QR de la pared):</p><code>${esc(BASE+'?g='+GYM.slug)}</code></div>`;
  el.querySelectorAll('[data-k]').forEach(b=>b.onclick=async()=>{try{await rpc('duenio_modo',{p_gym:GYM.id,p_clave:b.dataset.k,p_modo:b.dataset.v});secDuenio(ctx)}catch(e){alert(errMsg(e))}});
  document.getElementById('ntab').onclick=async e=>{e.target.disabled=true;
    try{const t=await rpc('duenio_alta_tablet',{p_gym:GYM.id,p_nombre:'Entrada'});const link=BASE+'?t='+t;
      modal(`<h3>Link de la tablet</h3><p class="muted">Abrilo en la tablet de la entrada. Guardalo bien: no se vuelve a mostrar.</p><code>${esc(link)}</code><div style="display:flex;gap:8px;margin-top:12px"><button class="btn sec grow" id="cp1">Copiar</button><button class="btn grow" onclick="this.closest('.modal').remove()">Listo</button></div>`).querySelector('#cp1').onclick=ev=>{navigator.clipboard.writeText(link).then(()=>ev.target.textContent='Copiado',()=>ev.target.textContent='Copialo a mano')}}
    catch(x){document.getElementById('terr').textContent=errMsg(x)}e.target.disabled=false};
  document.getElementById('cua').onclick=async()=>{const r=document.getElementById('cres');r.textContent='Revisando…';
    try{const x=await rpc('cuadre_clases',{p_gym:GYM.id});r.textContent=x.length?`Atención: ${x.length} alumno(s) no cuadran. Avisale al administrador.`:'Todo cuadra.'}catch(e){r.textContent=errMsg(e)}};
}
async function secSuper(ctx){
  const el=document.getElementById('sup');
  const {data}=await sb.from('modulos').select('modulo,nombre,estado').order('nombre');
  const N={activa:'Activa',construccion:'En obra',mantenimiento:'Pausa'};
  el.innerHTML=`<div class="card"><h3>Módulos (todos los gimnasios)</h3>${(data||[]).map(m=>`<div class="row"><div class="grow">${esc(m.nombre)}</div><div class="seg">${Object.keys(N).map(v=>`<button class="${m.estado===v?'on':''}" data-m="${esc(m.modulo)}" data-v="${v}">${N[v]}</button>`).join('')}</div></div>`).join('')}</div>`;
  el.querySelectorAll('[data-m]').forEach(b=>b.onclick=async()=>{try{await rpc('super_modulo',{p_mod:b.dataset.m,p_estado:b.dataset.v});MODS[b.dataset.m]=b.dataset.v;secSuper(ctx)}catch(e){alert(errMsg(e))}});
}

/* ---------- Inicio ---------- */
async function inicio(){
  try{
    let tok=P.get('t');
    if(tok){localStorage.setItem('ondia_tablet',tok);history.replaceState(null,'',BASE+'?tablet');}
    if(P.has('tablet')||tok){const t=localStorage.getItem('ondia_tablet');if(t)return tablet(t)}
    if(P.get('g'))return alumno(P.get('g'));
    if(P.get('p'))return panel(P.get('p'));
    app.innerHTML=`<main class="center" style="padding-top:60px"><img src="logo.svg" alt="OnDía" style="width:240px;max-width:80%"><p class="muted">Presente con QR y gestión para gimnasios.</p></main>`;
  }catch(e){app.innerHTML=`<main><div class="card center"><h3>No se pudo cargar</h3><p class="muted">${esc(errMsg(e))}</p><button class="btn" onclick="location.reload()">Reintentar</button></div></main>`}
}
inicio();
}
