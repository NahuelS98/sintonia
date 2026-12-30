/** Logotipo dibujado a mano con trazos redondos. La O guarda una onda y la tilde de la Í es una señal. */
const T: [string, number][] = [
  ['M54 24C44 8 12 9 12 30C12 52 56 46 56 69C56 92 20 94 8 76', 64], ['M12 14V86', 24], ['M12 86V14L58 86V14', 70], ['M10 14H70M40 14V86', 71],
  ['', 92], ['M12 86V14L58 86V14', 70], ['M12 34V86', 24], ['M10 86L41 14L72 86', 82],
];
const SEP = 17;
export function logoSvg(op: { ancho?: number; animado?: boolean } = {}): string {
  let x = 14;
  const letras: string[] = [];
  let ox = 0, ix = 0, ax = 0;
  T.forEach(([d, w], i) => {
    if (i === 4) ox = x; if (i === 6) ix = x; if (i === 7) ax = x;
    if (d) letras.push(`<path d="${d}" transform="translate(${x} 0)"/>`);
    x += w + SEP;
  });
  const W = x - SEP + 14;
  const g = letras.join('');
  const o = `<circle cx="${ox + 46}" cy="50" r="38"/>`;
  const cruz = `<path d="M${ax + 23} 65q9 -11 18 0t18 0"/>`;
  const capa = (dy: number, c: string, w: number, extra = '') => `<g transform="translate(0 ${dy})" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}>${g}${o}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -14 ${W} 130" ${op.ancho ? `width="${op.ancho}" height="${(op.ancho * 130) / W}"` : ''} role="img" aria-label="SINTONÍA"><defs>
<linearGradient id="lg-o" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#ff739d"/><stop offset="1" stop-color="#ff925b"/></linearGradient><clipPath id="lg-c"><circle cx="${ox + 46}" cy="50" r="27"/></clipPath></defs>
${capa(11, '#0c0b1d', 31)}${capa(8, '#5a45b8', 25)}${capa(5, '#7a62dd', 25)}
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#f9f8ff" stroke-width="23">${g}</g><g stroke="#d8d2f7" stroke-width="7">${cruz}</g><g stroke="#ff739d" stroke-width="7">${cruz}</g>
<circle cx="${ox + 46}" cy="50" r="38" fill="#15152b" stroke="url(#lg-o)" stroke-width="20"/><path d="M${ox + 17} 36A33 33 0 0 1 ${ox + 42} 15" stroke="#ffc6d6" stroke-width="5"/>
<g clip-path="url(#lg-c)"><path ${op.animado ? 'class="logo-onda"' : ''} d="M${ox - 28} 50${'q9.250 -26 18.500 0t18.500 0'.repeat(4)}" stroke="#63dfff" stroke-width="6.500"/></g>
<g stroke="#5a45b8" stroke-width="8" transform="translate(0 4)"><path d="M${ix + 1} 9q11 -10 22 0M${ix - 8} -1q20 -17 40 0"/></g><g stroke="#ffd76b" stroke-width="8"><path d="M${ix + 1} 9q11 -10 22 0M${ix - 8} -1q20 -17 40 0"/></g></g></svg>`;
}
