import catalog from './campaign.json';
export type Level = (typeof catalog.campaign.levels)[number];
export const campaign = catalog.campaign;
export const optionalReact = catalog.optionalReact;
export function validateCampaign(): string[] {
  const errors: string[] = [];
  if (campaign.levels.length !== 120) errors.push(`Se esperaban 120 niveles y hay ${campaign.levels.length}`);
  if (optionalReact.length !== 12) errors.push(`Se esperaban 12 niveles React y hay ${optionalReact.length}`);
  const ids = new Set<string>();
  for (const level of [...campaign.levels, ...optionalReact]) {
    if (ids.has(level.id)) errors.push(`ID duplicado: ${level.id}`);
    ids.add(level.id);
    if (
      !level.title ||
      !level.area ||
      !level.prerequisites ||
      !level.objectives.length ||
      !level.content.length ||
      !level.exercises.length ||
      !level.evaluation ||
      !level.acceptance.length
    )
      errors.push(`Contenido incompleto: ${level.id}`);
    if (level.status !== 'designed') errors.push(`Nivel marcado incorrectamente como terminado: ${level.id}`);
    const mission = level.missionPlan;
    if (
      !mission?.situation ||
      !mission.observableProblem ||
      !mission.shortExplanation ||
      !mission.commentedExample?.code ||
      !mission.manualChallenge ||
      !mission.validation?.method ||
      mission.validation.status !== 'designed' ||
      !mission.worldEffect?.effect ||
      mission.worldEffect.status !== 'designed' ||
      !mission.reward?.rule ||
      mission.reward.status !== 'designed' ||
      !mission.individualActivity?.task ||
      !mission.cooperativeActivity?.roles?.builder ||
      !mission.cooperativeActivity?.roles?.reviewer ||
      mission.practiceModes?.length !== 5 ||
      mission.laterReview?.intervalDays?.join(',') !== '1,3,7,14,30'
    )
      errors.push(`Misión incompleta: ${level.id}`);
  }
  for (let d = 1; d <= 20; d++)
    if (campaign.levels.filter((x) => x.district === d).length !== 6)
      errors.push(`Distrito ${d} no tiene seis niveles`);
  return errors;
}
