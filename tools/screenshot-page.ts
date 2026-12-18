type ShotPage = {
  on(type: 'pageerror', handler: (e: Error) => void): void;
  locator(selector: string): { count(): Promise<number>; innerText(): Promise<string> };
  evaluate<T>(fn: () => T): Promise<T>;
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

/** Fails when the document is wider than the viewport (tables may scroll inside overflow-x containers). */
export async function assertNoHorizontalOverflow(page: Pick<ShotPage, 'evaluate'>) {
  const bad = await page.evaluate(() => {
    const tolerance = 1;
    const innerW = window.innerWidth;
    const scrollW = document.documentElement.scrollWidth;
    if (scrollW <= innerW + tolerance) return null;

    const offenders: { selector: string; width: number }[] = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width < 1) continue;
      if (r.right <= innerW + tolerance && r.left >= -tolerance) continue;
      let selector = el.tagName.toLowerCase();
      if (el.id) selector += `#${el.id}`;
      else {
        const cn = el.className;
        if (typeof cn === 'string' && cn.trim()) {
          selector += `.${cn.trim().split(/\s+/).slice(0, 2).join('.')}`;
        }
      }
      offenders.push({ selector, width: Math.round(r.width) });
      if (offenders.length >= 5) break;
    }
    return { scrollW, innerW, offenders };
  });
  if (!bad) return;
  const lines = bad.offenders.map((o) => `  ${o.selector} (width ${o.width}px)`).join('\n');
  throw new Error(
    `Horizontal overflow: document ${bad.scrollW}px > viewport ${bad.innerW}px (+${1}px tolerance)\n${lines}`,
  );
}