const isLoopback=(hostname:string)=>hostname==='localhost'||hostname==='127.0.0.1'||hostname==='[::1]'||hostname==='::1';
function resolveBackendOrigin(){
 const configured=import.meta.env.VITE_BACKEND_ORIGIN?.trim();
 if(!configured)return import.meta.env.DEV?`${window.location.protocol==='https:'?'https':'http'}://${window.location.hostname}:8080`:'';
 let url:URL;
 try{url=new URL(configured)}catch{throw new Error('VITE_BACKEND_ORIGIN debe ser un origen URL válido.');}
 if(url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw new Error('VITE_BACKEND_ORIGIN solo puede contener protocolo, host y puerto.');
 if(url.protocol!=='https:'&&!(url.protocol==='http:'&&isLoopback(url.hostname)))throw new Error('El backend público debe usar HTTPS. HTTP solo se permite en loopback local.');
 return url.origin;
}
export const API_BASE=resolveBackendOrigin();
export const WS_BASE=API_BASE?API_BASE.replace(/^https:/,'wss:').replace(/^http:/,'ws:'):`${window.location.protocol==='https:'?'wss':'ws'}://${window.location.host}`;
