// Porta del banc de proves: fa el paper de la passarel·la de Supabase i de Cloudflare Pages en una sola adreça.
//   /auth/v1 → GoTrue (9999) · /rest/v1 → PostgREST (3000) · /storage/v1 → Storage (5100) · /realtime/v1 → imitació de Realtime · la resta, el web
// A més, un servidor de correu (2525) que guarda el que rep i un «GitLab» fals (9100) que fa de Google.
import http from 'node:http'; import net from 'node:net'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const cal = createRequire(process.env.MODULS || import.meta.url), { WebSocketServer } = cal('ws'), pg = cal('pg');
const WEB = path.resolve(import.meta.dirname, '../..'), SECRET = process.env.SECRET, DB = process.env.DB || 'forum';
const b64 = (x) => Buffer.from(x).toString('base64url');
const jwt = (cos) => { const c = b64('{"alg":"HS256","typ":"JWT"}') + '.' + b64(JSON.stringify(cos)); return c + '.' + crypto.createHmac('sha256', SECRET).update(c).digest('base64url'); };
const llegeixJwt = (t) => { try { const [a, b, s] = t.split('.'); if (crypto.createHmac('sha256', SECRET).update(a + '.' + b).digest('base64url') !== s) return null; return JSON.parse(Buffer.from(b, 'base64url')); } catch { return null; } };
const ANON = jwt({ role: 'anon', exp: 4e9 }), CLAU = 'sb_publishable_prova_prova';
const TIPUS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain' };
// _headers, com l'aplica Cloudflare: cada regla afegeix capçaleres, i «! Nom» en treu una de posada abans
const REGLES = [];
for (const l of fs.readFileSync(path.join(WEB, '_headers'), 'utf8').split('\n')) {
  if (/^\s*(#|$)/.test(l)) continue;
  if (/^\S/.test(l)) { REGLES.push({ on: l.trim().replace(/\*$/, ''), linies: [] }); continue; }
  const i = l.indexOf(':'); REGLES.at(-1).linies.push(l.trim()[0] === '!' ? [l.trim().slice(1).trim()] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]);
}
const capcaleres = (cami) => { const c = {}; for (const r of REGLES) if (cami.startsWith(r.on)) for (const [k, v] of r.linies) if (v === undefined) delete c[k]; else c[k] = c[k] ? c[k] + ', ' + v : v; return c; };
const PG = { host: process.env.PGHOST, port: Number(process.env.PGPORT), user: 'supabase_admin', database: DB };
const correus = []; let qui = { email: 'marta@institut.cat', name: 'Marta Puig Serra' }, versio = null;

const passa = (req, res, port, ruta) => {
  const cap = { ...req.headers, host: 'localhost:8080' };
  if (!cap.authorization || cap.authorization === 'Bearer ' + CLAU) cap.authorization = 'Bearer ' + ANON;      // com fa Supabase amb la clau pública
  delete cap.apikey;
  const p = http.request({ agent: false, port, host: '127.0.0.1', path: ruta, method: req.method, headers: cap }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  p.on('error', (e) => { res.writeHead(502); res.end(String(e)); }); req.pipe(p);
};
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost:8080');
  if (u.pathname.startsWith('/auth/v1/')) return passa(req, res, 9999, req.url.slice(8));
  if (u.pathname.startsWith('/rest/v1/')) return passa(req, res, 3000, req.url.slice(8));
  if (u.pathname.startsWith('/storage/v1/')) return passa(req, res, 5100, req.url.slice(11));
  if (u.pathname === '/functions/v1/maryam') { const p = http.request({ agent: false, port: 8000, host: '127.0.0.1', path: '/maryam', method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); }); p.on('error', () => { res.writeHead(502); res.end(); }); req.pipe(p); return; }
  if (u.pathname === '/__correus') { res.end(JSON.stringify(correus)); return; }
  if (u.pathname === '/__qui') { qui = Object.fromEntries(u.searchParams); res.end('fet'); return; }
  if (u.pathname === '/__talla') { for (const ws of wss.clients) ws.terminate(); res.end('fet'); return; }                      // com si caigués la connexió
  if (u.pathname === '/__versio') { versio = u.searchParams.get('n'); res.end('fet'); return; }
  if (u.pathname.startsWith('/__correu/')) { res.setHeader('content-type', 'text/html'); res.end(fs.readFileSync(path.join(WEB, 'correus', path.basename(u.pathname)))); return; }
  let f = path.join(WEB, u.pathname === '/' ? 'index.html' : path.normalize(u.pathname));
  if (!f.startsWith(WEB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404, { ...capcaleres(u.pathname), 'content-type': 'text/html' }); res.end(fs.readFileSync(path.join(WEB, '404.html'))); return; }
  let cos = fs.readFileSync(f);
  if (u.pathname === '/js/config.js') cos = `export const URL_SUPABASE='http://localhost:8080';export const CLAU_PUBLICA='${CLAU}';export const PROVEIDOR='gitlab';`;
  if (u.pathname === '/js/versio.js' && versio) cos = `export const VERSIO = ${versio};`;
  res.writeHead(200, { ...capcaleres(u.pathname), 'content-type': TIPUS[path.extname(f)] || 'application/octet-stream' }); res.end(cos);
}).listen(8080, '127.0.0.1');

// ---------- Realtime: només arriba el que el rol de cadascú pot llegir, com fa Supabase ----------
const bd = new pg.Pool({ ...PG, max: 4 }), sent = new pg.Client(PG);
const canals = new Set(), wss = new WebSocketServer({ server: srv, path: '/realtime/v1/websocket' });
wss.on('connection', (ws, req) => {
  const llista = new URL(req.url, 'http://x').searchParams.get('vsn') === '2.0.0';
  const envia = (jr, ref, topic, event, payload) => ws.send(JSON.stringify(llista ? [jr, ref, topic, event, payload] : { join_ref: jr, ref, topic, event, payload }));
  const meus = new Map();
  ws.on('message', (d) => {
    let m = JSON.parse(d); if (llista) m = { join_ref: m[0], ref: m[1], topic: m[2], event: m[3], payload: m[4] };
    if (m.event === 'heartbeat') return envia(null, m.ref, 'phoenix', 'phx_reply', { status: 'ok', response: {} });
    if (m.event === 'phx_join') {
      const cs = (m.payload.config?.postgres_changes || []).map((c, i) => ({ id: i + 1, ...c })), c = { topic: m.topic, jr: m.join_ref, cs, claims: llegeixJwt(m.payload.access_token || '') || { role: 'anon' }, envia };
      meus.set(m.topic, c); canals.add(c);
      envia(m.join_ref, m.ref, m.topic, 'phx_reply', { status: 'ok', response: { postgres_changes: cs } });
      return envia(m.join_ref, null, m.topic, 'system', { status: 'ok', extension: 'postgres_changes', message: 'Subscribed to PostgreSQL', channel: m.topic });
    }
    if (m.event === 'access_token') { const c = meus.get(m.topic); if (c) c.claims = llegeixJwt(m.payload.access_token) || c.claims; return; }
    if (m.event === 'phx_leave') { canals.delete(meus.get(m.topic)); meus.delete(m.topic); return envia(m.join_ref, m.ref, m.topic, 'phx_reply', { status: 'ok', response: {} }); }
  });
  ws.on('close', () => { for (const c of meus.values()) canals.delete(c); });
});
await sent.connect();
await sent.query(`create schema if not exists banc; create or replace function banc.avisa() returns trigger language plpgsql security definer as $$ begin
  if exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename=tg_table_name) then
    perform pg_notify('rt', json_build_object('t', tg_table_name, 'op', tg_op, 'id', new.id)::text); end if; return null; end $$;
  drop trigger if exists zz_banc on public.problemes; create trigger zz_banc after insert or update on public.problemes for each row execute function banc.avisa();
  drop trigger if exists zz_banc on public.missatges; create trigger zz_banc after insert or update on public.missatges for each row execute function banc.avisa(); listen rt`);
sent.on('notification', async ({ payload }) => {
  const { t, op, id } = JSON.parse(payload);
  for (const c of [...canals]) {
    const cl = await bd.connect();
    try {
      await cl.query('begin'); await cl.query(`set local role ${c.claims.role === 'authenticated' ? 'authenticated' : 'anon'}`); await cl.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(c.claims)]);
      const r = await cl.query(`select * from public.${t} where id=$1`, [id]).catch(() => ({ rows: [] }));
      const fila = r.rows[0]; if (!fila) continue;
      const ids = c.cs.filter((x) => x.table === t && (x.event === '*' || x.event === op) && (!x.filter || String(fila[x.filter.split('=eq.')[0]]) === x.filter.split('=eq.')[1])).map((x) => x.id);
      if (ids.length) c.envia(null, null, c.topic, 'postgres_changes', { ids, data: { schema: 'public', table: t, commit_timestamp: new Date().toISOString(), type: op, columns: [], record: fila, old_record: {}, errors: null } });
    } finally { await cl.query('rollback').catch(() => {}); cl.release(); }
  }
});

// ---------- Correu ----------
net.createServer((s) => {
  let dades = null, buf = '', a = ''; s.write('220 banc\r\n');
  s.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\r\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 2);
    if (dades !== null) { if (l === '.') { correus.push({ a, cos: dades }); dades = null; s.write('250 ok\r\n'); } else dades += l + '\n'; continue; }
    if (/^EHLO|^HELO/i.test(l)) s.write('250 banc\r\n'); else if (/^RCPT/i.test(l)) { a = l.match(/<(.*)>/)?.[1]; s.write('250 ok\r\n'); } else if (/^DATA/i.test(l)) { dades = ''; s.write('354 endavant\r\n'); } else if (/^QUIT/i.test(l)) { s.write('221 adéu\r\n'); s.end(); } else s.write('250 ok\r\n'); } });
  s.on('error', () => {});
}).listen(2525, '127.0.0.1');

// ---------- Entrada social: el mateix recorregut que Google (autoritza → codi → perfil) ----------
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost:9100'); res.setHeader('content-type', 'application/json');
  if (u.pathname === '/oauth/authorize') { res.writeHead(302, { location: `${u.searchParams.get('redirect_uri')}?code=abc&state=${encodeURIComponent(u.searchParams.get('state'))}` }); return res.end(); }
  if (u.pathname === '/oauth/token') return res.end('{"access_token":"t","token_type":"bearer","expires_in":3600}');
  if (u.pathname === '/api/v4/user') return res.end(JSON.stringify({ id: [...qui.email].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e9, 7), email: qui.email, name: qui.name, confirmed_at: '2026-01-01T00:00:00Z' }));
  if (u.pathname === '/api/v4/user/emails') return res.end('[]');
  res.writeHead(404); res.end('{}');
}).listen(9100, '127.0.0.1');
console.log('porta a punt');
