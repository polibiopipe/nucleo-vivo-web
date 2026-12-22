(() => {
'use strict';
const $=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(n);
const catalog=window.MSC_CATALOG||[], byId=new Map();
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
for(const p of catalog)for(const v of p[4])byId.set(v[0],{p,v});
const key='msc-xmas26-cart-v1';let cart={};try{const raw=JSON.parse(localStorage.getItem(key)||'{}');if(raw&&typeof raw==='object')for(const [id,n] of Object.entries(raw)){const x=byId.get(Number(id));if(x&&Number.isInteger(n)&&n>0)cart[id]=Math.min(n,x.v[2]);}}catch{}
let category='Todos',limit=24,note='',toastTimer,submitting=false,pendingRequest=null;
const categories=['Todos','Calzado','Vestuario','Manos','Respiratoria','Visual','Cabeza y oído','Altura','Otros'];
const totalStock=p=>p[4].reduce((a,v)=>a+v[2],0), minPrice=p=>Math.min(...p[4].map(v=>v[3]));
const noPhoto='<div class="noimage"><span aria-hidden="true">✧</span><small>Foto no disponible</small></div>';
const dialog=$('cartDialog'),form=$('orderForm');
function persist(){try{localStorage.setItem(key,JSON.stringify(cart));}catch{}$('cartCount').textContent=Object.values(cart).reduce((a,b)=>a+b,0);}
function toast(str){$('toast').textContent=str;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2600);}
function filters(){ $('filters').innerHTML=categories.map(c=>'<button type="button" class="filter '+(c===category?'active':'')+'" aria-pressed="'+(c===category)+'" data-cat="'+esc(c)+'">'+esc(c)+'</button>').join('');}
function render(){const query=norm($('search').value.trim());let items=catalog.filter(p=>(category==='Todos'||p[1]===category)&&(!query||norm(p[0]+' '+p[1]+' '+p[2]+' '+p[4].map(v=>v[1]).join(' ')).includes(query)));const s=$('sort').value;if(s==='photos')items=items.filter(p=>Boolean(p[3]));if(s==='price')items.sort((a,b)=>minPrice(a)-minPrice(b));else if(s==='high')items.sort((a,b)=>minPrice(b)-minPrice(a));else if(s==='stock')items.sort((a,b)=>totalStock(b)-totalStock(a));$('results').textContent=items.length+' productos encontrados';$('products').innerHTML=items.slice(0,limit).map((p,i)=>{
const [name,cat,brand,img,variants]=p,v=variants[0],stock=totalStock(p), options=variants.map(v=>'<option value="'+v[0]+'">'+esc(v[1]?(cat==='Calzado'?'N° ':'Talla ')+v[1]:'Única')+' · '+v[2]+' disp.'+(v[3]!==variants[0][3]?' · '+money(v[3]):'')+'</option>').join('');
return '<article class="product" data-product="'+v[0]+'"><div class="visual">'+(img?'<img loading="lazy" decoding="async" src="'+esc(img)+'" alt="'+esc(name)+'">':noPhoto)+(stock<=5?'<span class="badge">ÚLTIMAS '+stock+'</span>':(i<4&&category==='Todos'&&!query&&s==='featured'?'<span class="badge">LIQUIDACIÓN</span>':''))+'</div><div class="product-body"><div class="category">'+esc(brand||cat)+'</div><h3>'+esc(name)+'</h3><div class="price"><span class="amount">'+money(v[3])+'</span> <small>IVA incluido</small></div>'+(variants.length>1||v[1]?'<select class="variant" aria-label="Elegir talla de '+esc(name)+'">'+options+'</select>':'')+'<div class="stock '+(v[2]<=5?'low':'')+'">'+v[2]+' unidades disponibles'+(variants.length>1?' en esta talla':'')+'</div><button type="button" class="btn add" data-id="'+v[0]+'">Añadir al carrito</button></div></article>';
}).join('')||'<p>No encontramos productos. Prueba con otra búsqueda.</p>';
$('more').hidden=items.length<=limit;
$('products').querySelectorAll('img').forEach(img=>{img.addEventListener('error',()=>{const visual=img.parentElement;img.remove();if(visual)visual.insertAdjacentHTML('afterbegin',noPhoto);},{once:true});if(img.complete&&!img.naturalWidth){const visual=img.parentElement;img.remove();if(visual)visual.insertAdjacentHTML('afterbegin',noPhoto);}});
}
function updateCard(sel){const x=byId.get(Number(sel.value)), card=sel.closest('.product');if(!x||!card)return;const v=x.v;card.querySelector('.amount').textContent=money(v[3]);const st=card.querySelector('.stock');st.textContent=v[2]+' unidades disponibles'+(x.p[4].length>1?' en esta talla':'');st.classList.toggle('low',v[2]<=5);card.querySelector('.add').dataset.id=v[0];}
function add(id,delta){if(submitting){toast("Estamos registrando tu pedido. Un momento.");return;}const x=byId.get(Number(id));if(!x)return;const count=(cart[id]||0)+delta;if(count>x.v[2]){toast('Stock máximo disponible: '+x.v[2]+' unidades.');return;}if(count<=0)delete cart[id];else cart[id]=count;persist();invalidateNote();if(dialog.open)renderCart();else toast('Producto añadido al carrito.');}
function invalidateNote(){note='';pendingRequest=null;$('noteSection').hidden=true;form.hidden=false;$('orderFeedback').hidden=true;}
function lines(){return Object.entries(cart).map(([id,q])=>({...byId.get(Number(id)),id,q})).filter(x=>x.v);}
function subtotal(){return lines().reduce((a,x)=>a+x.v[3]*x.q,0);}
function delivery(){return form.elements.delivery.value==='dispatch'?'dispatch':'pickup';}
function renderTotals(){const sub=subtotal(),fee=delivery()==='dispatch'?2000:0;$('totals').innerHTML='<div><span>Productos (IVA incluido)</span><strong>'+money(sub)+'</strong></div><div><span>Despacho</span><strong>'+money(fee)+'</strong></div><div class="total"><span>Total pedido</span><span>'+money(sub+fee)+'</span></div>';const isDispatch=delivery()==='dispatch';$('addressField').hidden=!isDispatch;form.elements.address.required=isDispatch;$('deliveryHint').textContent=isDispatch?'Copiapó urbano · $2.000. Entrega hasta el 24 antes de las 18:00; desde el 28 al 31, 09:00 a 13:30. Sujeta a coordinación.':'Mozart 529, Copiapó · 15:00 a 18:30, previa coordinación.';}
function renderCart(){const items=lines();$('checkout').hidden=!items.length;$('cartItems').innerHTML=items.length?items.map(({p,v,id,q})=>'<div class="lineitem"><div><strong>'+esc(p[0])+(v[1]?' · '+esc(v[1]):'')+'</strong><small>'+money(v[3])+' c/u · Stock: '+v[2]+'</small><button class="remove" data-remove="'+id+'" type="button">Quitar</button></div><div style="text-align:right"><strong>'+money(q*v[3])+'</strong><div class="qty"><button type="button" data-adjust="'+id+'" data-delta="-1" aria-label="Reducir cantidad">−</button><span>'+q+'</span><button type="button" data-adjust="'+id+'" data-delta="1" aria-label="Aumentar cantidad" '+(q>=v[2]?'disabled':'')+'>+</button></div></div></div>').join(''):'<div class="panel">Tu carrito está vacío. Agrega productos del catálogo para comenzar.</div>';renderTotals();}
function openCart(){if(!note&&!submitting)renderCart();if(!dialog.open)dialog.showModal();}
function closeCart(){dialog.close();}
$('filters').addEventListener('click',e=>{const btn=e.target.closest('[data-cat]');if(!btn)return;category=btn.dataset.cat;limit=24;filters();render();});
document.querySelectorAll('[data-shop-category]').forEach(a=>a.addEventListener('click',()=>{category=a.dataset.shopCategory;$('search').value='';$('sort').value='featured';limit=24;filters();render();}));
document.querySelectorAll('[data-shop-product]').forEach(a=>a.addEventListener('click',()=>{category='Todos';$('search').value=a.dataset.shopProduct;$('sort').value='featured';limit=24;filters();render();}));
$('search').addEventListener('input',()=>{limit=24;render();});$('sort').addEventListener('change',()=>{limit=24;render();});$('more').addEventListener('click',()=>{limit+=24;render();});
$('products').addEventListener('change',e=>{if(e.target.matches('.variant'))updateCard(e.target);});
$('products').addEventListener('click',e=>{const btn=e.target.closest('.add');if(btn)add(btn.dataset.id,1);});
$('cartOpen').addEventListener('click',openCart);$('cartClose').addEventListener('click',closeCart);$('continueShopping').addEventListener('click',closeCart);
$('cartItems').addEventListener('click',e=>{const btn=e.target.closest('button');if(!btn||submitting)return;if(btn.dataset.remove){delete cart[btn.dataset.remove];persist();invalidateNote();renderCart();}else if(btn.dataset.adjust)add(btn.dataset.adjust,Number(btn.dataset.delta));});
form.addEventListener('change',e=>{if(e.target.name==='delivery')renderTotals();});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(submitting||!lines().length||!form.reportValidity())return;
 const cfg=window.MSC_CLEARANCE_CONFIG, f=new FormData(form), clean=k=>String(f.get(k)||'').trim();
 const payload={customer:clean('customer'),phone:clean('phone'),email:clean('email'),delivery:delivery(),address:delivery()==='dispatch'?clean('address'):'',comment:clean('comment'),consent:f.has('consent'),items:lines().map(({v,q})=>({ref:v[0],qty:q}))};
 const signature=JSON.stringify(payload);
 if(!pendingRequest||pendingRequest.signature!==signature)pendingRequest={signature,id:crypto.randomUUID()};
 payload.request_id=pendingRequest.id;
 const feedback=$('orderFeedback'),btn=form.querySelector('button[type=submit]');
 feedback.hidden=false;feedback.textContent='Registrando tu pedido…';feedback.classList.remove('error');
 submitting=true;btn.disabled=true;btn.textContent='Registrando…';
 try{
  if(!cfg)throw new Error('Servicio temporalmente no disponible. Intenta nuevamente.');
  const response=await fetch(cfg.endpoint,{method:'POST',headers:{apikey:cfg.anon,Authorization:'Bearer '+cfg.anon,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
  const data=await response.json();
  if(!response.ok||!data.order_number)throw new Error(data.error||'No pudimos confirmar el pedido. Intenta nuevamente.');
  const id=data.order_number;
  note=['MSC SAFETY SpA · NOTA DE PEDIDO','Liquidación Navidad 2026','N° '+id,'Fecha: '+new Date(data.created_at).toLocaleString('es-CL',{timeZone:'America/Santiago'}),'','CLIENTE','Nombre: '+payload.customer,'Teléfono: '+payload.phone,...(payload.email?['Correo: '+payload.email]:[]),'','PRODUCTOS',...data.items.map(i=>i.qty+' x '+i.name+(i.variant?' · '+i.variant:'')+' [LQ-'+i.ref+'] · '+money(i.price)+' c/u = '+money(i.line_total)),'','Productos (IVA incluido): '+money(data.subtotal),'Despacho: '+money(data.delivery_fee),'TOTAL: '+money(data.total),'','Entrega: '+(payload.delivery==='dispatch'?'Despacho Copiapó urbano · '+payload.address:'Retiro Mozart 529, Copiapó'),...(payload.comment?['Comentario: '+payload.comment]:[]),'','PAGO: SOLO TRANSFERENCIA, PREVIA CONFIRMACIÓN','MSC Safety SpA · RUT 77.196.396-K','Banco Santander · Cuenta corriente N° 77496173','Referencia: '+id,'','Sujeto a confirmación de stock, pago y entrega por MSC Safety. Nota de pedido, no documento tributario.'].join('\n');
  $('noteText').textContent=note;
  $('sendWA').href='https://wa.me/56988290418?text='+encodeURIComponent(note);
  $('sendEmail').href='mailto:marsella.solis@mscsafety.net?subject='+encodeURIComponent('Pedido Navidad MSC Safety · '+id)+'&body='+encodeURIComponent(note);
  $('noteSection').hidden=false;form.hidden=true;feedback.hidden=true;
  $('cartItems').innerHTML='<div class="panel">Pedido registrado · <strong>'+esc(id)+'</strong></div>';
  cart={};persist();pendingRequest=null;form.reset();$('noteSection').scrollIntoView({behavior:'smooth',block:'start'});
 }catch(err){
  feedback.textContent=(err.name==='TimeoutError'||err instanceof TypeError)?'No se pudo confirmar el registro. Revisa tu conexión y vuelve a intentar. Tu carrito se conserva.':err.message;
  feedback.classList.add('error');
 }finally{submitting=false;btn.disabled=false;btn.textContent='Registrar pedido →';}
});
$('copyNote').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(note);toast('Nota copiada.');}catch{const t=document.createElement('textarea');t.value=note;document.body.append(t);t.select();document.execCommand('copy');t.remove();toast('Nota copiada.');}});
$('downloadNote').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([note],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='pedido-msc-safety.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
$('editOrder').addEventListener('click',()=>{invalidateNote();renderCart();closeCart();});
$('heroImg').addEventListener('error',()=>{$('heroImg').replaceWith(Object.assign(document.createElement('div'),{className:'noimage',textContent:'Panama Jack · Calzado de seguridad'}));},{once:true});
filters();render();persist();
})();
