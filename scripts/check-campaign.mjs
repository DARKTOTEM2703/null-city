import fs from 'node:fs';
const catalog=JSON.parse(fs.readFileSync('src/content/campaign.json','utf8'));
const levels=catalog.campaign.levels;
const optional=catalog.optionalReact;
const failures=[];
if(levels.length!==120)failures.push(`principal levels: ${levels.length}`);
if(optional.length!==12)failures.push(`optional React levels: ${optional.length}`);
if(catalog.campaign.districts.length!==20)failures.push(`districts: ${catalog.campaign.districts.length}`);
for(let d=1;d<=20;d++)if(levels.filter(x=>x.district===d).length!==6)failures.push(`district ${d} must have six levels`);
for(const l of [...levels,...optional]) {
 if(l.status!=='designed'||!l.objectives?.length||!l.prerequisites||!l.content?.length||!l.exercises?.length||!l.evaluation||!l.acceptance?.length)failures.push(`incomplete or incorrectly completed ${l.id}`);
 const m=l.missionPlan;
 if(!m?.situation||!m.observableProblem||!m.shortExplanation||!m.commentedExample?.code||!m.manualChallenge||!m.validation?.method||m.validation.status!=='designed'||!m.worldEffect?.effect||m.worldEffect.status!=='designed'||!m.reward?.rule||m.reward.status!=='designed'||!m.individualActivity?.task||!m.cooperativeActivity?.roles?.builder||!m.cooperativeActivity?.roles?.reviewer||!m.cooperativeActivity?.parallelChallenge||!m.cooperativeActivity?.communication||m.practiceModes?.length!==5||m.laterReview?.intervalDays?.join(',')!=='1,3,7,14,30'||!m.interviewPrompt||!m.englishPractice?.activity||!m.adaptiveDifficulty?.rule) failures.push(`mission contract incomplete ${l.id}`);
 if(l.id.startsWith('D0')&&l.district<=8&&m.validation.gate!=='disabled-until-authorized-isolation-and-SandboxAcceptance')failures.push(`Java safety gate missing ${l.id}`);
 if(!l.lesson?.example?.includes('//')&&!l.lesson?.example?.includes('<!--')&&!l.lesson?.example?.includes('/*')&&!l.lesson?.example?.includes('#')&&!l.lesson?.example?.includes('--'))failures.push(`commented code example missing ${l.id}`);
}
if(levels.filter(x=>x.securityMission?.standard?.startsWith('A')).length!==10)failures.push('OWASP Top 10 coverage missing');
if(levels.filter(x=>x.migrationMission).length!==6)failures.push('Flyway mission sequence missing');
for(const l of [...levels.filter(x=>x.securityMission||x.migrationMission),...levels.filter(x=>x.id.endsWith('N5'))])if(!JSON.stringify(l).match(/ambos estudiantes|cada estudiante/i))failures.push(`pair-authorship acceptance missing in ${l.id}`);
if(failures.length){console.error(failures.join('\n'));process.exit(1)}
console.log('OK: 20 districts, 120 main levels, 12 optional React levels; every level has a complete mission blueprint and remains designed. OWASP and Flyway coverage retained.');
