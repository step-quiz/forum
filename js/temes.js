// Les etiquetes de tema: els sis sentits del currículum (decrets 175/2022 i 171/2022) i una llista curta de temes, cadascun amb els
// sentits on el posa el currículum i les paraules amb què algú el pot buscar. Per afegir-ne un, n'hi ha prou amb una línia. Els noms, sense comes:
// a la base de dades, els temes d'un problema es desen en un sol text, separats per comes.
export const pla = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const separa = (text) => String(text || '').split(',').map((x) => x.trim()).filter(Boolean);
export const ajunta = (llista) => llista.join(', ');

const [N, M, E, A, S, O] = ['Sentit numèric', 'Sentit de la mesura', 'Sentit espacial', 'Sentit algebraic', 'Sentit estocàstic', 'Sentit socioemocional'];
export const SENTITS = [N, M, E, A, S, O];
const DELS_SENTITS = { [N]: 'nombres aritmètica càlcul', [M]: 'mesurar magnituds', [E]: 'geometria', [A]: 'àlgebra', [S]: 'atzar dades', [O]: 'emocions cooperació equip error perseverança' };
export const TEMES = [
  ['Combinatòria', [N], 'comptar comptatge permutacions variacions combinacions diagrama arbre factorial newton tartaglia'],
  ['Divisibilitat', [N], 'nombres divisors múltiples primers mcd mcm factoritzar residus congruències'],
  ['Nombres enters', [N], 'naturals negatius operacions combinades'],
  ['Fraccions i decimals', [N], 'racionals periòdics'],
  ['Nombres reals', [N], 'irracionals pi recta numèrica intervals valor absolut'],
  ['Potències i arrels', [N], 'exponents radicals notació científica'],
  ['Proporcionalitat', [N], 'regla de tres directa inversa escales repartiments velocitat'],
  ['Percentatges i finances', [N], 'tant per cent descomptes iva interès préstecs financera'],
  ['Nombres complexos', [N], 'imaginaris'],
  ['Unitats de mesura', [M], 'metre mètric magnituds conversió estimació temps'],
  ['Perímetres i àrees', [M, E], 'àrea superfície'],
  ['Cossos i volums', [M, E], 'prisma piràmide cilindre con esfera cub poliedre capacitat'],
  ['Teorema de Pitàgores', [M, E], 'hipotenusa catet triangle rectangle'],
  ['Teorema de Tales', [M, E], 'paral·leles segments proporcionals'],
  ['Trigonometria', [M], 'sinus cosinus tangent raons trigonomètriques radians'],
  ['Límits i continuïtat', [M], 'asímptotes bolzano anàlisi'],
  ['Derivades', [M], 'derivar recta tangent taxa de variació creixement anàlisi'],
  ['Optimització', [M], 'màxim mínim'],
  ['Integrals', [M], 'primitives integrar àrea sota la corba anàlisi'],
  ['Angles', [E], 'bisectriu graus inscrit'],
  ['Triangles', [E], 'baricentre circumcentre incentre isòsceles equilàter congruència'],
  ['Polígons', [E], 'quadrat rectangle rombe quadrilàters pentàgon hexàgon diagonals'],
  ['Circumferència i cercle', [E], 'radi diàmetre arc sector corda'],
  ['Semblança', [E], 'figures semblants escala raó homotècia'],
  ['Simetries i moviments', [E], 'girs translacions isometries transformacions mosaics'],
  ['Geometria analítica', [E], 'coordenades cartesianes punts recta pendent distància'],
  ['Vectors', [E, N], 'producte escalar'],
  ['Geometria a l\'espai', [E], 'plans producte vectorial mixt tres dimensions 3d'],
  ['Llocs geomètrics i còniques', [E], 'el·lipse paràbola hipèrbola mediatriu'],
  ['Grafs', [E], 'xarxes camins euler vèrtexs arestes'],
  ['Successions i patrons', [A], 'progressions aritmètica geomètrica fibonacci terme general recurrència sèries'],
  ['Expressions algebraiques', [A], 'llenguatge algebraic monomis identitats notables simplificar'],
  ['Polinomis', [A], 'ruffini factoritzar arrels residu'],
  ['Equacions', [A], 'primer grau segon grau biquadrades diofàntiques incògnita'],
  ['Sistemes d\'equacions', [A], 'gauss cramer rouché substitució reducció igualació'],
  ['Inequacions', [A], 'desigualtats programació lineal'],
  ['Funcions', [A], 'gràfiques domini recorregut lineal afí quadràtica racional a trossos composició'],
  ['Exponencials i logaritmes', [A], 'exponencial logaritme creixement'],
  ['Matrius i determinants', [A], 'rang inversa sarrus'],
  ['Algorismes i programació', [A], 'pensament computacional scratch python codi'],
  ['Lògica', [A], 'raonament mentiders estratègia jocs endevinalla'],
  ['Estadística', [S], 'mitjana mediana moda desviació variància gràfics quartils taules'],
  ['Regressió i correlació', [S], 'bidimensional núvol de punts'],
  ['Probabilitat', [S], 'laplace daus cartes urna'],
  ['Probabilitat condicionada', [S], 'bayes independència contingència'],
  ['Binomial i normal', [S], 'distribucions campana gauss variable aleatòria'],
  ['Mostreig i inferència', [S], 'mostra enquesta interval de confiança contrast'],
];
const DE = new Map(TEMES.map(([nom, sentits]) => [nom, sentits]));
export const sentitsDe = (tema) => (SENTITS.includes(tema) ? [tema] : DE.get(tema) || []);

// ---------- Cercar ----------
const BUIDES = new Set(['de', 'del', 'dels', 'd', 'la', 'el', 'l', 'els', 'les', 'i', 'a', 'al', 't', 'teorema', 'sentit', 'tema', 'problema', 'problemes']);
const paraules = (s) => pla(s).replace(/·/g, '').split(/[^a-z0-9]+/).filter(Boolean);
const INDEX = new Map();
const index = (nom, altres) => { if (!INDEX.has(nom)) INDEX.set(nom, { nom: paraules(nom), altres: paraules(altres) }); return INDEX.get(nom); };

// Quantes lletres cal canviar perquè `a` sigui el començament de `b` (dues de girades compten com una)
function errades(a, b) {
  let abans = [], fila = [...Array(b.length + 1).keys()], mes;
  for (let i = 1; i <= a.length; i++) {
    mes = [i];
    for (let j = 1; j <= b.length; j++) {
      mes[j] = Math.min(fila[j] + 1, mes[j - 1] + 1, fila[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) mes[j] = Math.min(mes[j], abans[j - 2] + 1);
    }
    abans = fila; fila = mes;
  }
  return Math.min(...fila);
}
// 0, no s'assemblen; com més alt, més. Primer el nom, després les altres paraules i, al final, amb alguna errada
function semblen(p, w, altres) {
  if (w.some((x) => x === p)) return 6;
  if (w.some((x) => x.startsWith(p))) return 5;
  if (altres.some((x) => x === p)) return w[0] === 'sentit' ? 6 : 5;
  if (altres.some((x) => x.startsWith(p))) return 3;
  const marge = p.length < 4 ? 0 : p.length < 7 ? 1 : 2;
  if (!marge) return 0;
  return w.some((x) => errades(p, x) <= marge) ? 2 : altres.some((x) => errades(p, x) <= marge) ? 1 : 0;
}
// Els temes que s'assemblen al que s'ha escrit, del que més al que menys. `mes`: etiquetes que ja fa servir el fòrum i no són a la llista
export function cerca(text, mes = []) {
  const totes = paraules(text), utils = totes.filter((x) => !BUIDES.has(x)), q = utils.length ? utils : totes;
  if (!q.length) return [];
  const candidats = [...SENTITS.map((s) => [s, DELS_SENTITS[s]]), ...TEMES.map(([nom, , altres]) => [nom, altres]), ...mes.filter((x) => !SENTITS.includes(x) && !DE.has(x)).map((x) => [x, ''])];
  return candidats.map(([nom, altres], i) => {
    const w = index(nom, altres), punts = q.map((p) => semblen(p, w.nom, w.altres));
    return { nom, i, punts: Math.min(...punts) && punts.reduce((a, b) => a + b, 0) / q.length };
  }).filter((x) => x.punts).sort((a, b) => b.punts - a.punts || a.i - b.i).map((x) => x.nom).slice(0, 7);
}
// El nom que ja existeix i que, escrit d'una altra manera, és el mateix: «equacions» → «Equacions»
export const igual = (text, mes = []) => [...SENTITS, ...DE.keys(), ...mes].find((x) => paraules(x).join(' ') === paraules(text).join(' '));

// ---------- Cursos ----------
export const ETAPES = { ESO: ['1r ESO', '2n ESO', '3r ESO', '4t ESO'], Batxillerat: ['1r Batx', '2n Batx'] };
export const CURSOS = Object.entries(ETAPES).flatMap(([etapa, cursos]) => [etapa, ...cursos]);
const etapaDe = (c) => Object.keys(ETAPES).find((e) => ETAPES[e].includes(c));
// Un problema d'«ESO» val per a tots els seus cursos, i en buscar «ESO» surten els de qualsevol curs d'ESO
export const vaBe = (cursos, busco) => cursos.includes(busco) || cursos.includes(etapaDe(busco)) || (ETAPES[busco] || []).some((c) => cursos.includes(c));
// En triar una etapa se'n van els seus cursos, i en triar un curs, la seva etapa
export function triaCurs(cursos, c, si) {
  const treu = !si ? [c] : ETAPES[c] || [etapaDe(c)], queden = new Set(cursos.filter((x) => !treu.includes(x)));
  if (si) queden.add(c);
  return CURSOS.filter((x) => queden.has(x));
}
