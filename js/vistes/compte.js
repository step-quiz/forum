// El nom, la contrasenya i sortir.
import { h, buida, camp } from '../dom.js';
import { mostra } from './entrada.js';
import * as dades from '../dades.js';
import { pasDe, desaPas } from '../lletra.js';

export async function compte(arrel, ctx) {
  const nom = h('input', { type: 'text', maxlength: '80', autocomplete: 'name', value: ctx.jo.nom });
  const clau = h('input', { type: 'password', autocomplete: 'new-password', minlength: '8' });
  const envia = (fes) => async (e) => {
    e.preventDefault(); const b = e.target.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true;
    try { await fes(); } catch (err) { ctx.avisa(err.message, { mal: true }); }
    b.disabled = false;
  };
  const { data } = await dades.sb.auth.getSession();
  const MIDES = [[-1, 'Més petita'], [0, 'Normal'], [1, 'Més gran']], pas = pasDe(ctx.jo.id);
  const mides = h('fieldset', { class: 'camp' }, h('legend', {}, 'Mida de la lletra'), h('div', { class: 'tries' }, MIDES.map(([n, nom_]) => {
    const r = h('input', { type: 'radio', name: 'lletra', value: String(n), checked: n === pas, onchange: () => { desaPas(ctx.jo.id, n); marca(); },
      onfocus: () => r.parentNode.classList.toggle('focus', r.matches(':focus-visible')), onblur: () => r.parentNode.classList.remove('focus') });
    return h('label', { class: n === pas ? 'si' : null }, r, nom_);
  })), h('p', { class: 'ajuda' }, 'Es desa sola, i només val per a tu i en aquest navegador.'));
  const marca = () => { for (const l of mides.querySelectorAll('label')) l.classList.toggle('si', l.firstChild.checked); };
  buida(arrel, h('div', { class: 'estret' }, h('h1', { tabindex: '-1' }, 'El teu compte'),
    h('p', {}, `Hi entres amb ${data.session?.user.email || 'el teu correu'}.`),
    h('form', { onsubmit: envia(async () => {
      if (!nom.value.trim()) { nom.focus(); throw new Error('Escriu el teu nom.'); }
      await dades.posaNom(nom.value); await ctx.carregaPersones(); ctx.avisa('Nom desat.');
    }) }, camp('Nom', nom, 'Així et veuran els altres docents.'), h('button', { type: 'submit', class: 'principal' }, 'Desa el nom')),
    h('h2', {}, 'Lectura'), mides,
    h('h2', {}, 'Contrasenya'),
    h('form', { onsubmit: envia(async () => {
      if (clau.value.length < 8) { clau.focus(); throw new Error('La contrasenya ha de tenir com a mínim 8 caràcters.'); }
      await dades.posaContrasenya(clau.value); clau.value = ''; ctx.avisa('Contrasenya desada.');
    }) }, h('input', { type: 'text', autocomplete: 'username', value: data.session?.user.email || '', hidden: true, readonly: true }),
      camp('Contrasenya nova', clau, 'Com a mínim, 8 caràcters. Si entres sempre amb Google, no te\'n cal cap.'), mostra(clau),
      h('button', { type: 'submit', class: 'principal' }, 'Desa la contrasenya')),
    h('h2', {}, 'Sortir'), h('p', {}, 'Si l\'ordinador no és teu, surt quan acabis. El que tinguis a mig escriure s\'esborra d\'aquest navegador.'),
    h('p', {}, h('button', { type: 'button', class: 'secundari', onclick: ctx.surt }, 'Surt'))));
  return null;
}
