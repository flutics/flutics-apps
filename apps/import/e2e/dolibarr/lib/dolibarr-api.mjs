/**
 * Minimal Dolibarr REST client for e2e seed/export (CLI only).
 */
export function dolibarrClient(baseUrl, apiKey) {
  const root = baseUrl.replace(/\/$/, '');
  const api = `${root}/api/index.php`;

  async function request(method, path, body, { json = !!body } = {}) {
    const url = `${api}${path.startsWith('/') ? path : `/${path}`}`;
    const res = await fetch(url, {
      method,
      headers: {
        DOLAPIKEY: apiKey,
        Accept: 'application/json',
        ...(body && json ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? (json ? JSON.stringify(body) : body) : undefined,
    });
    const text = await res.text();
    let data;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      throw new Error(`${method} ${path}: ${res.status} ${text.slice(0, 200)}`);
    }
    if (!res.ok) {
      const msg = data?.error?.message ?? data?.error ?? text.slice(0, 200);
      throw new Error(`${method} ${path}: ${res.status} ${msg}`);
    }
    return data;
  }

  return {
    get: (p) => request('GET', p),
    post: (p, b) => request('POST', p, b),
    /** POST with query string only (Dolibarr invoice/supplier payments). */
    postForm: (p) => request('POST', p),
    put: (p, b) => request('PUT', p, b),
    del: (p) => request('DELETE', p),
  };
}

export function fmtMoneyBr(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '';
  const [int, dec = '00'] = v.toFixed(2).split('.');
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec}`;
}

export function fmtDateBr(iso) {
  if (!iso) return '';
  const d = String(iso).slice(0, 10);
  const [y, m, day] = d.split('-');
  return y && m && day ? `${day}/${m}/${y}` : '';
}

export function csvEscape(val) {
  const s = val == null ? '' : String(val);
  if (/[;"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function writeCsv(path, headers, rows, fs) {
  const lines = [headers.map(csvEscape).join(';')];
  for (const row of rows) {
    lines.push(headers.map((h) => csvEscape(row[h] ?? '')).join(';'));
  }
  fs.writeFileSync(path, `\uFEFF${lines.join('\n')}\n`, 'utf8');
}