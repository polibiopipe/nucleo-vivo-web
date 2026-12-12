import { randomBytes, createHash } from 'node:crypto';
const PATH='/api/psicometria';
const COOKIE='__Secure-nv_psy';
const BASE=process.env.NV_PSY_AUTH_URL;
const KEY=process.env.NV_PSY_AUTH_KEY;
const ALLOWED=new Set((process.env.NV_PSY_ALLOWED_IDS||'').split(',').filter(Boolean));
const EMAILS=new Set(['polibio.solis@nucleovivo.net','leyla.llanos@nucleovivo.net','daniel.toledo@nucleovivo.net']);
const safeUser=u=>Boolean(u && ALLOWED.has(u.id) && EMAILS.has(String(u.email||'').toLowerCase()) && u.email_confirmed_at && !u.is_anonymous);
const HOSTS=new Set(['nucleo-vivo-psicometria.vercel.app','psicometria.nucleovivo.net']);
const PKCE='__Secure-nv_psy_pkce';
const pkceCookie=(v='',age=0)=>PKCE+'='+v+'; Path='+PATH+'; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
const readCookie=(req,name)=>(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1);
const cookie=(token='',age=0)=>COOKIE+'='+token+'; Path='+PATH+'; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
const auth=async (path,options={})=>fetch(BASE+'/auth/v1/'+path,{...options,headers:{apikey:KEY,'Content-Type':'application/json',...(options.headers||{})},signal:AbortSignal.timeout(8000),redirect:'error'});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const css='*{box-sizing:border-box}body{margin:0;background:#f4f6f8;color:#152b33;font:16px system-ui,sans-serif}header{background:#103e46;color:white;padding:26px 6%;display:flex;align-items:center;justify-content:space-between;gap:12px}header small{display:block;color:#b4d9d7}main{max-width:1060px;margin:30px auto;padding:0 20px}section{background:white;border:1px solid #dce5e7;border-radius:15px;padding:24px;margin-bottom:18px;box-shadow:0 3px 14px #143a4210}h1,h2,p{margin-top:0}h2{font-size:20px}label{display:block;font-weight:600;margin:12px 0 6px}input,textarea,select{width:100%;font:inherit;border:1px solid #a8bcc1;border-radius:8px;padding:10px;background:white;color:#152b33}button{background:#116b68;color:white;border:0;padding:12px 19px;border-radius:9px;font:600 15px system-ui;cursor:pointer}button.secondary{background:#e6eff0;color:#17464d}button:disabled{opacity:.5;cursor:not-allowed}button:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid #e5a930;outline-offset:2px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:14px}.actions{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0}.google-link{display:block;width:100%;text-align:center;text-decoration:none;background:#e6eff0;color:#17464d;padding:14px;border-radius:9px;font-weight:600}.google-link:focus-visible{outline:3px solid #e5a930}.note{background:#fff5d8;border-left:4px solid #d0a13b;padding:14px;border-radius:7px}.muted{color:#526970;font-size:14px}.login{max-width:450px;margin:65px auto}.bar{height:15px;background:#e9efef;border-radius:10px;overflow:hidden}.bar div{height:100%;background:#187b79;border-radius:10px}.score{font-size:32px;font-weight:700}.report{white-space:pre-wrap;line-height:1.6}.domain{padding:12px;background:#f6f9f9;border-radius:10px}.error{color:#9b2020}.row{display:flex;gap:12px;align-items:center}.row>*{flex:1}footer{padding:20px;text-align:center;color:#526970;font-size:13px}@media print{header form,.no-print,footer{display:none!important}body{background:white}main{margin:0;padding:0}section{box-shadow:none;break-inside:avoid}.bar div{print-color-adjust:exact}}';
function shell(nonce,body,script=''){
return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Núcleo Vivo | Psicometría</title><style nonce="'+nonce+'">'+css+'</style></head><body>'+body+'<footer>Núcleo Vivo · Laboratorio académico privado · Versión 0.1</footer>'+(script?'<script nonce="'+nonce+'">'+script+'</script>':'')+'</body></html>';
}
const login=(nonce,msg='')=>shell(nonce,'<header><div><strong>NÚCLEO VIVO</strong><small>Psicometría / Laboratorio privado</small></div></header><main><section class="login"><h1>Acceso al equipo</h1><p class="muted">Uso exclusivo del equipo autorizado. Ingresa con tu cuenta de Núcleo Vivo.</p>'+(msg?'<p role="alert" class="error">'+esc(msg)+'</p>':'')+'<div class="actions"><a class="google-link" href="'+PATH+'?action=google">G &nbsp; Ingresar con Google</a></div><p class="muted">Selecciona exclusivamente tu cuenta @nucleovivo.net. También puedes ingresar con tu contraseña de Núcleo Vivo:</p><form method="POST" action="'+PATH+'"><input type="hidden" name="action" value="login"><label for="email">Correo de Núcleo Vivo</label><input id="email" name="email" type="email" required maxlength="254" autocomplete="username"><label for="password">Contraseña</label><input id="password" name="password" type="password" required maxlength="512" autocomplete="current-password"><div class="actions"><button>Ingresar</button></div></form><p class="muted">Sin registro público. Si no tienes tu contraseña, utiliza los canales de soporte de Núcleo Vivo.</p></section></main>');
const app=(nonce)=>shell(nonce,'<header><div><strong>NÚCLEO VIVO</strong><small>Laboratorio de psicometría</small></div><form method="POST" action="'+PATH+'"><input type="hidden" name="action" value="logout"><button class="secondary">Cerrar sesión</button></form></header><main><section><h1>Evaluación y corrección</h1><p>Espacio de entrenamiento para el equipo. Cálculo descriptivo, visualización y borradores de informes.</p><div class="note"><strong>Modo académico:</strong> usa exclusivamente casos ficticios. No es un instrumento validado ni proporciona diagnósticos, percentiles o baremos. No introduzcas datos reales ni identificables. Los datos de trabajo no se guardan en el servidor y se pierden al recargar.</div></section><section class="no-print"><h2>1. Identificación de la simulación</h2><div class="grid"><div><label for="code">Código ficticio</label><input id="code" pattern="SIM-[A-Za-z0-9-]{1,25}" maxlength="29" placeholder="SIM-001" value="SIM-001"></div><div><label for="birth">Fecha de nacimiento ficticia (opcional)</label><input type="date" id="birth"></div><div><label for="date">Fecha de evaluación</label><input type="date" id="date"></div></div><p id="age" class="muted">Edad: sin calcular</p></section><section class="no-print"><h2>2. Corrección descriptiva</h2><p class="muted">Plantilla de cuatro áreas ficticias con puntaje directo y máximo configurable. El porcentaje del máximo no es un percentil.</p><form id="scores"><div id="domains" class="grid"></div><div class="actions"><button type="submit">Calcular resultados</button><button type="button" id="example" class="secondary">Cargar ejemplo</button><button type="button" id="reset" class="secondary">Limpiar</button></div><p role="alert" id="err" class="error"></p></form></section><section id="results" hidden><h2>3. Perfil de resultados</h2><div class="grid"><div><p class="muted">Puntaje directo total</p><p id="total" class="score"></p></div><div><p class="muted">Porcentaje del máximo</p><p id="percent" class="score"></p></div></div><div id="bars"></div></section><section id="reportbox" hidden><h2>4. Borrador académico</h2><div id="report" class="report"></div><div class="actions no-print"><button id="print">Imprimir / Guardar PDF</button><button id="csv" class="secondary">Exportar CSV</button></div></section><section><h2>Biblioteca de instrumentos</h2><p>Actualmente disponible: plantilla genérica descriptiva y ejemplo ficticio. Las pruebas comerciales (WISC, WAIS, ADOS y otras) no están incorporadas; requieren autorización, baremos apropiados y verificación técnica antes de su uso.</p></section></main>',String.raw`
const $=id=>document.getElementById(id);
const areas=['Área A','Área B','Área C','Área D'];let snapshot=null;
$('date').value=new Date().toLocaleDateString('en-CA');
areas.forEach((name,i)=>{const d=document.createElement('div');d.className='domain';d.innerHTML='<strong>'+name+'</strong><label for="p'+i+'">Puntaje</label><input type="number" id="p'+i+'" min="0" max="100000" step="1" required><label for="m'+i+'">Máximo</label><input type="number" id="m'+i+'" min="1" max="100000" step="1" value="20" required>'; $('domains').append(d)});
function age(){let a=$('birth').value,b=$('date').value;if(!a)return 'No registrada';if(!b||a>b)return null;const [y,m,d]=a.split('-').map(Number),[Y,M,D]=b.split('-').map(Number);let months=(Y-y)*12+M-m;if(D<d)months--;return Math.floor(months/12)+' años, '+months%12+' meses';}
function invalidate(){snapshot=null;$('results').hidden=true;$('reportbox').hidden=true;$('err').textContent='';$('age').textContent='Edad: '+(age()||'fechas inválidas');}
['code','birth','date','domains'].forEach(id=>$(id).addEventListener('input',invalidate));
function calc(){invalidate();if(!$('code').checkValidity()||!/^SIM-[A-Za-z0-9-]{1,25}$/.test($('code').value)||!$('date').value||age()===null){$('err').textContent='Revisa código y fechas.';return;}let rows=areas.map((name,i)=>({name,p:$('p'+i).valueAsNumber,m:$('m'+i).valueAsNumber}));if(rows.some(r=>!Number.isInteger(r.p)||!Number.isInteger(r.m)||r.p<0||r.m<1||r.p>r.m||r.m>100000)){$('err').textContent='Ingresa puntajes enteros entre cero y el máximo de cada área.';return;}const p=rows.reduce((s,r)=>s+r.p,0),m=rows.reduce((s,r)=>s+r.m,0),pct=(100*p/m).toFixed(2);$('total').textContent=p+' / '+m;$('percent').textContent=pct+' %';$('bars').replaceChildren();rows.forEach(r=>{const div=document.createElement('div');const label=document.createElement('p');label.textContent=r.name+': '+r.p+' / '+r.m;const bar=document.createElement('div');bar.className='bar';const fill=document.createElement('div');fill.style.width=(r.p/r.m*100)+'%';bar.append(fill);div.append(label,bar);$('bars').append(div)});const report='REGISTRO ACADÉMICO – NO CLÍNICO\nCaso ficticio: '+$('code').value+'\nFecha: '+$('date').value+'\nEdad: '+age()+'\n\nPlantilla descriptiva genérica, no validada\n'+rows.map(r=>r.name+': '+r.p+' / '+r.m).join('\n')+'\nTotal: '+p+' / '+m+' ('+pct+' % del máximo)\n\nInterpretación: estos resultados son aritméticos y no tienen significado diagnóstico ni normativo. La plantilla no sustituye una prueba estandarizada ni el juicio profesional.';$('report').textContent=report;snapshot={code:$('code').value,date:$('date').value,rows,p,m,pct};$('results').hidden=false;$('reportbox').hidden=false;}
$('scores').addEventListener('submit',e=>{e.preventDefault();calc()});
$('example').onclick=()=>{areas.forEach((_,i)=>{$('p'+i).value=[14,17,10,12][i];$('m'+i).value=20});$('code').value='SIM-001';$('birth').value='';$('date').value=new Date().toLocaleDateString('en-CA');calc()};
$('reset').onclick=()=>{ $('scores').reset();$('code').value='SIM-001';$('birth').value='';invalidate()};
$('print').onclick=()=>{if(snapshot)window.print()};
$('csv').onclick=()=>{if(!snapshot)return;const s=snapshot;const csv=['codigo,fecha,area,puntaje,maximo',...s.rows.map(r=>[s.code,s.date,r.name,r.p,r.m].join(',')),[s.code,s.date,'TOTAL',s.p,s.m].join(',')].join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=s.code+'-psicometria.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
`);
export default async function handler(req,res){
 const nonce=randomBytes(18).toString('base64');
 res.setHeader('Cache-Control','no-store, private, max-age=0');
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','same-origin');
 res.setHeader('X-Frame-Options','DENY');
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; style-src-attr 'unsafe-inline'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 const out=(status,body)=>res.status(status).send(body);
 if(!BASE||!KEY||ALLOWED.size!==3)return out(503,login(nonce,'Servicio temporalmente no disponible.'));
 const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
 try{
  const forwarded=String(req.headers['x-forwarded-host']||'').toLowerCase();
  const host=HOSTS.has(forwarded)?forwarded:String(req.headers.host||'').toLowerCase();
  const canonical='https://nucleo-vivo-psicometria.vercel.app';
  const origin=HOSTS.has(host)?'https://'+host:null;
  const query=new URL(req.url,canonical).searchParams;
   if(req.method==='GET'&&query.get('action')==='google'){
    if(!origin)return out(400,login(nonce,'Para ingresar con Google utiliza la dirección oficial de Psicometría.'));
    const verifier=randomBytes(32).toString('base64url');
    const challenge=createHash('sha256').update(verifier).digest('base64url');
    const url=new URL(BASE+'/auth/v1/authorize');
    url.search=new URLSearchParams({provider:'google',redirect_to:origin+PATH,code_challenge:challenge,code_challenge_method:'s256',hd:'nucleovivo.net',prompt:'select_account'}).toString();
    res.setHeader('Set-Cookie',pkceCookie(verifier,600));
    return res.redirect(303,url.toString());
   }
  if(req.method==='GET'&&(query.has('code')||query.has('error'))){
   const verifier=readCookie(req,PKCE);
   res.setHeader('Set-Cookie',pkceCookie());
   if(!origin||!verifier||!/^[A-Za-z0-9_-]{43}$/.test(verifier)||!query.get('code')||query.has('error'))return out(401,login(nonce,'No se completó el acceso con Google. Intenta nuevamente o utiliza tu contraseña.'));
   const r=await auth('token?grant_type=pkce',{method:'POST',body:JSON.stringify({auth_code:query.get('code'),code_verifier:verifier})});
   if(!r.ok)return out(401,login(nonce,'No se pudo verificar la sesión de Google. Intenta nuevamente.'));
   const data=await r.json();
   if(!safeUser(data.user)||typeof data.access_token!=='string')return out(403,login(nonce,'Cuenta no autorizada. Utiliza tu correo de Núcleo Vivo.'));
   res.setHeader('Set-Cookie',[pkceCookie(),cookie(data.access_token,Math.min(1800,Number(data.expires_in)||1800))]);
   return res.redirect(303,PATH);
  }
  if(req.method==='POST'){
   const requestOrigin=req.headers.origin;
   const site=req.headers['sec-fetch-site'];
   if(!origin || (requestOrigin!==origin && !((!requestOrigin||requestOrigin==='null')&&site==='same-origin')) || (site && site!=='same-origin'))return out(403,login(nonce,'Solicitud no autorizada. Abre la dirección oficial y vuelve a intentar.'));
   let b=req.body;if(typeof b==='string'||Buffer.isBuffer(b))b=Object.fromEntries(new URLSearchParams(b.toString()));
   if(!b||typeof b!=='object')return out(400,login(nonce,'Solicitud inválida.'));
   if(b.action==='logout'){res.setHeader('Set-Cookie',cookie());return res.redirect(303,PATH);}
   if(b.action!=='login'||typeof b.email!=='string'||typeof b.password!=='string'||b.email.length>254||b.password.length>512)return out(400,login(nonce,'Solicitud inválida.'));
   const r=await auth('token?grant_type=password',{method:'POST',body:JSON.stringify({email:b.email.trim().toLowerCase(),password:b.password})});
   if(!r.ok)return out(401,login(nonce,'No fue posible iniciar sesión.'));
   const data=await r.json();
   if(!safeUser(data.user)||typeof data.access_token!=='string')return out(403,login(nonce,'No fue posible iniciar sesión.'));
   res.setHeader('Set-Cookie',cookie(data.access_token,Math.min(1800,Number(data.expires_in)||1800)));
   return res.redirect(303,PATH);
  }
  if(req.method!=='GET'&&req.method!=='HEAD'){res.setHeader('Allow','GET, HEAD, POST');return out(405,'Método no permitido');}
  if(token){const r=await auth('user',{headers:{Authorization:'Bearer '+token}});if(r.ok&&safeUser(await r.json()))return out(200,app(nonce));res.setHeader('Set-Cookie',cookie());}
  return out(200,login(nonce));
 }catch{return out(503,login(nonce,'Servicio temporalmente no disponible. Intenta nuevamente.'));}
}
