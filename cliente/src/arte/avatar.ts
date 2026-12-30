import { hexDe, type Avatar } from '../../../compartido/avatares.ts';

/**
 * Personaje de SINTONÍA: un cerebro en capas SVG con sombreado de volumen.
 * Es una función pura que devuelve texto SVG; la usan igual la pantalla y las tarjetas para compartir.
 * Lienzo: 200 x 230. Cabeza centrada en (100, 104). Las clases av-* reciben la animación desde estilos.css.
 */
export type Animo = 'neutral' | 'pensando' | 'escribiendo' | 'confirmado' | 'esperando' | 'dormido' | 'sorprendido' | 'confundido' | 'enojado' | 'coincidencia' | 'victoria';

export function mezcla(hex: string, con: string, t: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = p(hex), b = p(con);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** Contorno lobulado: bultos arriba y a los lados, base más lisa. */
const CONTORNO = (() => {
  const pts: string[] = [];
  const N = 168;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2 - Math.PI / 2;
    const arriba = Math.max(0, Math.min(1, 0.62 - Math.sin(a) * 0.9));
    const bulto = Math.abs(Math.sin(((a + Math.PI / 2) * 13) / 2 + Math.PI / 2)) ** 0.55 * 9 * arriba;
    pts.push(`${(100 + Math.cos(a) * (66 + bulto)).toFixed(1)} ${(105 + Math.sin(a) * (57 + bulto)).toFixed(1)}`);
  }
  return 'M' + pts.join('L') + 'Z';
})();
const PLIEGUES = ['M100 40C96 50 104 56 99 68', 'M82 46C70 48 72 60 82 60C92 61 90 74 80 74', 'M58 58C48 64 52 76 62 74C72 72 72 84 62 87', 'M42 86C38 94 44 102 52 98', 'M118 46C130 48 128 60 118 60C108 61 110 74 120 74', 'M142 58C152 64 148 76 138 74C128 72 128 84 138 87', 'M158 86C162 94 156 102 148 98', 'M42 116C46 122 42 128 47 133', 'M158 116C154 122 158 128 153 133'].join('');

type Pose = [string, number, number];
const BRAZOS: Record<string, [Pose, Pose]> = {
  abajo: [['M40 132Q22 142 24 160', 24, 161], ['M160 132Q178 142 176 160', 176, 161]],
  arriba: [['M40 124Q18 108 20 82', 20, 80], ['M160 124Q182 108 180 82', 180, 80]],
  menton: [['M42 136Q24 148 40 162', 41, 162], ['M158 138Q172 166 128 160', 124, 159]],
  cabeza: [['M40 132Q22 142 24 160', 24, 161], ['M160 128Q190 104 168 66', 166, 63]],
  frente: [['M42 138Q40 172 72 172', 75, 172], ['M158 138Q160 172 128 172', 125, 172]],
  cadera: [['M40 128Q12 144 44 156', 46, 156], ['M160 128Q188 144 156 156', 154, 156]],
};

function ojos(av: Avatar, animo: Animo, c: { oscuro: string; claro: string; medio: string }) {
  const y = 112;
  if (animo === 'dormido') return [73, 127].map((x) => `<path d="M${x - 13} ${y + 2}q13 11 26 0" fill="none" stroke="#241d3f" stroke-width="5" stroke-linecap="round"/>`).join('');
  if (animo === 'coincidencia' || animo === 'victoria') return [73, 127].map((x) => `<path d="M${x - 14} ${y + 5}q14 -19 28 0" fill="none" stroke="#241d3f" stroke-width="6" stroke-linecap="round"/>`).join('');
  const mira: Record<string, [number, number]> = { pensando: [4, -7], escribiendo: [0, 7], esperando: [6, 1], confundido: [-3, -4], sorprendido: [0, 0] };
  const [dx, dy] = mira[animo] ?? [0, 1];
  const grande = av.ojos === 'grandes' ? 1.22 : 1;
  const susto = animo === 'sorprendido' ? 1.14 : 1;
  return `<g class="av-ojos">${[73, 127].map((x, i) => {
    const e = grande * susto * (av.ojos === 'desparejos' ? (i ? 0.8 : 1.18) : 1);
    const rx = 16 * e, ry = 19 * e, p = (animo === 'sorprendido' ? 6 : 9.5) * Math.min(e, 1.1);
    const px = x + dx, py = y + dy;
    const pupila = av.ojos === 'estrellas'
      ? `<path transform="translate(${px} ${py}) scale(${p / 9})" d="M0-11 3-3.5 11-3 5 2.5 7 10.500 0 6-7 10.500-5 2.500-11-3-3-3.500Z" fill="#241d3f"/>`
      : `<circle cx="${px}" cy="${py}" r="${p}" fill="#241d3f"/><circle cx="${px - p * 0.35}" cy="${py - p * 0.4}" r="${p * 0.36}" fill="#fff"/><circle cx="${px + p * 0.4}" cy="${py + p * 0.35}" r="${p * 0.17}" fill="#fff" opacity=".8"/>`;
    const caida = av.ojos === 'dormilones' || animo === 'esperando' ? 0.42 : 0;
    const parpado = caida ? `<path d="M${x - rx - 1.5} ${y - ry * (1 - 2 * caida) + 0}A${rx + 1.5} ${ry + 1.5} 0 0 1 ${x + rx + 1.5} ${y - ry * (1 - 2 * caida)}Z" transform="translate(0 ${-ry * 0.02})" fill="${c.medio}" stroke="${c.oscuro}" stroke-width="1.500"/>` : '';
    const pest = av.ojos === 'pestanas' ? `<path d="M${x + (i ? rx - 3 : 3 - rx)} ${y - ry + 5}l${i ? 8 : -8}-6M${x + (i ? rx - 8 : 8 - rx)} ${y - ry + 1}l${i ? 5 : -5}-8" stroke="#241d3f" stroke-width="3.500" stroke-linecap="round"/>` : '';
    return `<ellipse cx="${x}" cy="${y + 2}" rx="${rx + 1}" ry="${ry + 1}" fill="${c.oscuro}" opacity=".45"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff"/><path d="M${x - rx} ${y}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Q${x} ${y - ry * 0.75} ${x - rx} ${y}Z" fill="#b9b2dd" opacity=".45"/>${pupila}${parpado}${pest}`;
  }).join('')}</g>`;
}
function cejas(animo: Animo, oscuro: string) {
  const t = (d: string) => `<path d="${d}" fill="none" stroke="${mezcla(oscuro, '#1a1433', 0.45)}" stroke-width="5.500" stroke-linecap="round"/>`;
  if (animo === 'enojado') return t('M56 86L84 96M144 86L116 96');
  if (animo === 'confundido') return t('M58 88Q72 82 86 90M114 82Q128 72 142 82');
  if (animo === 'pensando') return t('M60 88Q72 82 85 87M115 85Q128 77 141 84');
  if (animo === 'sorprendido') return t('M60 82Q73 74 85 82M115 82Q127 74 140 82');
  return '';
}
function boca(av: Avatar, animo: Animo) {
  const N = '#241d3f';
  const l = (d: string) => `<path d="${d}" fill="none" stroke="${N}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
  const abierta = (d: string, dentro = '') => `<path d="${d}" fill="#3a1530" stroke="${N}" stroke-width="4" stroke-linejoin="round"/>${dentro}`;
  switch (animo) {
    case 'pensando': return l('M94 144q7 -4 13 0');
    case 'escribiendo': return l('M90 142q10 7 20 0') + '<path d="M104 145q8 1 7 8q-7 3 -9 -7Z" fill="#ff6f8f"/>';
    case 'esperando': return l('M91 144H109');
    case 'dormido': return `<ellipse cx="100" cy="145" rx="5" ry="6" fill="#3a1530"/>`;
    case 'sorprendido': return `<ellipse cx="100" cy="147" rx="9" ry="11" fill="#3a1530" stroke="${N}" stroke-width="4"/><ellipse cx="100" cy="153" rx="5" ry="3.500" fill="#ff6f8f"/>`;
    case 'confundido': return l('M86 146q5 -7 10 0t10 0t9 -2');
    case 'enojado': return l('M86 149q14 -13 28 0');
    case 'coincidencia': case 'victoria': return abierta('M80 137Q100 142 120 137Q119 163 100 163Q81 163 80 137Z', '<path d="M84 140Q100 144 116 140L115 146Q100 149 85 146Z" fill="#fff"/><path d="M89 157Q100 149 111 157Q106 162 100 162Q94 162 89 157Z" fill="#ff6f8f"/>');
  }
  switch (av.boca) {
    case 'picara': return l('M86 144Q104 152 114 138');
    case 'dientes': return abierta('M84 139Q100 144 116 139Q115 155 100 155Q85 155 84 139Z', '<path d="M92 142H108V149Q100 151 92 149ZM100 142V150" fill="#fff" stroke="#c9c4e4" stroke-width="1.500"/>');
    case 'lengua': return l('M84 140Q100 152 116 140') + '<path d="M101 147Q114 143 114 152Q113 161 106 159Q100 157 101 147Z" fill="#ff6f8f" stroke="#241d3f" stroke-width="2.500"/>';
    case 'timida': return l('M92 143Q100 149 108 143');
    case 'colmillo': return l('M84 140Q100 152 116 140') + '<path d="M107 145L112 155L115 141Z" fill="#fff" stroke="#241d3f" stroke-width="2"/>';
    default: return l('M84 139Q100 154 116 139');
  }
}
function anteojos(v: string) {
  const m = 'stroke-width="5" stroke-linejoin="round"';
  const puente = '<path d="M91 110q9 -7 18 0M52 108L38 102M148 108L162 102" fill="none" stroke="#2a2348" stroke-width="5" stroke-linecap="round"/>';
  switch (v) {
    case 'redondos': return `${puente}<g fill="#dff6ff" fill-opacity=".16" stroke="#2a2348" ${m}><circle cx="73" cy="112" r="22"/><circle cx="127" cy="112" r="22"/></g><path d="M60 104l9 -9M114 104l9 -9" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>`;
    case 'cuadrados': return `${puente}<g fill="#dff6ff" fill-opacity=".14" stroke="#e0483e" stroke-width="7" stroke-linejoin="round"><rect x="50" y="93" width="44" height="37" rx="9"/><rect x="106" y="93" width="44" height="37" rx="9"/></g>`;
    case 'sol': return `${puente}<g fill="#171129" stroke="#171129" ${m}><path d="M49 97H96L92 121Q88 131 72 131Q56 131 52 121Z"/><path d="M104 97H151L148 121Q144 131 128 131Q112 131 108 121Z"/></g><path d="M58 104l14 0l-10 14ZM114 104l14 0l-10 14Z" fill="#8fd9ff" opacity=".45"/>`;
    case 'corazon': return `${puente}${[73, 127].map((x) => `<path transform="translate(${x} 111)" d="M0 21C-32 2 -23 -20 -9 -19Q-2 -18 0 -11Q2 -18 9 -19C23 -20 32 2 0 21Z" fill="#ff3f77" fill-opacity=".8" stroke="#b81d50" stroke-width="4"/><path d="M${x - 13} 104q2 -6 7 -6" stroke="#fff" stroke-width="3.500" stroke-linecap="round" fill="none"/>`).join('')}`;
    case 'visor': return `<path d="M40 98Q100 86 160 98L156 122Q128 132 108 122L100 118L92 122Q72 132 44 122Z" fill="#63dfff" fill-opacity=".72" stroke="#1b5d86" stroke-width="5" stroke-linejoin="round"/><path d="M52 104Q74 98 92 99L82 114Z" fill="#fff" opacity=".6"/>`;
  }
  return '';
}
/** Devuelve lo que va detrás y delante de la cabeza. */
function cabeza(v: string, hex: string, id: string): [string, string] {
  switch (v) {
    case 'auriculares': return ['', `<path d="M36 104C30 18 170 18 164 104" fill="none" stroke="#2b2450" stroke-width="13" stroke-linecap="round"/><path d="M40 92C40 26 160 26 160 92" fill="none" stroke="#6a5bb5" stroke-width="4" stroke-linecap="round"/>${[[24, '#ffd76b'], [148, '#ffd76b']].map(([x, c]) => `<rect x="${x}" y="88" width="28" height="42" rx="13" fill="#2b2450"/><rect x="${+x + 5}" y="94" width="18" height="30" rx="9" fill="${c}"/><rect x="${+x + 8}" y="97" width="6" height="16" rx="3" fill="#fff" opacity=".55"/>`).join('')}`];
    case 'gorra': return ['', `<path d="M42 72C44 18 156 18 158 72Q100 54 42 72Z" fill="url(#${id}g)"/><path d="M100 30V58M72 36Q66 48 66 62M128 36Q134 48 134 62" stroke="#b22a37" stroke-width="2.500" fill="none"/><path d="M96 66C128 54 176 58 188 80C168 78 128 78 98 84Z" fill="#c22f3d"/><path d="M104 69C130 60 164 62 180 75" stroke="#ff9a9a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/><circle cx="100" cy="29" r="6" fill="#ffd76b"/>`];
    case 'sombrero': return ['', `<path d="M62 60C62 10 138 10 138 60Z" fill="url(#${id}s)"/><path d="M61 46Q100 58 139 46V61H61Z" fill="#ff739d"/><ellipse cx="100" cy="62" rx="76" ry="15" fill="#6b4326"/><ellipse cx="100" cy="59" rx="76" ry="13" fill="#a06b3d"/><path d="M62 57Q100 68 138 57V52Q100 64 62 52Z" fill="#ff739d"/>`];
    case 'vincha': return ['', `<path d="M36 82Q100 52 164 82L166 96Q100 66 34 96Z" fill="#fff"/><path d="M35 88Q100 59 165 88L165 91Q100 62 35 91Z" fill="#e0483e"/>`];
    case 'jopo': return ['', `<path d="M58 62C42 38 62 14 88 24C96 2 142 2 150 30C160 50 142 66 130 58C120 46 96 48 86 58C78 66 66 70 58 62Z" fill="#33244f"/><path d="M72 46C76 34 90 32 98 40M104 30C116 18 134 22 138 34" stroke="#6e56a5" stroke-width="5" fill="none" stroke-linecap="round"/>`];
    case 'rulos': return ['', `<g fill="#7a3f22">${[[44, 74, 17], [54, 50, 19], [76, 34, 20], [102, 28, 21], [128, 35, 20], [148, 52, 19], [157, 76, 16]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><g fill="none" stroke="#b56a3f" stroke-width="4" stroke-linecap="round">${[[50, 48], [74, 31], [100, 24], [126, 32], [146, 50]].map(([x, y]) => `<path d="M${x - 8} ${y}a8 8 0 1 1 9 8"/>`).join('')}</g>`];
    case 'cresta': return ['', `<path d="M70 58L62 26L82 42L84 8L102 38L116 6L120 40L140 24L130 58Q100 44 70 58Z" fill="#72f5bb" stroke="#25a877" stroke-width="4" stroke-linejoin="round"/><path d="M82 48L86 24M101 46L112 22M119 48L130 36" stroke="#d6ffec" stroke-width="3.500" stroke-linecap="round"/>`];
    case 'boina': return ['', `<path d="M34 66C30 26 104 10 148 32C176 46 170 70 150 70C120 58 78 58 54 74C42 78 36 76 34 66Z" fill="#3f5bb8"/><path d="M52 48C74 28 114 26 138 40" stroke="#8fa5f0" stroke-width="6" stroke-linecap="round" fill="none" opacity=".7"/><path d="M96 24q0 -10 8 -12" stroke="#2b3f85" stroke-width="7" stroke-linecap="round" fill="none"/>`];
    case 'lana': return ['', `<path d="M42 72C40 14 160 14 158 72Z" fill="#2fbfb0"/><path d="M62 66V38M81 66V28M100 66V24M119 66V28M138 66V38" stroke="#1c8d82" stroke-width="4" stroke-linecap="round"/><path d="M44 48Q100 28 156 48L158 58Q100 38 42 58Z" fill="#fff" opacity=".85"/><rect x="34" y="62" width="132" height="22" rx="11" fill="#ffd76b"/><path d="M50 66v14M66 66v14M82 66v14M98 66v14M114 66v14M130 66v14M146 66v14" stroke="#d9a93a" stroke-width="3" stroke-linecap="round"/><circle cx="100" cy="17" r="14" fill="#fff"/><circle cx="95" cy="13" r="5" fill="#e6e2f7"/>`];
    case 'mago': return ['', `<path d="M58 62Q84 30 96 -8Q104 -20 122 -10Q112 -2 116 8Q124 40 144 62Z" fill="#5b3fc0"/><path d="M96 -6Q92 20 74 52" stroke="#9f86f2" stroke-width="6" stroke-linecap="round" fill="none"/><ellipse cx="100" cy="63" rx="66" ry="14" fill="#41299a"/><path d="M61 57Q100 70 141 57L137 49Q100 60 66 50Z" fill="#ffd76b"/><path d="M104 20l3 7 7 .5-5 5 2 7-7-4-6 4 2-7-6-5 7-.5ZM84 40l1.500 4h4l-3 3 1 4-4-2-3 2 1-4-3-3h4ZM122 38l1.500 4h4l-3 3 1 4-4-2-3 2 1-4-3-3h4Z" fill="#ffd76b"/>`];
    case 'corona': return ['', `<path d="M54 66L46 24L74 42L100 10L126 42L154 24L146 66Q100 52 54 66Z" fill="url(#${id}o)" stroke="#b97a14" stroke-width="4" stroke-linejoin="round"/><path d="M55 60Q100 46 145 60L146 70Q100 56 54 70Z" fill="#ffb53d" stroke="#b97a14" stroke-width="3"/><circle cx="46" cy="23" r="7" fill="#ff739d"/><circle cx="100" cy="10" r="8" fill="#63dfff"/><circle cx="154" cy="23" r="7" fill="#72f5bb"/><circle cx="100" cy="56" r="6" fill="#ff5f5f"/><path d="M62 52L56 34M100 24L90 38" stroke="#fff6cf" stroke-width="4" stroke-linecap="round"/>`];
    case 'antena': return ['', `<path d="M100 44Q92 26 102 8" stroke="#8d86b5" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="102" cy="4" r="11" fill="${hex}"/><circle cx="98" cy="0" r="4" fill="#fff" opacity=".8"/><path d="M80 -6q-6 10 0 20M124 -6q6 10 0 20M70 -12q-10 16 0 32M134 -12q10 16 0 32" stroke="#63dfff" stroke-width="4" stroke-linecap="round" fill="none"/>`];
    case 'cocinero': return ['', `<path d="M58 50C34 44 38 8 66 12C76 -12 124 -12 134 12C162 8 166 44 142 50L140 70Q100 56 60 70Z" fill="#fdfcff"/><path d="M60 58Q100 44 140 58" stroke="#d2cdea" stroke-width="4" fill="none"/><path d="M80 40V20M100 38V12M120 40V20" stroke="#dcd8ef" stroke-width="4" stroke-linecap="round"/>`];
  }
  return ['', ''];
}
function barba(v: string) {
  const c = '#3d2a24';
  switch (v) {
    case 'bigote': return `<path d="M100 132C88 122 72 128 66 138C80 142 92 140 100 135C108 140 120 142 134 138C128 128 112 122 100 132Z" fill="${c}"/>`;
    case 'manubrio': return `<path d="M100 133C88 126 76 142 60 134C54 130 56 122 62 124C54 116 46 128 54 138C68 150 90 146 100 137C110 146 132 150 146 138C154 128 146 116 138 124C144 122 146 130 140 134C124 142 112 126 100 133Z" fill="${c}"/>`;
    case 'barba': return `<path d="M46 122C46 176 80 182 100 182C120 182 154 176 154 122C146 134 132 134 120 131Q100 127 80 131C68 134 54 134 46 122Z" fill="${c}"/><path d="M62 150q4 10 10 15M88 170v7M112 170v7M138 150q-4 10 -10 15" stroke="#6b4c40" stroke-width="3.500" stroke-linecap="round" fill="none"/>`;
    case 'chiva': return `<path d="M88 158Q100 152 112 158Q110 180 100 186Q90 180 88 158Z" fill="${c}"/>`;
    case 'candado': return `<path d="M76 160V140Q78 128 100 131Q122 128 124 140V160Q122 176 100 176Q78 176 76 160ZM86 158Q88 164 100 164Q112 164 114 158V142Q100 136 86 142Z" fill="${c}" fill-rule="evenodd"/>`;
  }
  return '';
}
function extra(v: string, id: string): [string, string] {
  switch (v) {
    case 'capa': return [`<path d="M52 130Q20 190 34 212Q100 226 166 212Q180 190 148 130Z" fill="#c22f3d"/><path d="M50 160Q40 190 46 208M150 160Q160 190 154 208" stroke="#8f1d2a" stroke-width="5" fill="none" stroke-linecap="round"/>`, ''];
    case 'mono': return ['', `<path d="M100 178L74 166Q68 180 74 194ZM100 178L126 166Q132 180 126 194Z" fill="#ff5f5f" stroke="#b72c3c" stroke-width="3" stroke-linejoin="round"/><circle cx="100" cy="179" r="8" fill="#ff8a8a" stroke="#b72c3c" stroke-width="3"/>`];
    case 'bufanda': return ['', `<path d="M50 156Q100 186 150 156L152 172Q100 202 48 172Z" fill="#5b8cff"/><path d="M116 180L132 214L112 216L102 184Z" fill="#3f6be0"/><path d="M66 168l-3 12M88 175l-1 13M112 175l1 13M134 168l3 12" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>`];
    case 'mate': return ['', `<g transform="translate(20 150)"><path d="M-14 0Q-20 30 0 32Q20 30 14 0Z" fill="#8a5230"/><path d="M-9 6Q-12 22 -2 26" stroke="#c48a5c" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="0" rx="15" ry="5" fill="#c9ced9"/><ellipse cx="0" cy="0" rx="11" ry="3.500" fill="#5d8a35"/><path d="M4 0L14 -24" stroke="#dfe4ee" stroke-width="4" stroke-linecap="round"/></g>`];
    case 'collar': return ['', `<path d="M58 160Q100 192 142 160" stroke="#ffd76b" stroke-width="6" fill="none" stroke-dasharray="1 9" stroke-linecap="round"/><path d="M100 176l9 9-9 12-9-12Z" fill="#63dfff" stroke="#fff" stroke-width="2.500"/>`];
    case 'medalla': return ['', `<path d="M84 166L100 190L116 166" stroke="#5b8cff" stroke-width="8" fill="none"/><circle cx="100" cy="194" r="14" fill="url(#${id}o)" stroke="#b97a14" stroke-width="3"/><path d="M96 190l5 -4v15" stroke="#8a5608" stroke-width="3.500" fill="none" stroke-linecap="round"/>`];
    case 'pelota': return ['', `<circle cx="160" cy="200" r="20" fill="#fff"/><path d="M160 190l9 7-3 10h-12l-3-10ZM160 180v10M179 195l-10 2M172 216l-6-9M148 216l6-9M141 195l10 2" fill="#2a2348" stroke="#2a2348" stroke-width="3"/>`];
    case 'rayo': return ['', `<path d="M104 164L86 188H99L94 208L116 180H102L110 164Z" fill="#ffd76b" stroke="#c98a12" stroke-width="3" stroke-linejoin="round"/>`];
  }
  return ['', ''];
}
function marco(v: string, hex: string): [string, string] {
  switch (v) {
    case 'anillo': return [`<circle cx="100" cy="112" r="102" fill="none" stroke="${hex}" stroke-width="5" opacity=".75"/>`, ''];
    case 'orbita': return [`<ellipse cx="100" cy="116" rx="108" ry="34" transform="rotate(-18 100 116)" fill="none" stroke="#a98bff" stroke-width="5" opacity=".7"/>`, `<path d="M-3 149A108 34 -18 0 0 203 83" fill="none" stroke="#a98bff" stroke-width="5"/><circle cx="60" cy="161" r="8" fill="#ffd76b"/>`];
    case 'laurel': return [`<g fill="none" stroke="#72f5bb" stroke-width="5" stroke-linecap="round"><path d="M70 214Q0 180 14 70M130 214Q200 180 186 70"/></g><g fill="#72f5bb">${[70, 100, 130, 160, 188].map((y, i) => { const x = [14, 10, 12, 22, 40][i]; return `<ellipse cx="${x - 7}" cy="${y}" rx="6" ry="12" transform="rotate(${-30 - i * 8} ${x - 7} ${y})"/><ellipse cx="${207 - x}" cy="${y}" rx="6" ry="12" transform="rotate(${30 + i * 8} ${207 - x} ${y})"/>`; }).join('')}</g>`, ''];
  }
  return ['', ''];
}
const FONDOS: Record<string, [string, string]> = { nebulosa: ['#8f5bd8', '#2b2356'], aurora: ['#3fd0a8', '#243a6b'], oro: ['#e0a93f', '#5a3a1a'] };

let serie = 0;
export function avatarSvg(av: Avatar, animo: Animo = 'neutral', op: { sinPiernas?: boolean; tam?: number } = {}): string {
  const id = `v${++serie}`;
  const hex = hexDe(av.color);
  const claro = mezcla(hex, '#ffffff', 0.5), medio = mezcla(hex, '#5a2a86', 0.12), oscuro = mezcla(hex, '#2a1259', 0.46), hondo = mezcla(hex, '#1d0f45', 0.66);
  const pose = BRAZOS[{ pensando: 'menton', escribiendo: 'frente', confirmado: 'cadera', sorprendido: 'arriba', confundido: 'cabeza', enojado: 'cadera', coincidencia: 'arriba', victoria: 'arriba' }[animo as string] ?? 'abajo'];
  const [cAtras, cAdelante] = cabeza(av.cabeza, hex, id);
  const [eAtras, eAdelante] = extra(av.extra, id);
  const [mAtras, mAdelante] = marco(av.marco, hex);
  const brazo = ([d, x, y]: Pose, k: string) => `<g class="av-brazo av-brazo-${k}"><path d="${d}" fill="none" stroke="${hondo}" stroke-width="17" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${medio}" stroke-width="12.500" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="13" fill="${hondo}"/><circle cx="${x}" cy="${y}" r="10.800" fill="url(#${id}m)"/></g>`;
  const pierna = (x: number, k: string) => `<g class="av-pierna-${k}"><path d="M${x} 162V196" stroke="${hondo}" stroke-width="19" stroke-linecap="round"/><path d="M${x} 162V195" stroke="${oscuro}" stroke-width="14" stroke-linecap="round"/><ellipse cx="${x + (k === 'i' ? -4 : 4)}" cy="203" rx="17" ry="10.500" fill="${hondo}"/><ellipse cx="${x + (k === 'i' ? -4 : 4)}" cy="201.500" rx="14.500" ry="8.500" fill="url(#${id}m)"/></g>`;
  const signo = animo === 'dormido' ? `<g class="av-signo" fill="#dcd6ff" font-family="Fredoka Variable,sans-serif" font-weight="700"><text x="158" y="52" font-size="30">z</text><text x="176" y="30" font-size="22">z</text></g>`
    : animo === 'confundido' ? `<text class="av-signo" x="24" y="50" font-size="44" fill="#ffd76b" font-family="Fredoka Variable,sans-serif" font-weight="700">?</text>`
    : animo === 'enojado' ? `<g class="av-signo" stroke="#ff8d8d" stroke-width="6" stroke-linecap="round"><path d="M168 40l10 -10M178 52l14 -3M158 30l2 -14"/></g>`
    : animo === 'pensando' ? `<g class="av-signo" fill="#f9f8ff"><circle cx="170" cy="46" r="5"/><circle cx="182" cy="30" r="8"/></g>` : '';
  const f = FONDOS[av.fondo];
  const tam = op.tam ? `width="${op.tam}" height="${op.tam * 1.15}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -24 228 262" ${tam} class="av av-${animo}" aria-hidden="true"><defs>
<radialGradient id="${id}c" cx=".36" cy=".2" r=".88"><stop offset="0" stop-color="${claro}"/><stop offset=".34" stop-color="${hex}"/><stop offset=".74" stop-color="${medio}"/><stop offset="1" stop-color="${oscuro}"/></radialGradient>
<radialGradient id="${id}b" cx=".5" cy=".44" r=".58"><stop offset=".76" stop-color="${claro}" stop-opacity="0"/><stop offset="1" stop-color="${claro}" stop-opacity=".62"/></radialGradient>
<radialGradient id="${id}m" cx=".35" cy=".28" r=".85"><stop offset="0" stop-color="${claro}"/><stop offset=".6" stop-color="${hex}"/><stop offset="1" stop-color="${oscuro}"/></radialGradient>
<radialGradient id="${id}l"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}g" x2="0" y2="1"><stop stop-color="#ff7a78"/><stop offset="1" stop-color="#d63a48"/></linearGradient><linearGradient id="${id}s" x2="0" y2="1"><stop stop-color="#c08a55"/><stop offset="1" stop-color="#8a5a32"/></linearGradient><linearGradient id="${id}o" x2="0" y2="1"><stop stop-color="#ffe9a0"/><stop offset="1" stop-color="#ffb53d"/></linearGradient>
${f ? `<radialGradient id="${id}f"><stop stop-color="${f[0]}" stop-opacity=".85"/><stop offset=".6" stop-color="${f[1]}" stop-opacity=".6"/><stop offset="1" stop-color="${f[1]}" stop-opacity="0"/></radialGradient>` : ''}</defs>
${f ? `<circle cx="100" cy="112" r="112" fill="url(#${id}f)"/>` : ''}${mAtras}<ellipse class="av-sombra" cx="100" cy="226" rx="50" ry="7" fill="#060512" opacity=".5"/>
<g class="av-todo">${eAtras}${op.sinPiernas ? '' : pierna(78, 'i') + pierna(122, 'd')}${cAtras}${animo === 'escribiendo' || animo === 'pensando' ? '' : brazo(pose[0], 'i') + brazo(pose[1], 'd')}
<path d="${CONTORNO}" fill="${hondo}" transform="translate(0 3)"/><path d="${CONTORNO}" fill="url(#${id}c)"/><path d="${CONTORNO}" fill="url(#${id}b)"/>
<path d="${PLIEGUES}" fill="none" stroke="${claro}" stroke-width="5" stroke-linecap="round" transform="translate(1.500 3)" opacity=".5"/><path d="${PLIEGUES}" fill="none" stroke="${oscuro}" stroke-width="5.500" stroke-linecap="round" opacity=".85"/>
<ellipse cx="68" cy="62" rx="30" ry="17" transform="rotate(-28 68 62)" fill="url(#${id}l)"/>
<ellipse cx="52" cy="136" rx="11" ry="7" fill="#ff4f7d" opacity=".32"/><ellipse cx="148" cy="136" rx="11" ry="7" fill="#ff4f7d" opacity=".32"/>
${av.barba === 'barba' ? barba('barba') : ''}${ojos(av, animo, { oscuro, claro, medio })}${cejas(animo, oscuro)}<g class="av-boca">${boca(av, animo)}</g>${av.barba === 'barba' ? '' : barba(av.barba)}${anteojos(av.anteojos)}${cAdelante}${eAdelante}
${animo === 'escribiendo' || animo === 'pensando' ? brazo(pose[0], 'i') + brazo(pose[1], 'd') : ''}</g>${signo}${mAdelante}</svg>`;
}
