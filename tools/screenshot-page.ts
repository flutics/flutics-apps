type ShotPage = {
  on(type: 'pageerror', handler: (e: Error) => void): void;
  locator(selector: string): { count(): Promise<number>; innerText(): Promise<string> };
};

/** Collect uncaught page errors so screenshot specs fail instead of capturing blank pages. */
export function attachPageHealth(page: ShotPage): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

export async function assertPageRendered(page: ShotPage, errors: string[]) {
  if (errors.length) throw new Error(`Page errors: ${errors.join(' | ')}`);
  const root = page.locator('#root');
  if ((await root.count()) === 0 || (await root.innerText()).trim().length === 0) {
    throw new Error('Blank or missing #root');
  }
}