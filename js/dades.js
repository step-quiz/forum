// Totes les crides a Supabase passen per aquí. Cada funció retorna les dades o llença un Error amb un text per ensenyar.
import { URL_SUPABASE, CLAU_PUBLICA, PROVEIDOR } from './config.js';

export const clauSecreta = CLAU_PUBLICA.trim().startsWith('sb_secret_');
export const configurat = /^https?:\/\/\S+$/.test(URL_SUPABASE.trim()) && CLAU_PUBLICA.length > 10 && !clauSecreta;
const PROJECTE = configurat ? new URL(URL_SUPABASE.trim()).origin : '';        // també val si s'hi ha copiat amb «/rest/v1/» al final
export const sb = configurat ? window.supabase.createClient(PROJECTE, CLAU_PUBLICA.trim(),
  { auth: { flowType: 'pkce', storageKey: 'forum:sessio' } }) : null;

// El que té obert el projecte: si es pot entrar amb Google i si algú es pot donar d'alta sol. No cal haver entrat per saber-ho
export const portes = async () => {
  const r = await fetch(PROJECTE + '/auth/v1/settings', { headers: { apikey: CLAU_PUBLICA.trim() }, signal: AbortSignal.timeout?.(4000) });
  const p = await r.json();
  return { google: p.external[PROVEIDOR] !== false, contrasenya: p.external.email !== false, altesObertes: p.disable_signup === false };
};

const PER_CODI = {
  invalid_credentials: 'El correu o la contrasenya no són correctes.',
  signup_disabled: 'Aquest correu no està registrat. Demana a l\'administració del fòrum que l\'hi afegeixi.',
  user_banned: 'El teu accés està aturat. Parla amb l\'administració del fòrum.',
  email_address_invalid: 'Aquesta adreça de correu no és vàlida.',
  validation_failed: 'Revisa el correu: no sembla una adreça vàlida.',
  over_email_send_rate_limit: 'S\'han demanat massa correus seguits. Espera uns minuts i torna-ho a provar.',
  over_request_rate_limit: 'Hi ha hagut massa intents seguits. Espera uns minuts i torna-ho a provar.',
  weak_password: 'Aquesta contrasenya és massa fàcil d\'endevinar. Posa-n\'hi una de més llarga.',
  same_password: 'És la mateixa contrasenya que ja tenies.',
  otp_expired: 'L\'enllaç ja s\'ha fet servir o ha caducat. Demana\'n un altre.',
  email_address_not_authorized: 'El fòrum encara no pot enviar correus a aquesta adreça: falta configurar l\'SMTP a Supabase.',
  flow_state_expired: 'Has trigat massa a entrar. Torna-ho a provar.',
  flow_state_not_found: 'Has trigat massa a entrar. Torna-ho a provar.',
  bad_oauth_state: 'Has trigat massa a entrar. Torna-ho a provar.',
  reauthentication_needed: 'Per seguretat, surt, torna a entrar i canvia-la de seguida.',
  session_not_found: 'La sessió ha caducat. Torna a entrar.',
  PGRST301: 'La sessió ha caducat. Torna a entrar.',
  PGRST303: 'La sessió ha caducat. Torna a entrar.',
  PGRST205: 'Falten les taules: cal executar sql/fase-1.sql al SQL Editor de Supabase.',
};

export function explica(e) {
  const codi = e?.code || e?.error_code || '', text = String(e?.message || e || '');
  if (PER_CODI[codi]) return PER_CODI[codi];
  if (/failed to fetch|networkerror|load failed|network request/i.test(text)) return navigator.onLine === false ? 'No hi ha connexió. Comprova la xarxa i torna-ho a provar.'
    : 'El fòrum no respon. Torna-ho a provar d\'aquí a un moment. Si continua igual, avisa l\'administració: Supabase atura els projectes que fa dies que ningú no fa servir.';
  if (codi === '42501' && /row-level security|permission denied/i.test(text)) return 'No tens permís per fer això.';
  if (codi === '42501' || (codi === '23514' && !/violates check/.test(text))) return text + '.';      // missatges de la nostra base de dades
  if (/problemes_(curs|tema)_check/.test(text)) return 'Encara no s\'hi poden posar diversos cursos o temes: cal executar sql/fase-5.sql al SQL Editor de Supabase.';
  if (codi === '23514') return 'Hi ha algun camp buit o massa llarg.';
  if (/bucket not found/i.test(text)) return 'Encara no s\'hi poden posar imatges: cal executar sql/fase-4.sql al SQL Editor de Supabase.';
  if (/maximum allowed size/i.test(text)) return 'Aquesta imatge pesa massa.';
  if (/row-level security/i.test(text)) return 'No tens permís per fer això.';
  if (/error sending/i.test(text)) return 'No s\'ha pogut enviar el correu. L\'administració ha de revisar l\'SMTP a Supabase.';
  if (/password should be at least/i.test(text)) return 'La contrasenya ha de tenir com a mínim 8 caràcters.';
  return `No s'ha pogut fer (${codi || text || 'error desconegut'}). Torna-ho a provar.`;
}

async function demana(promesa) {
  let r;
  try { r = await promesa; } catch (e) { throw Object.assign(new Error(explica(e)), { codi: e?.code }); }
  if (r.error) throw Object.assign(new Error(explica(r.error)), { codi: r.error.code });
  return r.data;
}

// ---------- Entrada ----------
export const adreca = () => location.origin + location.pathname;
export const entraAmbGoogle = () => demana(sb.auth.signInWithOAuth({ provider: PROVEIDOR, options: { redirectTo: adreca(), queryParams: { prompt: 'select_account' } } }));
export const entra = (email, password) => demana(sb.auth.signInWithPassword({ email: email.trim(), password }));
export const demanaEnllac = (email) => demana(sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: adreca() }));
// 'email' val tant per a l'enllaç de la contrasenya oblidada com per al de la invitació
export const obreEnllac = (token_hash) => demana(sb.auth.verifyOtp({ token_hash, type: 'email' }));
export const posaContrasenya = (password) => demana(sb.auth.updateUser({ password }));
export const surt = () => { for (const u of baixades.values()) if (typeof u === 'string') URL.revokeObjectURL(u); baixades.clear(); return sb.auth.signOut({ scope: 'local' }); };

// ---------- Persones ----------
export const persones = () => demana(sb.from('persones').select('id, nom, rol, actiu'));
export const posaNom = (nom) => demana(sb.rpc('posa_nom', { p_nom: nom }));
export const llistaDocents = () => demana(sb.rpc('llista_docents'));
export const canviaDocent = (id, rol, actiu) => demana(sb.rpc('canvia_docent', { p_id: id, p_rol: rol, p_actiu: actiu }));

// ---------- Problemes ----------
const CAMPS = ['titol', 'curs', 'tema', 'enunciat', 'resposta', 'resolucio'];
const nomes = (d) => Object.fromEntries(CAMPS.map((c) => [c, String(d[c] ?? '').trim()]));

export function llistaProblemes(paperera = false) {
  const q = sb.from('problemes').select('id, titol, curs, tema, enunciat, autor_id, comentaris, creat, tocat, tret');
  return demana((paperera ? q.not('tret', 'is', null) : q.is('tret', null)).order('tocat', { ascending: false }).limit(1000));
}
export const problema = (id) => demana(sb.from('problemes').select('*').eq('id', id).maybeSingle());
export const creaProblema = async (d, autor_id) => (await demana(sb.from('problemes').insert({ ...nomes(d), autor_id }).select('id').single())).id;
// Retorna false si algú l'ha editat mentrestant: la versió ja no és la que havíem obert
export const desaProblema = async (id, versio, d) => (await demana(sb.from('problemes').update(nomes(d)).eq('id', id).eq('versio', versio).select('id'))).length > 0;
export const posaAPaperera = async (id, si) => {
  const f = await demana(sb.from('problemes').update({ tret: si ? new Date().toISOString() : null }).eq('id', id).select('id'));
  if (!f.length) throw new Error('No tens permís per fer això.');
};

// ---------- Comentaris ----------
export const comentaris = (problema_id) => demana(sb.from('missatges').select('*').eq('problema_id', problema_id).order('id').limit(1000));
export const comenta = (problema_id, autor_id, text) => demana(sb.from('missatges').insert({ problema_id, autor_id, text: text.trim() }).select('id').single());
export const editaComentari = async (id, text) => {
  const f = await demana(sb.from('missatges').update({ text: text.trim() }).eq('id', id).select('id'));
  if (!f.length) throw new Error('Aquest comentari ja no es pot editar.');
};
export const treuComentari = (id) => demana(sb.rpc('treu_missatge', { p_id: id }));
export const recuperaComentari = (id) => demana(sb.rpc('recupera_missatge', { p_id: id }));

// ---------- Imatges (sql/fase-4.sql) ----------
// Són privades: es baixen amb la sessió, un sol cop, i la pàgina les ensenya des de la memòria
const baixades = new Map();
export async function pujaImatge(blob) {
  const nom = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join('');
  await demana(sb.storage.from('imatges').upload(nom, blob, { contentType: blob.type, cacheControl: '31536000' }));
  baixades.set(nom, URL.createObjectURL(blob));
  return nom;
}
// L'adreça de la imatge o, si encara s'ha de baixar, una promesa
export function imatge(nom) {
  if (!baixades.has(nom)) {
    baixades.set(nom, demana(sb.storage.from('imatges').download(nom)).then((b) => { const u = URL.createObjectURL(b); baixades.set(nom, u); return u; },
      (e) => { baixades.delete(nom); throw e; }));
  }
  return baixades.get(nom);
}

// ---------- Novetats i IA (sql/fase-2.sql) ----------
// Si la base de dades encara no té la fase 2, la pàgina funciona igual, sense aquestes coses
export const visites = async () => { try { return new Map((await demana(sb.from('visites').select('problema_id, vist').limit(1000))).map((v) => [v.problema_id, v.vist])); } catch { return null; } };
export const heVist = (id) => demana(sb.rpc('he_vist', { p_problema: id })).catch(() => {});
export const estatIa = async () => { try { return await demana(sb.from('ia').select('encesa, darrera_passada').maybeSingle()); } catch { return null; } };
export const encenIa = (si) => demana(sb.rpc('encen_ia', { p_encesa: si }));
export const darreresIa = () => demana(sb.rpc('darreres_ia'));

// ---------- Canvis a l'instant ----------
// Crida `avis` cada cop que canvia alguna d'aquestes taules. Quan es recupera la connexió també: pot haver passat alguna cosa.
// I si la connexió directa no funciona (hi ha xarxes d'institut que la tallen), mira cada mig minut si hi ha res de nou.
let canals = 0;
export function escolta(taules, avis) {
  let rellotge, obert = false, viu = false;
  const suau = () => { clearTimeout(rellotge); rellotge = setTimeout(avis, 150); };
  const canal = sb.channel('forum-' + ++canals);                            // un nom nou cada cop: l'anterior encara es pot estar tancant
  for (const t of taules) canal.on('postgres_changes', { event: '*', schema: 'public', ...t }, suau);
  canal.subscribe((estat) => { viu = estat === 'SUBSCRIBED'; if (viu) { if (obert) suau(); obert = true; } });
  const reserva = setInterval(() => { if (!viu && !document.hidden) suau(); }, 30000);
  const torna = () => { if (!document.hidden) suau(); };
  document.addEventListener('visibilitychange', torna); window.addEventListener('online', suau);
  return () => { clearTimeout(rellotge); clearInterval(reserva); document.removeEventListener('visibilitychange', torna); window.removeEventListener('online', suau); sb.removeChannel(canal); };
}
