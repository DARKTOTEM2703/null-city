export type AvatarChoice='goth'|'cyberpunk';
export type Party={room:string;inviteToken:string;sessionToken:string;playerId:string;avatar:AvatarChoice;roleSlot:'owner'|'guest'};
export type LinkStatus='connecting'|'connected'|'reconnecting'|'disconnected';

// This module stays outside the Phaser chunk for the lightweight productivity mode.
export function sendWorldAction(action:string,data?:string){
 const socket=(window as Window&{__nullCitySocket?:WebSocket}).__nullCitySocket;
 if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:'action',action,...(data?{data}:{})}));
}
