export type GraphicsQuality='auto'|'low'|'medium'|'high';
/** Conservative local heuristic; browsers that hide device signals default to medium. */
export function resolveGraphicsQuality(quality:GraphicsQuality,signals:{cores?:number;memoryGiB?:number;coarsePointer?:boolean}={}){
 if(quality!=='auto')return quality;
 if((signals.cores!==undefined&&signals.cores<=4)||(signals.memoryGiB!==undefined&&signals.memoryGiB<=4))return 'low' as const;
 if(signals.coarsePointer)return 'low' as const;
 return 'medium' as const;
}
