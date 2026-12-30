// Arrencada, sessió i rutes. Les vistes són a js/vistes/ i cadascuna retorna, si cal, com desfer-se.
import { h, buida } from './dom.js';
import * as dades from './dades.js';
import { VERSIO } from './versio.js';
import { esborraTots } from './esborranys.js';
import { usaImatges } from './text.js';
import { pasDe, posaPas } from './lletra.js';
import { entrada, contrasenyaNova } from './vistes/entrada.js';
import { llista } from './vistes/llista.js';
import { problema } from './vistes/problema.js';
import { editor } from './vistes/editor.js';
import { compte } from './vistes/compte.js';
import { docents } from './vistes/docents.js';

const arrel = document.getElementById('contingut'), barra = document.getElementById('barra'), avisos = document.getElementById('avisos');
const ctx = { jo: null, persones: new Map(), avisa, ves, carregaPersones, surt, nom: (id) => ctx.persones.get(id)?.nom || 'Algú que ja no és al fòrum' };
usaImatges(dades.imatge);
let sessio = null, recupera = false, sortint = false, desfes = null, torn = 0, mostrat = false;
const portes = dades.configurat ? dades.portes().catch(() => null) : null;      // si no respon, s'ensenyen totes les entrades

// ---------- Avisos ----------
function avisa(text, { accio, fes, mal } = {}) {
  const a = h('div', { class: mal ? 'avis mal' : 'avis' }, h('span', {}, text),
    accio && h('button', { type: 'button', onclick: () => { a.remove(); fes(); } }, accio));
  avisos.replaceChildren(a);
  setTimeout(() => a.remove(), accio ? 9000 : 5000);
}

// ---------- Barra ----------
function pintaBarra() {
  barra.hidden = !ctx.jo;
  if (!ctx.jo) return;
  const ruta = location.hash.slice(1).split('/')[0];
  const enllac = (desti, text, propies) => h('a', { href: '#' + desti, 'aria-current': propies.includes(ruta) ? 'page' : null }, text);
  buida(barra, h('div', { class: 'dins' }, h('a', { class: 'marca', href: '#' }, 'Fòrum de problemes'),
    h('nav', { 'aria-label': 'Principal' }, enllac('', 'Problemes', ['', 'p', 'edita']), enllac('nou', 'Problema nou', ['nou']),
      ctx.jo.rol === 'admin' && enllac('docents', 'Docents', ['docents']), enllac('compte', ctx.jo.nom.match(/^\S{3,}|^\S+ \S+|^.+/)[0], ['compte']))));      // «Marta», però «M. Carme»
}

// ---------- Rutes ----------
function ves(desti) { if (location.hash.slice(1) === desti) mostra(); else location.hash = desti; }

const errorDeXarxa = (e) => buida(arrel, h('h1', { tabindex: '-1' }, 'No s\'ha pogut obrir'), h('p', {}, e.message),
  h('p', {}, h('button', { type: 'button', class: 'principal', onclick: mostra }, 'Torna-ho a provar')));

// En tornar enrere, la pàgina s'obre allà on era. La posició es guarda a cada entrada de l'historial mentre es llegeix
let quiet;
history.scrollRestoration = 'manual';
window.addEventListener('scroll', () => { clearTimeout(quiet); quiet = setTimeout(() => history.replaceState({ y: window.scrollY }, ''), 100); }, { passive: true });

async function mostra() {
  const meu = ++torn, on = history.state?.y || 0;
  clearTimeout(quiet);
  desfes?.(); desfes = null;
  const [ruta, detall] = location.hash.slice(1).split('/');
  if (ruta === 'contrasenya' || recupera) {
    ctx.jo = null; pintaBarra(); document.title = 'Tria la contrasenya';
    contrasenyaNova(arrel, ruta === 'contrasenya' ? detall : null, { fet: async () => {
      recupera = false; history.replaceState(null, '', dades.adreca());
      avisa('Contrasenya desada. A partir d\'ara pots entrar amb el correu i aquesta contrasenya.');
      sessio = (await dades.sb.auth.getSession()).data.session; obre();
    } });
    return;
  }
  if (!ctx.jo) return;
  const id = Number(detall);
  const [titol, vista] = ruta === 'p' && id ? ['Problema', () => problema(arrel, id, ctx)]
    : ruta === 'edita' && id ? ['Edita el problema', () => editor(arrel, id, ctx)]
    : ruta === 'nou' ? ['Problema nou', () => editor(arrel, null, ctx)]
    : ruta === 'compte' ? ['El teu compte', () => compte(arrel, ctx)]
    : ruta === 'docents' && ctx.jo.rol === 'admin' ? ['Docents', () => docents(arrel, ctx)]
    : ruta === 'paperera' ? ['Paperera', () => llista(arrel, ctx, true)]
    : ['Problemes', () => llista(arrel, ctx, false)];
  pintaBarra(); document.title = `${titol} · Fòrum de problemes`;
  const espera = setTimeout(() => buida(arrel, h('p', { class: 'espera' }, 'Obrint…')), 400);   // només si triga
  let neteja;
  try { neteja = await vista(); } catch (e) { clearTimeout(espera); if (meu === torn) errorDeXarxa(e); return; }
  clearTimeout(espera);
  if (meu !== torn) { neteja?.(); return; }                              // mentrestant s'ha anat a una altra banda
  desfes = neteja || null;
  if (mostrat) arrel.querySelector('h1')?.focus({ preventScroll: true });
  mostrat = true; window.scrollTo(0, on);
}

// ---------- Sessió ----------
async function carregaPersones() {
  ctx.persones = new Map((await dades.persones()).map((p) => [p.id, p]));
  ctx.jo = ctx.persones.get(sessio.user.id) || null; posaPas(pasDe(sessio.user.id));
  pintaBarra();
}

async function obre(avis) {
  if (!sessio) {
    torn++; desfes?.(); desfes = null; ctx.jo = null; pintaBarra(); document.title = 'Fòrum de problemes';
    const meu = torn, p = await portes;
    if (meu === torn && !sessio) entrada(arrel, { avis, portes: p });
    return;
  }
  try { await carregaPersones(); } catch (e) { errorDeXarxa(e); arrel.querySelector('button').onclick = () => obre(); return; }
  if (!ctx.jo || !ctx.jo.actiu) {
    ctx.jo = null; pintaBarra();
    buida(arrel, h('h1', { tabindex: '-1' }, 'El teu accés està aturat'), h('p', {}, 'Parla amb l\'administració del fòrum perquè te\'l torni a obrir.'),
      h('p', {}, h('button', { type: 'button', class: 'secundari', onclick: surt }, 'Surt')));
    return;
  }
  mostra(); avisaAltesObertes();
}

async function surt() {
  sortint = true;
  try { await dades.surt(); } finally { sortint = false; }
  esborraTots(); posaPas(0); sessio = null; history.replaceState(null, '', dades.adreca()); obre();
}

// Si a Supabase no s'han tancat les altes, qualsevol es pot registrar i llegir-ho tot: cal que qui administra ho vegi
async function avisaAltesObertes() {
  if (ctx.jo?.rol !== 'admin' || document.getElementById('altes') || !(await portes)?.altesObertes) return;
  document.body.prepend(h('div', { id: 'altes', class: 'franja mal', role: 'alert' },
    'Ara mateix qualsevol es pot donar d\'alta al fòrum. A Supabase, a «Authentication», «Sign In / Providers», desactiva «Allow new users to sign up» i recarrega la pàgina.'));
}

// Google i els enllaços del correu tornen l'error a l'adreça: s'ensenya i es treu d'allà
function errorDeLAdreca() {
  const p = new URLSearchParams(location.search), f = new URLSearchParams(location.hash.slice(1));
  const codi = p.get('error_code') || f.get('error_code'), text = p.get('error_description') || f.get('error_description') || p.get('error') || f.get('error');
  if (!codi && !text) return null;
  history.replaceState(null, '', dades.adreca());
  if (/access_denied/.test(p.get('error') || f.get('error') || '') && !codi) return 'No has acabat d\'entrar amb Google. Torna-ho a provar.';
  return dades.explica({ code: codi === 'unexpected_failure' ? '' : codi, message: text });
}

// ---------- Versió nova ----------
async function miraVersio() {
  if (document.hidden) return;
  try {
    const n = Number((await (await fetch('js/versio.js', { cache: 'no-store' })).text()).match(/VERSIO = (\d+)/)?.[1]);
    if (n > VERSIO && !document.getElementById('versio-nova')) {
      document.body.prepend(h('div', { id: 'versio-nova', class: 'franja', role: 'status' }, 'Hi ha una versió nova del fòrum. ',
        h('button', { type: 'button', onclick: () => location.reload() }, 'Actualitza')));
    }
  } catch { /* sense connexió: ja es tornarà a mirar */ }
}

async function engega() {
  if (!dades.configurat) {
    buida(arrel, dades.clauSecreta
      ? [h('h1', {}, 'La clau de js/config.js és la secreta'), h('p', {}, 'Tothom la pot veure. Esborra-la ara mateix a Supabase, a «Settings», «API Keys», i posa a ', h('code', {}, 'js/config.js'), ' la que comença per ', h('code', {}, 'sb_publishable_'), '.')]
      : [h('h1', {}, 'Falta connectar la base de dades'), h('p', {}, 'Escriu l\'adreça i la clau pública del projecte de Supabase a ', h('code', {}, 'js/config.js'), '.')]);
    return;
  }
  const avis = errorDeLAdreca();
  // setTimeout: dins d'aquest avís no es pot tornar a cridar Supabase, es quedaria esperant-se a si mateix.
  // En obrir la pàgina, INITIAL_SESSION arriba sempre i arriba l'últim: abans hi pot haver un TOKEN_REFRESHED (si la sessió
  // guardada havia caducat) o un SIGNED_IN (si es torna de Google). Fins aleshores només es guarda la sessió.
  let engegat = false;
  dades.sb.auth.onAuthStateChange((que, s) => {
    const abans = sessio?.user.id; sessio = s;
    if (que === 'PASSWORD_RECOVERY') { recupera = true; setTimeout(mostra); }
    else if (que === 'INITIAL_SESSION') { engegat = true; if (!recupera) setTimeout(() => (location.hash.startsWith('#contrasenya') ? mostra() : obre(avis))); }
    else if (!engegat || recupera || location.hash.startsWith('#contrasenya')) return;
    else if (que === 'SIGNED_OUT') { if (abans && !sortint) setTimeout(() => obre('La sessió s\'ha tancat. Torna a entrar: el que escrivies s\'ha desat.')); }
    else if (s && s.user.id !== abans) setTimeout(obre);
  });
  if (location.hash.startsWith('#contrasenya')) mostra();
  window.addEventListener('hashchange', mostra);
  document.addEventListener('visibilitychange', miraVersio);
  setInterval(miraVersio, 15 * 60000);
}
document.querySelector('.salta').addEventListener('click', (e) => { e.preventDefault(); (arrel.querySelector('h1') || arrel).focus(); });
engega();
