import fs from 'node:fs';
const source=fs.readFileSync('src/content/bootSequence.ts','utf8');
const guide=fs.readFileSync('src/content/boot-guide.ts','utf8');
const expected=['D01-N1','D01-N2','D01-N3','D01-N4','D01-N5','D01-N6'];
const ids=[...source.matchAll(/\{id:'(D01-N[1-6])'/g)].map(match=>match[1]);
const kinds=['write','rebuild','debug','predict','transfer'];
const activityCounts=Object.fromEntries(kinds.map(kind=>[kind,[...source.matchAll(new RegExp(`kind:'${kind}'`,'g'))].length]));
const failures=[];
if(ids.length!==6||new Set(ids).size!==6||expected.some(id=>!ids.includes(id)))failures.push('Boot Sequence must define exactly D01-N1 through D01-N6');
for(const kind of kinds)if(activityCounts[kind]!==6)failures.push(`${kind}: expected one activity in every district level, found ${activityCounts[kind]}`);
if([...source.matchAll(/prediction:true/g)].length!==6)failures.push('each level must include a prediction activity');
if([...source.matchAll(/\{id:'D01-N[1-6]',englishBand:'A[12]'/g)].length!==6)failures.push('English difficulty must be selectable independently for all six lessons');
for(const field of ['mission:', 'concepts:', 'explanation:', 'example:', 'hints:', 'english:', 'worldEffect:', 'reward:', 'roles:']){
 const count=[...source.matchAll(new RegExp(field.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'))].length;
 if(count<6)failures.push(`${field} is missing in one or more levels`);
}
const guideIds=[...guide.matchAll(/'(D01-N[1-6])':\{/g)].map(match=>match[1]);
if(guideIds.length!==6||new Set(guideIds).size!==6||expected.some(id=>!guideIds.includes(id)))failures.push('Beginner walkthroughs must cover exactly the six existing Boot Sequence levels');
for(const field of ['steps:[','symbols:[','warmup:', 'variant:', 'pairPrompt:', 'selfCheck:']){
 const count=[...guide.matchAll(new RegExp(field.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'))].length;
 if(count<6)failures.push(`Beginner guide ${field} must appear in all six existing levels (found ${count})`);
}
for(let i=0;i<guideIds.length;i++){
 const start=guide.indexOf(`'${guideIds[i]}':{`),end=i+1<guideIds.length?guide.indexOf(`'${guideIds[i+1]}':{`,start):guide.lastIndexOf('\n};');
 const tokens=[...guide.slice(start,end).matchAll(/token:'([^']+)'/g)].map(match=>match[1]);
 if(new Set(tokens).size!==tokens.length)failures.push(`${guideIds[i]} glossary contains a repeated symbol/word`);
 const steps=[...guide.slice(start,end).matchAll(/\{title:'\d+ ·/g)].length;
 if(steps<4)failures.push(`${guideIds[i]} needs at least four incremental walkthrough steps`);
}
if(failures.length){console.error(failures.join('\n'));process.exit(1)}
console.log('OK: six Boot Sequence levels each define five practice modes, an elementary walkthrough, syntax glossary, tiny manual exercise, new variant, pair task and self-review.');
