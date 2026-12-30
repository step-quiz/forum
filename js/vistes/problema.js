// Un problema i els seus comentaris.
import { h, buida, creix } from '../dom.js';
import { posaText, posaTitol, senseFormules, teFormat } from '../text.js';
import { quan, sencera } from '../temps.js';
import * as dades from '../dades.js';
import * as esborranys from '../esborranys.js';
import { ambImatges, acabades } from '../imatges.js';
import { ordre } from './llista.js';
import { separa } from '../temes.js';

export async function problema(arrel, id, ctx) {
  let [p, ll, ia, visites, tots] = await Promise.all([dades.problema(id), dades.comentaris(id), dades.estatIa(), dades.visites(), ordre.includes(id) ? null : dades.llistaProblemes()]);
  // «Nou»: el que han escrit els altres d'ençà que vaig obrir el problema per darrer cop. Es mira en entrar-hi, i no canvia mentre es llegeix
  const vist = visites?.has(id) ? Date.parse(visites.get(id)) : 0, nouPerAMi = (m) => !!visites && m.autor_id !== ctx.jo.id && Date.parse(m.creat) > vist;
  if (!p) {
    buida(arrel, h('h1', { tabindex: '-1' }, 'Aquest problema no existeix'), h('p', {}, h('a', { href: '#' }, 'Torna als problemes')));
    return null;
  }
  const admin = ctx.jo.rol === 'admin';

  // ---------- La fitxa ----------
  const titol = h('h1', { tabindex: '-1' }), enunciat = h('div', { class: 'enunciat' }), plecs = h('div', {});
  const etiquetes = h('p', { class: 'etiquetes' }), mostres = h('p', { class: 'mostres' }), peu = h('p', { class: 'accions peu-fitxa' }), avisTret = h('p', { class: 'missatge mal' });
  // La resposta i la resolució no es veuen fins que cadascú les demana
  const oberts = new Set();
  function plec(nom, quin, text) {
    if (!text) return;
    const d = h('div', { class: 'plec', id: quin, hidden: !oberts.has(quin) }, h('h2', {}, nom), h('div', { class: 'enunciat' })); posaText(d.lastChild, text); plecs.append(d);
    const c = h('input', { type: 'checkbox', checked: oberts.has(quin), 'aria-controls': quin, onchange: () => { d.hidden = !c.checked; if (c.checked) oberts.add(quin); else oberts.delete(quin); } });
    mostres.append(h('label', { class: 'casella' }, c, `Mostra la ${nom.toLowerCase()}`));
  }

  function pintaFitxa() {
    posaTitol(titol, p.titol); document.title = `${senseFormules(p.titol)} · Fòrum de problemes`;
    posaText(enunciat, p.enunciat);
    plecs.replaceChildren(); mostres.replaceChildren(); plec('Resposta', 'resposta', p.resposta); plec('Resolució', 'resolucio', p.resolucio);
    buida(etiquetes, separa(p.curs).map((c) => h('span', { class: 'etiqueta curs' }, c)), separa(p.tema).map((t) => h('span', { class: 'etiqueta tema' }, t)),
      h('span', { class: 'text' }, ctx.nom(p.autor_id), ', ', h('span', { class: 'quan', title: sencera(p.creat) }, quan(p.creat)), p.editat && h('span', { class: 'quan', title: sencera(p.editat) }, `, editat ${quan(p.editat)}`)));
    const meu = p.autor_id === ctx.jo.id || admin;
    buida(peu, meu && !p.tret && [h('a', { class: 'boto secundari', href: '#edita/' + id }, 'Edita'), h('button', { type: 'button', class: 'enllac', onclick: () => paperera(true) }, 'Posa a la paperera')],
      meu && p.tret && h('button', { type: 'button', class: 'secundari', onclick: () => paperera(false) }, 'Recupera de la paperera'));
    avisTret.textContent = p.tret ? 'Aquest problema és a la paperera: no surt a la llista i no s\'hi pot comentar.' : '';
    forma.hidden = !!p.tret;
  }
  async function paperera(si) {
    try {
      await dades.posaAPaperera(id, si); await posaAlDia();
      ctx.avisa(si ? 'És a la paperera.' : 'Torna a ser a la llista.', si ? { accio: 'Desfés', fes: () => paperera(false) } : {});
    } catch (e) { ctx.avisa(e.message, { mal: true }); }
  }

  // ---------- Els comentaris ----------
  const llista = h('ol', { class: 'comentaris' }), recompte = h('h2', {}), files = new Map();
  let editant = null;

  function fila(m) {
    const li = h('li', { id: 'c' + m.id, class: m.es_ia && !m.tret ? 'd-ia' : null }), cos = h('div', { class: 'cos' });
    const meu = m.autor_id === ctx.jo.id;
    if (m.tret) { buida(li, h('p', { class: 'tret' }, 'Comentari eliminat')); return li; }
    posaText(cos, m.text);
    const accions = h('span', { class: 'accions' },
      meu && h('button', { type: 'button', class: 'enllac', 'aria-label': 'Edita el teu comentari', onclick: () => edita(m, li) }, 'Edita'),
      (meu || admin) && h('button', { type: 'button', class: 'enllac', 'aria-label': `Elimina el comentari de ${nomDe(m)}`, onclick: () => treu(m) }, 'Elimina'));
    buida(li, h('p', { class: 'qui' }, h('strong', {}, nomDe(m)), m.es_ia && h('span', { class: 'ia' }, 'IA'), nouPerAMi(m) && h('span', { class: 'nou-c' }, 'Nou'),
      h('time', { class: 'quan', datetime: m.creat, title: sencera(m.creat) }, quan(m.creat)), m.editat && h('span', { class: 'quan', title: sencera(m.editat) }, 'editat'), accions), cos);
    return li;
  }
  const nomDe = (m) => (m.es_ia ? 'Maryam' : ctx.nom(m.autor_id));

  // Només es refà la fila que ha canviat: res no es mou mentre algú llegeix, selecciona o edita
  function pintaComentaris() {
    const vius = new Set();
    ll.forEach((m, i) => {
      vius.add(m.id);
      const marca = [m.text, m.tret, m.editat, nomDe(m)].join('\u0000'), vella = files.get(m.id);
      if (!vella || (vella.marca !== marca && editant !== m.id)) {
        const li = fila(m);
        if (vella) vella.li.replaceWith(li); else llista.insertBefore(li, llista.children[i] || null);
        files.set(m.id, { li, marca });
      }
    });
    for (const [k, f] of files) if (!vius.has(k)) { f.li.remove(); files.delete(k); }
    const n = ll.filter((m) => !m.tret).length;
    recompte.textContent = n === 0 ? 'Encara no hi ha comentaris' : n === 1 ? '1 comentari' : `${n} comentaris`;
  }

  function edita(m, li) {
    const area = h('textarea', { maxlength: '4000', rows: '3', 'aria-label': 'El teu comentari', value: m.text });
    const tanca = () => { editant = null; files.get(m.id).marca = ''; posaAlDia().then(() => files.get(m.id)?.li.querySelector('button')?.focus()); };
    const f = h('form', { class: 'escriu', onsubmit: async (e) => {
      e.preventDefault(); await acabades(); if (!area.value.trim()) return area.focus();
      try { if (area.value.trim() !== m.text) await dades.editaComentari(m.id, area.value); tanca(); } catch (err) { ctx.avisa(err.message, { mal: true }); }
    } }, area, ambImatges(area, ctx), h('p', { class: 'accions' }, h('button', { type: 'submit', class: 'principal' }, 'Desa'), h('button', { type: 'button', class: 'secundari', onclick: tanca }, 'Cancel·la')));
    editant = m.id; li.querySelector('.cos').replaceWith(f); li.querySelector('.qui .accions').remove(); creix(area); tecles(area, f, () => { if (area.value === m.text) tanca(); }); area.focus();
  }
  async function treu(m) {
    try {
      await dades.treuComentari(m.id); await posaAlDia();
      ctx.avisa('Comentari eliminat.', { accio: 'Desfés', fes: async () => { try { await dades.recuperaComentari(m.id); await posaAlDia(); } catch (e) { ctx.avisa(e.message, { mal: true }); } } });
    } catch (e) { ctx.avisa(e.message, { mal: true }); }
  }
  function tecles(area, f, cancella) {
    area.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); f.requestSubmit(); }
      if (e.key === 'Escape') cancella?.();
    });
  }

  // ---------- Escriure'n un ----------
  const nomEsborrany = 'p' + id;
  const area = h('textarea', { id: 'comentari', rows: '3', maxlength: '4000', value: esborranys.llegeix(nomEsborrany) || '' });
  const previa = h('div', { class: 'previa', hidden: true }, h('p', { class: 'ajuda' }, 'Es veurà així:'), h('div', {}));
  const envia = h('button', { type: 'submit', class: 'principal' }, 'Envia');
  const forma = h('form', { class: 'escriu', onsubmit: async (e) => {
    e.preventDefault(); if (envia.disabled) return;
    envia.disabled = true; await acabades();
    if (!area.value.trim()) { envia.disabled = false; return area.focus(); }
    try {
      await dades.comenta(id, ctx.jo.id, area.value);
      area.value = ''; esborranys.desa(nomEsborrany, null); escrit(); area.style.height = ''; await posaAlDia(); area.focus();
    } catch (err) { ctx.avisa(err.message, { mal: true }); }
    envia.disabled = false;
  } }, h('label', { for: 'comentari' }, 'El teu comentari'), area, ambImatges(area, ctx), previa,
    h('p', { class: 'accions' }, envia, h('span', { class: 'ajuda' }, 'Les fórmules van entre dòlars: $x^2+1$')),
    ia?.encesa && h('p', { class: 'ajuda' }, 'Cada nit, la Maryam, que és una IA, mira els problemes que tenen alguna cosa nova. Si vols que et contesti, escriu @Maryam. Es pot equivocar.'));
  const escrit = () => { const f = teFormat(area.value); previa.hidden = !f; if (f) posaText(previa.lastChild, area.value); };
  area.addEventListener('input', () => { esborranys.desa(nomEsborrany, area.value); escrit(); });
  creix(area); tecles(area, forma);

  // ---------- Tot junt ----------
  async function posaAlDia() {
    const [nou, comentaris] = await Promise.all([dades.problema(id), dades.comentaris(id)]);
    if (!nou) return;
    if ([...comentaris, nou].some((x) => x.autor_id && !ctx.persones.has(x.autor_id))) await ctx.carregaPersones();     // algú acabat de registrar
    const canvia = nou.versio !== p.versio || nou.tret !== p.tret;
    p = nou; ll = comentaris; if (canvia) pintaFitxa(); pintaComentaris();
    if (!document.hidden) dades.heVist(id);                                  // el que arriba mentre s'està mirant ja no és cap novetat
  }
  // Els veïns són els de la llista tal com s'havia deixat, amb la cerca i els filtres
  const seguits = tots ? tots.map((x) => x.id) : ordre, lloc = seguits.indexOf(id);
  const vei = (n, text) => h('a', lloc >= 0 && seguits[lloc + n] ? { class: 'boto secundari', href: '#p/' + seguits[lloc + n] } : { class: 'boto secundari', 'aria-disabled': 'true' }, text);
  buida(arrel, h('div', { class: 'dalt' }, h('p', {}, h('a', { href: '#' }, 'Tots els problemes')), seguits.length > 1 && h('nav', { class: 'veins', 'aria-label': 'Altres problemes' }, vei(-1, 'Anterior'), vei(1, 'Següent'))),
    h('div', { class: 'dues' }, h('article', {}, titol, etiquetes, avisTret, enunciat, mostres, plecs, peu),
      h('section', { class: 'fil', 'aria-label': 'Comentaris' }, recompte, llista, forma)));
  pintaFitxa(); pintaComentaris(); escrit(); dades.heVist(id);
  const para = dades.escolta([{ table: 'missatges', filter: 'problema_id=eq.' + id }, { table: 'problemes', filter: 'id=eq.' + id }],
    () => posaAlDia().catch(() => {}));
  const rellotge = setInterval(() => { for (const t of llista.querySelectorAll('time')) t.textContent = quan(t.dateTime); }, 60000);
  return () => { para(); clearInterval(rellotge); };
}
