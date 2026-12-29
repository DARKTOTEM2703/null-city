// Revisa los datos ya cargados, no cómo están escritos: el formato del archivo no importa.
import { bootSequence } from '../src/content/bootSequence.ts';
import { bootGuides } from '../src/content/boot-guide.ts';

const LEVELS = ['D01-N1', 'D01-N2', 'D01-N3', 'D01-N4', 'D01-N5', 'D01-N6'];
const KINDS = ['write', 'rebuild', 'debug', 'predict', 'transfer'];
const failures = [];
const check = (ok, message) => ok || failures.push(message);
const filled = (value) => (Array.isArray(value) ? value.length > 0 : value && typeof value === 'object' ? Object.values(value).every(filled) : Boolean(value));
const same = (list) => [...list].sort().join() === LEVELS.join();

check(same(bootSequence.map((l) => l.id)), 'Boot Sequence must define exactly D01-N1 through D01-N6');
for (const level of bootSequence) {
  for (const kind of KINDS) check(level.activities.filter((a) => a.kind === kind).length === 1, `${level.id}: expected exactly one ${kind} activity`);
  check(level.activities.filter((a) => a.prediction).length === 1, `${level.id}: must include one prediction activity`);
  check(['A1', 'A2'].includes(level.englishBand), `${level.id}: English difficulty must be selectable`);
  for (const field of ['mission', 'concepts', 'explanation', 'example', 'hints', 'english', 'worldEffect', 'reward', 'roles']) check(filled(level[field]), `${level.id}: ${field} is missing`);
}
check(same(Object.keys(bootGuides)), 'Beginner walkthroughs must cover exactly the six existing Boot Sequence levels');
for (const [id, guide] of Object.entries(bootGuides)) {
  for (const field of ['steps', 'symbols', 'warmup', 'variant', 'pairPrompt', 'selfCheck']) check(filled(guide[field]), `${id}: beginner guide needs ${field}`);
  check(guide.steps.length >= 4, `${id} needs at least four incremental walkthrough steps`);
  const tokens = guide.symbols.map((s) => s.token);
  check(new Set(tokens).size === tokens.length, `${id} glossary contains a repeated symbol/word`);
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('OK: six Boot Sequence levels each define five practice modes, an elementary walkthrough, syntax glossary, tiny manual exercise, new variant, pair task and self-review.');
