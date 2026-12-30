// Només per a l'administració: qui hi ha registrat, qui encara no ha entrat i què pot fer cadascú.
import { h, buida } from '../dom.js';
import { quan, sencera } from '../temps.js';
import { posaTitol } from '../text.js';
import { URL_SUPABASE } from '../config.js';
import * as dades from '../dades.js';

export async function docents(arrel, ctx) {
  let ll = await dades.llistaDocents();
  const ia = await seccioIa(ctx);
  const cos = h('tbody', {});
  const canvia = async (d, rol, actiu, text) => {
    try { await dades.canviaDocent(d.id, rol, actiu); ctx.avisa(text); await ctx.carregaPersones(); if (ctx.jo?.rol !== 'admin') return ctx.ves(''); ll = await dades.llistaDocents(); }
    catch (e) { ctx.avisa(e.message, { mal: true }); }
    pinta();
  };
  function pinta() {
    buida(cos, ll.map((d) => {
      const rol = h('select', { 'aria-label': `Què pot fer ${d.nom}`, onchange: () => canvia(d, rol.value, d.actiu, `${d.nom}: canvi desat.`) },
        h('option', { value: 'docent' }, 'Docent'), h('option', { value: 'admin' }, 'Administració'));
      rol.value = d.rol;
      return h('tr', { class: d.actiu ? null : 'aturat' }, h('th', { scope: 'row' }, d.nom), h('td', {}, d.correu),
        h('td', { 'data-nom': 'Ha entrat', title: d.darrera_entrada ? sencera(d.darrera_entrada) : null }, d.darrera_entrada ? quan(d.darrera_entrada) : 'Encara no'), h('td', { 'data-nom': 'Què pot fer' }, rol),
        h('td', {}, h('button', { type: 'button', class: 'enllac', onclick: () => canvia(d, d.rol, !d.actiu, d.actiu ? `${d.nom} ja no pot entrar.` : `${d.nom} pot tornar a entrar.`) }, d.actiu ? 'Atura l\'accés' : 'Torna-li l\'accés')));
    }));
  }
  const projecte = URL_SUPABASE.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1] || '_';
  buida(arrel, h('h1', { tabindex: '-1' }, 'Docents'),
    h('div', { class: 'taula' }, h('table', {}, h('thead', {}, h('tr', {}, ['Nom', 'Correu', 'Ha entrat', 'Què pot fer', 'Accés'].map((t) => h('th', { scope: 'col' }, t)))), cos)),
    h('h2', {}, 'Registrar algú'),
    h('ol', {}, h('li', {}, 'Obre la ', h('a', { href: `https://supabase.com/dashboard/project/${projecte}/auth/users`, target: '_blank', rel: 'noopener noreferrer' }, 'llista d\'usuaris de Supabase'), ', clica «Add user» i tria «Send invitation».'),
      h('li', {}, 'Escriu-hi el correu d\'aquesta persona. Rebrà un missatge amb l\'enllaç per triar la contrasenya.')),
    h('p', { class: 'ajuda' }, 'Si l\'enllaç li caduca, en pot demanar un altre a la pàgina d\'entrada, amb «És el primer cop o he oblidat la contrasenya».'), ia);
  pinta();
  return null;
}

// L'interruptor de la IA i el que ha fet darrerament, també quan ha callat
async function seccioIa(ctx) {
  let estat = await dades.estatIa();
  if (!estat) return null;                                                  // la base de dades encara no té la fase 2
  const zona = h('section', { class: 'ia-estat' });
  async function pinta() {
    const fets = await dades.darreresIa();
    buida(zona, h('h2', {}, 'La Maryam, la IA'),
      h('p', {}, estat.encesa ? 'Està engegada. ' : 'Està aturada: no llegeix res ni escriu. ',
        estat.darrera_passada ? `Ha mirat el fòrum per darrer cop ${quan(estat.darrera_passada)}.` : 'Encara no ha mirat mai el fòrum.'),
      h('p', {}, h('button', { type: 'button', class: 'secundari', onclick: async (e) => {
        e.target.disabled = true;
        try { await dades.encenIa(!estat.encesa); estat = await dades.estatIa(); await pinta(); ctx.avisa(estat.encesa ? 'La IA torna a estar engegada.' : 'La IA està aturada.'); }
        catch (err) { ctx.avisa(err.message, { mal: true }); e.target.disabled = false; }
      } }, estat.encesa ? 'Atura la IA' : 'Engega la IA')),
      fets.length > 0 && h('div', { class: 'taula' }, h('table', {}, h('thead', {}, h('tr', {}, ['Problema', 'Quan', 'Què ha fet', 'Per què'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, fets.map((f) => h('tr', {}, h('th', { scope: 'row' }, posaTitol(h('a', { href: '#p/' + f.problema_id }), f.titol)), h('td', { 'data-nom': 'Quan', title: sencera(f.tancada) }, quan(f.tancada)),
          h('td', { 'data-nom': 'Què ha fet' }, f.ha_parlat ? 'Ha comentat' : 'Ha callat'), h('td', { 'data-nom': 'Per què', class: 'llarg' }, f.motiu)))))));
  }
  try { await pinta(); } catch { return null; }
  return zona;
}
