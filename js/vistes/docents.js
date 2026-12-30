// Només per a l'administració: qui hi ha registrat, qui encara no ha entrat i què pot fer cadascú.
import { h, buida } from '../dom.js';
import { quan, sencera } from '../temps.js';
import { URL_SUPABASE } from '../config.js';
import * as dades from '../dades.js';

export async function docents(arrel, ctx) {
  let ll = await dades.llistaDocents();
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
      h('li', {}, 'Escriu-hi el correu d\'aquesta persona. Rebrà un missatge amb l\'enllaç per triar la contrasenya, i també podrà entrar amb Google.')),
    h('p', { class: 'ajuda' }, 'Si l\'enllaç li caduca, en pot demanar un altre a la pàgina d\'entrada, amb «És el primer cop o he oblidat la contrasenya».'));
  pinta();
  return null;
}
