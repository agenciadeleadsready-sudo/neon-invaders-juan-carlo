const CACHE='sd-crm-v3';
const STATIC=['./','./index.html','./install.html','./manifest.webmanifest','./icon-192.svg','./icon-512.svg'];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(c=>c.addAll(STATIC)).catch(()=>{}));
  self.skipWaiting();
});

self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));
  self.clients.claim();
});

function injectLiveSync(html){
  const marker='refresh();\n</script>';
  if(!html.includes(marker) || html.includes('__sdLiveSync')) return html;
  const live=`\n// __sdLiveSync: sincronización automática PC/móvil\nlet __sdSyncBusy=false;\nfunction __sdSignature(){\n  try{return JSON.stringify({\n    company:company?.id||null,\n    clients:clients.map(x=>[x.id,x.updated_at,x.active,x.name]),\n    services:services.map(x=>[x.id,x.updated_at,x.active,x.price_cents]),\n    employees:employees.map(x=>[x.id,x.updated_at,x.active,x.name]),\n    appointments:appointments.map(x=>[x.id,x.updated_at,x.status,x.start_at]),\n    invoices:invoices.map(x=>[x.id,x.updated_at,x.status,x.total_cents])\n  });}catch{return '';}\n}\nasync function __sdLiveSync(force=false){\n  if(__sdSyncBusy || !session?.user || document.hidden) return;\n  const a=document.activeElement;\n  if(!force && a && ['INPUT','TEXTAREA','SELECT'].includes(a.tagName)) return;\n  __sdSyncBusy=true;\n  try{\n    const before=__sdSignature();\n    await loadData();\n    const after=__sdSignature();\n    if(force || after!==before) renderApp();\n  }catch(e){console.warn('Sincronización Neon',e);}\n  finally{__sdSyncBusy=false;}\n}\nwindow.addEventListener('focus',()=>__sdLiveSync(true));\ndocument.addEventListener('visibilitychange',()=>{if(!document.hidden)__sdLiveSync(true);});\nsetInterval(()=>__sdLiveSync(false),5000);\n`;
  return html.replace(marker,live+'\nrefresh();\n</script>');
}

self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  // Neon, esm.sh y cualquier API externa quedan totalmente fuera de la caché.
  if(url.origin!==self.location.origin) return;

  const isIndex=url.pathname.endsWith('/servicios-digitales/') || url.pathname.endsWith('/servicios-digitales/index.html') || event.request.mode==='navigate';
  if(isIndex){
    event.respondWith((async()=>{
      try{
        const response=await fetch(event.request,{cache:'no-store'});
        const type=response.headers.get('content-type')||'';
        if(type.includes('text/html')){
          const html=injectLiveSync(await response.text());
          return new Response(html,{status:response.status,statusText:response.statusText,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
        }
        return response;
      }catch{
        const cached=await caches.match('./index.html');
        if(cached){
          const html=injectLiveSync(await cached.text());
          return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
        }
        return Response.error();
      }
    })());
    return;
  }

  event.respondWith(fetch(event.request,{cache:'no-store'}).then(r=>{
    const copy=r.clone();
    caches.open(CACHE).then(c=>c.put(event.request,copy)).catch(()=>{});
    return r;
  }).catch(()=>caches.match(event.request)));
});