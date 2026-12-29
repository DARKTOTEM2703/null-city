export type RobotPoint = { x: number; y: number };
export type RobotTrace = { x: number; y: number; path: RobotPoint[] };

export function isGeneratorConfiguration(value: string): boolean {
  return value.length === 3 && /^[01]{3}$/.test(value);
}

export function isCorrectGeneratorConfiguration(value: string): boolean {
  return isGeneratorConfiguration(value) && value === '101';
}

export function traceRobotProgram(program: string): RobotTrace | null {
  if (!/^[FRL]{1,8}$/.test(program)) return null;
  let x = 0,
    y = 2,
    direction = 0;
  const path: RobotPoint[] = [{ x, y }];
  for (const command of program) {
    if (command === 'R') direction = (direction + 1) % 4;
    else if (command === 'L') direction = (direction + 3) % 4;
    else {
      const move = [
        { x: 0, y: -1 },
        { x: 1, y: 0 },
        { x: 0, y: 1 },
        { x: -1, y: 0 },
      ][direction];
      x += move.x;
      y += move.y;
      path.push({ x, y });
    }
  }
  return { x, y, path };
}

export function robotReachesRelay(program: string): boolean {
  const trace = traceRobotProgram(program);
  return trace?.x === 2 && trace.y === 1;
}
