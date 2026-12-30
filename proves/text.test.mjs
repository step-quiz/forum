// Proves del text dels problemes i dels comentaris. S'executen amb: node --test proves/text.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { analitza, teFormat, senseFormules, perKatex } from '../js/text.js';
import { quan } from '../js/temps.js';
import { SENTITS, TEMES, CURSOS, cerca, igual, separa, ajunta, sentitsDe, triaCurs, vaBe } from '../js/temes.js';

// Una escriptura curta del resultat: «[f x]» fórmula, «[F x]» centrada, «[b x]» negreta, «[i x]» cursiva, «[c x]» codi, «[u x]» enllaç
const curt = (ns) => ns.map((n) => n.t === 'text' ? n.v : n.t === 'formula' ? `${n.abans || ''}[${n.gran ? 'F' : 'f'} ${n.v}]${n.despres || ''}`
  : n.t === 'codi' ? `[c ${n.v}]` : n.t === 'enllac' ? `[u ${n.v}]` : `[${n.t === 'negreta' ? 'b' : 'i'} ${curt(n.fills)}]`).join('');
const una = (t) => { const b = analitza(t); assert.equal(b.length, 1, JSON.stringify(b)); assert.equal(b[0].t, 'paragraf'); return b[0].linies.map(curt).join(' / '); };

test('fórmules', () => {
  assert.equal(una('Si $x$ és $x^2+1$.'), 'Si [f x] és [f x^2+1].');
  assert.equal(una('$$a+b$$'), '[F a+b]');
  assert.equal(una('Amb \\(x\\) i \\[y\\]'), 'Amb [f x] i [F y]');
  assert.equal(una('$a \\$ b$'), '[f a \\$ b]');
  assert.equal(una('$$\nx_1\n+ y\n$$'), '[F x_1\n+ y]');
});
test('la coma decimal no porta espai; la d\'una llista, sí', () => {
  assert.equal(perKatex('2,5+1.299,75'), '2{,}5+1.299{,}75'); assert.equal(perKatex('(2, 5), f(x,y), x_1,x_2'), '(2, 5), f(x,y), x_1,x_2');
});
test('un dòlar que no obre cap fórmula es queda com és', () => {
  assert.equal(una('Val 5 $ i 3 $ més'), 'Val 5 $ i 3 $ més');
  assert.equal(una('Costa 5$ o 10$'), 'Costa 5$ o 10$');
  assert.equal(una('Costa \\$5'), 'Costa $5');
  assert.equal(analitza('un $a solt\n\ni un altre$ més avall').length, 2);
  assert.equal(una('$'), '$');
});
test('negreta, cursiva i codi', () => {
  assert.equal(una('que siguin **positius**?'), 'que siguin [b positius]?');
  assert.equal(una('**dues paraules** i *una altra*, *i* *una*'), '[b dues paraules] i [i una altra], [i i] [i una]');
  assert.equal(una('**amb $x$ a dins**'), '[b amb [f x] a dins]');
  assert.equal(una('2*3*4 i 2 * 3 * 4 i a**b'), '2*3*4 i 2 * 3 * 4 i a**b');
  assert.equal(una('`a*b*c $x$`'), '[c a*b*c $x$]');
  assert.equal(una('$a*b*c$ i $d*e$'), '[f a*b*c] i [f d*e]');
});
test('enllaços, sense la puntuació del final', () => {
  assert.equal(una('Mira https://a.cat/b?c=1, i (https://d.cat/e).'), 'Mira [u https://a.cat/b?c=1], i ([u https://d.cat/e]).');
  assert.equal(una('javascript:alert(1) i ftp://x.cat'), 'javascript:alert(1) i ftp://x.cat');
});
test('la puntuació que toca una fórmula hi queda enganxada', () => {
  const [{ linies: [l] }] = analitza('Si ($x$), i «$y$»… però $z$ no');
  assert.deepEqual(l.filter((n) => n.t === 'formula').map((n) => [n.abans, n.despres]), [['(', '),'], ['«', '»…'], ['', '']]);
});
test('paràgrafs, línies i llistes', () => {
  assert.equal(una('una\ndues'), 'una / dues');
  assert.deepEqual(analitza('u\n\n\ndos\r\n\r\ntres').map((b) => b.t), ['paragraf', 'paragraf', 'paragraf']);
  const b = analitza('Tria:\n- una\n- dues\n3) tres\n4) quatre\nfi');
  assert.deepEqual(b.map((x) => [x.t, x.items?.length ?? x.linies.length, x.inici]), [['paragraf', 1, undefined], ['llista', 2, 1], ['numerada', 2, 3], ['paragraf', 1, undefined]]);
  assert.equal(una('-3 és negatiu'), '-3 és negatiu');
  assert.equal(una('2027. Any nou'), '2027. Any nou');
  assert.deepEqual(analitza(''), []); assert.deepEqual(analitza(null), []);
});
test('un títol és una sola línia, sense llistes', () => {
  assert.equal(curt(analitza('1. Zeros de $100!$\n  al final', true)), '1. Zeros de [f 100!] al final');
  assert.equal(senseFormules('Zeros de $100!$'), 'Zeros de 100!');
});
test('només es previsualitza el que es veurà diferent', () => {
  assert.equal(teFormat('Bona idea.\nSí'), false); assert.equal(teFormat('Si $x$'), true); assert.equal(teFormat('- a'), true);
});
test('imatges', () => {
  const I = '[imatge:abcdefghijk2]', im = (n) => [n.t, n.v, n.mida].join(' ').trim(), b = analitza(`Mira:\n${I}\nQuè val $x$?`);
  assert.deepEqual(b.map((x) => x.t), ['paragraf', 'figura', 'paragraf']); assert.equal(im(b[1].linies[0][0]), 'imatge abcdefghijk2');
  assert.deepEqual(analitza('[imatge:abcdefghijk2 petita] [imatge:abcdefghijk3 gran]')[0].linies[0].filter((n) => n.t === 'imatge').map(im), ['imatge abcdefghijk2 petita', 'imatge abcdefghijk3 gran']);
  assert.equal(analitza(`- ${I} al costat`)[0].t, 'llista'); assert.equal(teFormat(I), true);
  for (const dolenta of ['[imatge:abc]', '[imatge:abcdefghijk2 enorme]', '[imatge:../../secret]', '[imatge:ABCDEFGHIJK2]']) assert.equal(teFormat(dolenta), false, dolenta);
});
test('un text molt llarg i ple de signes no encalla la pàgina', () => {
  const t0 = performance.now();
  for (const s of ['$', '*', '**', '$a ', '`', '\\(', '[', '- ', '\n', '(', 'a$', '\\', '[imatge:', '[imatge:abcdefghijk2]', '[imatge:abcdefghijk2] x']) analitza(s.repeat(8000 / s.length));
  assert.ok(performance.now() - t0 < 1500, `${performance.now() - t0} ms`);
});
test('les dates es diuen com les diria una persona', () => {
  const ara = new Date(2026, 11, 30, 18, 0), a = (...x) => quan(new Date(...x).toISOString(), ara);
  assert.equal(a(2026, 11, 30, 17, 59, 30), 'ara mateix'); assert.equal(a(2026, 11, 30, 17, 59), 'fa 1 minut'); assert.equal(a(2026, 11, 30, 17, 1), 'fa 59 minuts');
  assert.match(a(2026, 11, 30, 9, 5), /^avui a les 9:05$/); assert.match(a(2026, 11, 29, 13, 5), /^ahir a les 13:05$/); assert.match(a(2026, 11, 30, 1, 5), /^avui a la 1:05$/);
  assert.match(a(2026, 11, 1, 9, 5), /^1 de des/); assert.match(a(2025, 5, 1, 9, 5), /2025$/);
});

test('el cercador de temes entén començaments, sinònims i errades', () => {
  const primer = { Pit: 'Teorema de Pitàgores', 't-pitàgores': 'Teorema de Pitàgores', Pitagoras: 'Teorema de Pitàgores', 'teorema pitagores': 'Teorema de Pitàgores', ptiagores: 'Teorema de Pitàgores', hipotenusa: 'Teorema de Pitàgores',
    trigo: 'Trigonometria', cosinus: 'Trigonometria', mcm: 'Divisibilitat', 'nombres primers': 'Divisibilitat', equacio: 'Equacions', sistema: "Sistemes d'equacions", 'equacions de segon grau': 'Equacions', geometria: 'Sentit espacial', con: 'Cossos i volums',
    area: 'Perímetres i àrees', daus: 'Probabilitat', bayes: 'Probabilitat condicionada', 'sentit num': 'Sentit numèric', algebraic: 'Sentit algebraic', Fibonacci: 'Successions i patrons', 'regla de tres': 'Proporcionalitat', ellipse: 'Llocs geomètrics i còniques', 'el·lipse': 'Llocs geomètrics i còniques', derivada: 'Derivades', integrar: 'Integrals' };
  for (const [q, t] of Object.entries(primer)) assert.equal(cerca(q)[0], t, `${q} → ${cerca(q)}`);
  assert.ok(cerca('geometria').includes('Sentit espacial')); assert.ok(cerca('àlgebra').includes('Sentit algebraic'));
  assert.deepEqual(cerca('xyzw'), []); assert.deepEqual(cerca('  '), []); assert.deepEqual(cerca('cangur', ['Problemes Cangur']), ['Problemes Cangur']);
  assert.equal(igual('EQUACIONS'), 'Equacions'); assert.equal(igual('pit'), undefined);
});
test('la llista de temes és curta i ben feta', () => {
  assert.equal(SENTITS.length, 6); assert.ok(TEMES.length <= 50); assert.equal(new Set(TEMES.map((t) => t[0])).size, TEMES.length);
  for (const [nom, sentits] of TEMES) { assert.ok(nom.length <= 40 && !nom.includes(','), nom); assert.ok(sentits.length && sentits.every((s) => SENTITS.includes(s)), nom); assert.equal(cerca(nom)[0], nom); assert.deepEqual(separa(ajunta([nom, 'x'])), [nom, 'x']); }
  assert.deepEqual(sentitsDe('Teorema de Pitàgores'), ['Sentit de la mesura', 'Sentit espacial']); assert.deepEqual(sentitsDe('inventat'), []);
});
test('cursos i etapes', () => {
  assert.deepEqual(triaCurs(['3r ESO'], '2n ESO', true), ['2n ESO', '3r ESO']); assert.deepEqual(triaCurs(['2n ESO', '3r ESO', '1r Batx'], 'ESO', true), ['ESO', '1r Batx']);
  assert.deepEqual(triaCurs(['ESO', 'Batxillerat'], '4t ESO', true), ['4t ESO', 'Batxillerat']); assert.deepEqual(triaCurs(['ESO'], 'ESO', false), []); assert.equal(CURSOS.length, 8);
  assert.ok(vaBe(['ESO'], '2n ESO')); assert.ok(vaBe(['2n ESO'], 'ESO')); assert.ok(!vaBe(['ESO'], '1r Batx')); assert.ok(!vaBe([], 'ESO')); assert.ok(!vaBe(['2n ESO'], '3r ESO'));
});
