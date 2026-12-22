import type {Preferences} from './SettingsPanel';

let context:AudioContext|null=null;

/** Tiny local confirmation sound; created only from a player's direct interaction. */
export function playInteractionCue(preferences?:Pick<Preferences,'masterVolume'|'effectsVolume'>):void{
 const volume=((preferences?.masterVolume??70)/100)*((preferences?.effectsVolume??70)/100);
 if(volume<=0)return;
 const Audio=window.AudioContext;
 if(!Audio)return;
 try{
  context??=new Audio();
  const current=context;
  const play=()=>{
   if(current.state!=='running')return;
   const oscillator=current.createOscillator(),gain=current.createGain(),now=current.currentTime;
   oscillator.type='sine';
   oscillator.frequency.setValueAtTime(620,now);
   oscillator.frequency.exponentialRampToValueAtTime(880,now+.075);
   gain.gain.setValueAtTime(.0001,now);
   gain.gain.exponentialRampToValueAtTime(.035*volume,now+.012);
   gain.gain.exponentialRampToValueAtTime(.0001,now+.11);
   oscillator.connect(gain).connect(current.destination);
   oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()};
   oscillator.start(now);oscillator.stop(now+.12);
  };
  if(context.state==='suspended')void context.resume().then(play).catch(()=>{});else play();
 }catch{/* The game remains playable when audio is unavailable. */}
}
