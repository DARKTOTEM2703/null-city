export type FrameDiagnosticSample={fps:number;low1Fps:number;frameMs:number;heapMiB:number|null;fpsLimit:number;renderer:'WebGL'|'Canvas';latencyMs:number|null};

/** Five-second rolling RAF window with bounded storage and amortized compaction. */
export class FrameDiagnostics {
 private frames:{time:number;delta:number}[]=[];
 private head=0;
 add(delta:number,time=performance.now()){
  if(delta<=0||delta>1000)return;
  this.frames.push({time,delta});
  const cutoff=time-5000;
  while(this.head<this.frames.length&&this.frames[this.head].time<cutoff)this.head++;
  if(this.frames.length-this.head>1500)this.head=this.frames.length-1500;
  if(this.head>300&&this.head>this.frames.length/2){this.frames=this.frames.slice(this.head);this.head=0}
 }
 read(renderer:'WebGL'|'Canvas',latencyMs:number|null,fpsLimit:number):FrameDiagnosticSample|null{
  const frames=this.frames.slice(this.head);
  if(frames.length<2)return null;
  const total=frames.reduce((sum,frame)=>sum+frame.delta,0);
  const ordered=frames.map(frame=>frame.delta).sort((a,b)=>a-b);
  const p99=ordered[Math.min(ordered.length-1,Math.ceil(ordered.length*.99)-1)];
  const memory=(performance as Performance&{memory?:{usedJSHeapSize:number}}).memory;
  return{fps:total?frames.length*1000/total:0,low1Fps:p99?1000/p99:0,frameMs:total/frames.length,heapMiB:memory?memory.usedJSHeapSize/1048576:null,fpsLimit,renderer,latencyMs};
 }
 clear(){this.frames=[];this.head=0}
}
