// Escriure un problema nou o editar-ne un.
import { h, buida, camp, creix } from '../dom.js';
import { posaText, posaTitol } from '../text.js';
import * as dades from '../dades.js';
import * as esborranys from '../esborranys.js';
import { ambImatges, acabades } from '../imatges.js';

export async function editor(arrel, id, ctx) {
  const p = id ? await dades.problema(id) : { titol: '', curs: '', tema: '', enunciat: '', resposta: '', resolucio: '', autor_id: ctx.jo.id };
  if (!p || (p.autor_id !== ctx.jo.id && ctx.jo.rol !== 'admin')) {
    buida(arrel, h('h1', { tabindex: '-1' }, p ? 'Aquest problema no és teu' : 'Aquest problema no existeix'),
      h('p', {}, p ? 'Només el pot editar qui l\'ha escrit. Hi pots deixar un comentari.' : ''), h('p', {}, h('a', { href: p ? '#p/' + id : '#' }, 'Torna')));
    return null;
  }
  const nom = id ? 'edita' + id : 'nou', vell = esborranys.llegeix(nom);
  const aprofita = vell && (!id || vell.versio === p.versio);              // un esborrany d'una versió antiga ja no val
  const inicial = aprofita ? { ...p, ...vell } : p;

  const titol = h('input', { type: 'text', maxlength: '150', value: inicial.titol, required: true });
  const curs = h('select', {}, h('option', { value: '' }, 'Sense curs'), dades.CURSOS.map((c) => h('option', { value: c }, c))); curs.value = inicial.curs;
  const temes = h('datalist', { id: 'temes' });
  const tema = h('input', { type: 'text', maxlength: '60', value: inicial.tema, list: 'temes' });
  const area = (valor, max, files) => { const a = h('textarea', { maxlength: String(max), rows: String(files), value: valor }); creix(a); return a; };
  const enunciat = area(inicial.enunciat, 8000, 6), resposta = area(inicial.resposta, 2000, 2), resolucio = area(inicial.resolucio, 8000, 4);
  const camps = { titol, curs, tema, enunciat, resposta, resolucio };
  const valors = () => Object.fromEntries(Object.entries(camps).map(([k, c]) => [k, c.value]));
  dades.llistaProblemes().then((t) => buida(temes, [...new Set(t.map((x) => x.tema).filter(Boolean))].map((x) => h('option', { value: x })))).catch(() => {});

  const vista = { titol: h('h2', {}), enunciat: h('div', { class: 'enunciat' }), resposta: h('div', { class: 'enunciat' }), resolucio: h('div', { class: 'enunciat' }) };
  const capR = h('h3', {}, 'Resposta'), capS = h('h3', {}, 'Resolució');
  function pinta() {
    posaTitol(vista.titol, titol.value || 'Sense títol');
    posaText(vista.enunciat, enunciat.value || 'L\'enunciat es veurà aquí mentre l\'escrius.');
    capR.hidden = vista.resposta.hidden = !resposta.value.trim(); posaText(vista.resposta, resposta.value);
    capS.hidden = vista.resolucio.hidden = !resolucio.value.trim(); posaText(vista.resolucio, resolucio.value);
  }
  let rellotge;
  const canvia = (e) => {
    clearTimeout(rellotge); rellotge = setTimeout(pinta, 120); esborranys.desa(nom, { ...valors(), versio: p.versio });
    if (e.target === falta) { falta = null; buida(avis); }
  };
  for (const c of Object.values(camps)) c.addEventListener('input', canvia);
  // Retorn, en un camp d'una sola línia, passa al següent: no publica res a mitges
  titol.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); curs.focus(); } });
  tema.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); enunciat.focus(); } });

  // Descarta el que s'ha escrit, però es pot desfer
  function descarta(desti) {
    const escrit = valors(), canviat = Object.keys(camps).some((k) => escrit[k] !== (p[k] ?? ''));
    esborranys.desa(nom, null); ctx.ves(desti);
    if (canviat) ctx.avisa('S\'ha descartat el que havies escrit.', { accio: 'Desfés', fes: () => { esborranys.desa(nom, { ...escrit, versio: p.versio }); ctx.ves(id ? 'edita/' + id : 'nou'); } });
  }

  const avis = h('p', { class: 'missatge', role: 'alert' });
  let falta = null;
  const reclama = (camp_, text) => { falta = camp_; camp_.focus(); digues(text); };
  const desa = h('button', { type: 'submit', class: 'principal' }, id ? 'Desa els canvis' : 'Publica el problema');
  const digues = (text, ...mes) => { avis.className = 'missatge mal'; buida(avis, text, mes); };
  const forma = h('form', { class: 'editor', novalidate: true, onsubmit: async (e) => {
    e.preventDefault(); if (desa.disabled) return;
    desa.disabled = true; await acabades(); desa.disabled = false;
    if (!titol.value.trim()) return reclama(titol, 'Posa-hi un títol.');
    if (!enunciat.value.trim()) return reclama(enunciat, 'Escriu l\'enunciat.');
    desa.disabled = true; buida(avis);
    try {
      if (id && !(await dades.desaProblema(id, p.versio, valors()))) {
        digues('Algú ha editat aquest problema mentre hi treballaves, i no s\'ha desat res. El teu text continua aquí. ',
          h('a', { href: dades.adreca() + '#p/' + id, target: '_blank' }, 'Mira la versió nova en una altra pestanya'), ', i copia-hi el que calgui.');
      } else {
        const desti = id || await dades.creaProblema(valors(), ctx.jo.id);
        esborranys.desa(nom, null); ctx.avisa(id ? 'Canvis desats.' : 'Problema publicat.'); ctx.ves('p/' + desti); return;
      }
    } catch (err) { digues(err.message); }
    desa.disabled = false;
  } },
    camp('Títol', titol),
    h('div', { class: 'parella' }, camp('Curs', curs), camp('Tema', tema), temes),
    camp('Enunciat', enunciat, ambImatges(enunciat, ctx), 'Les fórmules van entre dòlars: $x^2+1$, o entre dos dòlars si van centrades en una línia. Una línia en blanc separa paràgrafs.'),
    camp('Resposta', resposta, 'Queda plegada: cadascú l\'obre quan vol.'),
    camp('Resolució', resolucio, ambImatges(resolucio, ctx)),
    h('p', { class: 'accions' }, desa, h('button', { type: 'button', class: 'secundari', onclick: () => descarta(id ? 'p/' + id : '') }, 'Cancel·la')), avis);

  buida(arrel, h('h1', { tabindex: '-1' }, id ? 'Edita el problema' : 'Problema nou'),
    aprofita && Object.keys(camps).some((k) => (vell[k] ?? '') !== (p[k] ?? '')) && h('p', { class: 'missatge be' }, 'Aquí tens el que havies deixat a mitges. ',
      h('button', { type: 'button', class: 'enllac', onclick: () => descarta(id ? 'edita/' + id : 'nou') }, 'Torna a començar')),
    h('div', { class: 'banc' }, forma, h('section', { class: 'vista', 'aria-label': 'Com es veurà' }, h('p', { class: 'ajuda' }, 'Com es veurà'), vista.titol, vista.enunciat, capR, vista.resposta, capS, vista.resolucio)));
  pinta();
  return () => clearTimeout(rellotge);
}
