const allowed = new Set(["https://www.nucleovivo.net","https://nucleovivo.net","https://www.mscsafety.net","https://mscsafety.net"]);
Deno.serve(async req => {
  const origin=req.headers.get("origin")||"";
  const cors={"Access-Control-Allow-Origin":allowed.has(origin)?origin:"https://www.nucleovivo.net","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
  const out=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"content-type":"application/json; charset=utf-8"}});
  if(!allowed.has(origin))return out({error:"Origen no autorizado."},403);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  if(req.method!=="POST")return out({error:"Método no permitido."},405);
  if(!req.headers.get("content-type")?.startsWith("application/json"))return out({error:"Formato inválido."},415);
  try {
    const raw=await req.text();
    if(raw.length>35000)return out({error:"Pedido demasiado grande."},413);
    const p=JSON.parse(raw);
    if(!p||typeof p!=="object"||Array.isArray(p)||p.consent!==true||!Array.isArray(p.items)||p.items.length===0||p.items.length>100)return out({error:"Revisa los datos del pedido."},400);
    const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!url||!key)return out({error:"Servicio temporalmente no disponible."},503);
    const canonical={request_id:p.request_id,customer:p.customer,phone:p.phone,email:p.email,delivery:p.delivery,address:p.address,comment:p.comment,consent:true,items:p.items.map((x:Record<string,unknown>)=>({ref:x.ref,qty:x.qty}))};
    const result=await fetch(url+"/rest/v1/rpc/msc_clearance_submit",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({p_request:canonical}),signal:AbortSignal.timeout(15000)});
    const data=await result.json();
    if(!result.ok){
      const msg=String(data?.message||"");
      if(msg.includes("RATE_LIMIT"))return out({error:"Demasiados pedidos recientes. Espera unos minutos o contacta a Marsella."},429);
      if(msg.includes("INVALID_STOCK"))return out({error:"Revisa las cantidades y la disponibilidad del carrito."},400);
      if(result.status===400||msg.includes("INVALID_")||msg.includes("DUPLICATE_ITEM")||msg.includes("CONSENT_REQUIRED"))return out({error:"Revisa los datos y las cantidades del pedido."},400);
      return out({error:"No pudimos registrar el pedido. Inténtalo nuevamente."},503);
    }
    if(!data?.order_number)return out({error:"No pudimos confirmar el registro."},503);
    return out(data,201);
  } catch {return out({error:"No pudimos registrar el pedido. Inténtalo nuevamente."},503);}
});
