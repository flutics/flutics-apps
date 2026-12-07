import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Where screenshots go: $SHOTS_DIR/<app>/..., default ~/screenshots/<app>/...
 * They are never committed; attach them to the pull request description instead.
 */
export function shotsDir(app: string, ...sub: string[]): string {
  const dir = path.join(process.env.SHOTS_DIR ?? path.join(os.homedir(), 'screenshots'), app, ...sub);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
