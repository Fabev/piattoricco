// Animali scemi disegnati a mano in SVG (viewBox 100×100, sfondo tondo).

const K = '#2a1d14';
const S = `stroke="${K}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
// occhio «da pupazzo»: la pupilla guarda dove capita
const eye = (x, y, r = 9, px = 0, py = 0) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${S}/><circle cx="${x + px}" cy="${y + py}" r="${(r * 0.46).toFixed(1)}" fill="${K}"/><circle cx="${(x + px - r * 0.16).toFixed(1)}" cy="${(y + py - r * 0.2).toFixed(1)}" r="${(r * 0.13).toFixed(1)}" fill="#fff"/>`;
const tongue = (x, y, c = '#ff6f91') => `<path d="M${x - 6} ${y} q0 13 6 13 q6 0 6 -13 z" fill="${c}" ${S}/><path d="M${x} ${y + 2} v6" ${S} fill="none"/>`;
const blush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3" fill="#ff8fa3" opacity=".55"/>`;

export const AVATARS = [
  { id: 'gatto', name: 'Gatto Sbronzo', bg: '#ffe2a8', body: `
    <path d="M20 44 L25 12 L45 30 Z" fill="#f39c3d" ${S}/><path d="M80 44 L75 12 L55 30 Z" fill="#f39c3d" ${S}/>
    <path d="M27 36 L28 21 L37 30Z" fill="#ffb7a8"/><path d="M73 36 L72 21 L63 30Z" fill="#ffb7a8"/>
    <ellipse cx="50" cy="58" rx="33" ry="29" fill="#f39c3d" ${S}/>
    <path d="M38 33 q4 6 0 12 M50 31 v12 M62 33 q-4 6 0 12" stroke="#d9772a" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${eye(38, 53, 9, 3, 3)}${eye(63, 51, 11, -4, 4)}
    <path d="M46 64 h8 l-4 4z" fill="#e5507a" ${S}/>
    <path d="M40 70 q5 5 10 0 q5 5 10 0" fill="none" ${S}/>${tongue(50, 72)}
    <path d="M18 62 h14 M19 69 l13 -3 M82 62 h-14 M81 69 l-13 -3" ${S} fill="none"/>` },
  { id: 'cane', name: 'Cane Tonto', bg: '#cfe8ff', body: `
    <ellipse cx="22" cy="50" rx="11" ry="22" fill="#8a5a3b" ${S} transform="rotate(18 22 50)"/>
    <ellipse cx="78" cy="50" rx="11" ry="22" fill="#8a5a3b" ${S} transform="rotate(-18 78 50)"/>
    <ellipse cx="50" cy="54" rx="29" ry="30" fill="#c98b5e" ${S}/>
    <ellipse cx="62" cy="44" rx="11" ry="10" fill="#8a5a3b"/>
    ${eye(39, 45, 8, -2, 3)}${eye(61, 44, 9, 4, -2)}
    <ellipse cx="50" cy="66" rx="15" ry="11" fill="#f1d2b6" ${S}/>
    <ellipse cx="50" cy="60" rx="7" ry="5" fill="${K}"/>
    <path d="M42 70 q8 6 16 0" fill="none" ${S}/>${tongue(53, 72)}` },
  { id: 'maiale', name: 'Maiale Strabico', bg: '#d8f5c8', body: `
    <path d="M22 34 L20 14 L40 26 Z" fill="#f7a6c1" ${S}/><path d="M78 34 L80 14 L60 26 Z" fill="#f7a6c1" ${S}/>
    <circle cx="50" cy="55" r="32" fill="#ffbfd4" ${S}/>
    ${eye(39, 45, 9, 4, 1)}${eye(61, 45, 9, -4, 1)}
    <ellipse cx="50" cy="64" rx="15" ry="11" fill="#f78fb3" ${S}/>
    <ellipse cx="45" cy="64" rx="2.6" ry="4" fill="${K}"/><ellipse cx="55" cy="64" rx="2.6" ry="4" fill="${K}"/>
    <path d="M42 79 q8 4 16 0" fill="none" ${S}/>${blush(27, 60)}${blush(73, 60)}` },
  { id: 'rana', name: 'Rana Ridens', bg: '#fff1a8', body: `
    <ellipse cx="50" cy="62" rx="38" ry="26" fill="#6cc24a" ${S}/>
    <circle cx="32" cy="34" r="14" fill="#6cc24a" ${S}/><circle cx="68" cy="34" r="14" fill="#6cc24a" ${S}/>
    ${eye(32, 33, 9, 2, -3)}${eye(68, 33, 9, -3, 3)}
    <path d="M22 60 Q50 88 78 60 Q50 74 22 60 Z" fill="#c0392b" ${S}/>
    <path d="M40 72 q10 8 20 0 q-10 -3 -20 0z" fill="#ff7aa2"/>
    <circle cx="44" cy="52" r="1.8" fill="${K}"/><circle cx="56" cy="52" r="1.8" fill="${K}"/>` },
  { id: 'mucca', name: 'Mucca Pensierosa', bg: '#ffd6cc', body: `
    <path d="M28 30 q-10 -12 -4 -20 q4 10 12 12z" fill="#f5e6c8" ${S}/><path d="M72 30 q10 -12 4 -20 q-4 10 -12 12z" fill="#f5e6c8" ${S}/>
    <ellipse cx="16" cy="42" rx="11" ry="6" fill="#fff" ${S} transform="rotate(-20 16 42)"/><ellipse cx="84" cy="42" rx="11" ry="6" fill="#fff" ${S} transform="rotate(20 84 42)"/>
    <ellipse cx="50" cy="52" rx="30" ry="31" fill="#fff" ${S}/>
    <path d="M30 32 q10 -6 14 6 q-6 10 -16 4z" fill="#333"/><path d="M68 54 q10 -2 10 10 q-8 4 -12 -4z" fill="#333"/>
    ${eye(40, 45, 8, 0, -4)}${eye(60, 45, 8, 2, -4)}
    <ellipse cx="50" cy="69" rx="20" ry="13" fill="#ffb3c1" ${S}/>
    <ellipse cx="43" cy="68" rx="3" ry="4" fill="${K}"/><ellipse cx="57" cy="68" rx="3" ry="4" fill="${K}"/>
    <path d="M44 77 h12" ${S}/>` },
  { id: 'pinguino', name: 'Pinguino Perplesso', bg: '#bfe3ff', body: `
    <ellipse cx="50" cy="56" rx="32" ry="34" fill="#2b2f3a" ${S}/>
    <path d="M30 52 q0 -22 20 -22 q20 0 20 22 q0 26 -20 26 q-20 0 -20 -26z" fill="#fff"/>
    ${eye(41, 47, 8, -3, -2)}${eye(60, 49, 7, 3, 2)}
    <path d="M40 60 L60 58 L50 70 Z" fill="#ffa62b" ${S}/>
    <path d="M36 36 l8 4 M64 38 l-8 2" ${S} fill="none"/>${blush(34, 62)}${blush(66, 62)}` },
  { id: 'gufo', name: 'Gufo Insonne', bg: '#e6d4ff', body: `
    <path d="M20 30 L30 18 L36 34 Z" fill="#8b5e3c" ${S}/><path d="M80 30 L70 18 L64 34 Z" fill="#8b5e3c" ${S}/>
    <ellipse cx="50" cy="56" rx="33" ry="32" fill="#a9744f" ${S}/>
    <ellipse cx="50" cy="70" rx="18" ry="14" fill="#e8c9a0"/>
    <circle cx="35" cy="46" r="15" fill="#f6e2c0" ${S}/><circle cx="65" cy="46" r="15" fill="#f6e2c0" ${S}/>
    ${eye(35, 46, 11, 0, 0)}${eye(65, 46, 11, 0, 0)}
    <path d="M24 40 h22 M54 40 h22" stroke="#a9744f" stroke-width="7" stroke-linecap="round"/>
    <path d="M46 56 L54 56 L50 65 Z" fill="#ffb020" ${S}/>
    <path d="M42 74 v4 M50 76 v4 M58 74 v4" stroke="#b58b62" stroke-width="2.4" stroke-linecap="round"/>` },
  { id: 'orso', name: 'Orso Goloso', bg: '#c9f0e4', body: `
    <circle cx="25" cy="28" r="11" fill="#7a4e2d" ${S}/><circle cx="75" cy="28" r="11" fill="#7a4e2d" ${S}/>
    <circle cx="25" cy="28" r="5" fill="#c58b5e"/><circle cx="75" cy="28" r="5" fill="#c58b5e"/>
    <circle cx="50" cy="54" r="32" fill="#7a4e2d" ${S}/>
    ${eye(39, 47, 8, 3, 3)}${eye(61, 47, 8, -3, 3)}
    <ellipse cx="50" cy="66" rx="15" ry="12" fill="#d9a77c" ${S}/>
    <ellipse cx="50" cy="61" rx="6" ry="4" fill="${K}"/>
    <path d="M43 70 q7 5 14 0" fill="none" ${S}/>
    <path d="M64 70 q6 -2 8 4 q-4 6 -8 2" fill="#f7c948" ${S}/>` },
  { id: 'coniglio', name: 'Coniglio Dentone', bg: '#ffe0f0', body: `
    <ellipse cx="36" cy="22" rx="9" ry="22" fill="#f2f2f2" ${S} transform="rotate(-10 36 22)"/>
    <ellipse cx="66" cy="20" rx="9" ry="22" fill="#f2f2f2" ${S} transform="rotate(25 66 20)"/>
    <ellipse cx="36" cy="22" rx="4" ry="15" fill="#ffb7cf" transform="rotate(-10 36 22)"/>
    <circle cx="50" cy="60" r="28" fill="#f2f2f2" ${S}/>
    ${eye(40, 54, 8, 2, -3)}${eye(60, 54, 8, -3, 2)}
    <path d="M46 64 h8 l-4 4z" fill="#ff8fb3" ${S}/>
    <path d="M42 70 q8 4 16 0" fill="none" ${S}/>
    <rect x="45" y="71" width="5" height="8" rx="1" fill="#fff" ${S}/><rect x="50" y="71" width="5" height="8" rx="1" fill="#fff" ${S}/>
    ${blush(31, 66)}${blush(69, 66)}` },
  { id: 'papera', name: 'Papera Svampita', bg: '#cdeaff', body: `
    <path d="M50 16 q4 -8 10 -4 q-6 2 -6 8" fill="#ffd23f" ${S}/>
    <circle cx="50" cy="52" r="32" fill="#ffd23f" ${S}/>
    ${eye(38, 44, 9, -3, -3)}${eye(62, 44, 9, 4, 3)}
    <path d="M28 62 q22 -12 44 0 q-22 18 -44 0z" fill="#ff8c1a" ${S}/>
    <path d="M32 62 q18 6 36 0" fill="none" ${S}/>${blush(24, 54)}${blush(76, 54)}` },
  { id: 'scimmia', name: 'Scimmia Burlona', bg: '#fff0c2', body: `
    <circle cx="19" cy="52" r="12" fill="#8a5a3b" ${S}/><circle cx="81" cy="52" r="12" fill="#8a5a3b" ${S}/>
    <circle cx="19" cy="52" r="6" fill="#f0c8a0"/><circle cx="81" cy="52" r="6" fill="#f0c8a0"/>
    <circle cx="50" cy="50" r="31" fill="#8a5a3b" ${S}/>
    <path d="M30 50 q0 -16 20 -12 q20 -4 20 12 q8 26 -20 28 q-28 -2 -20 -28z" fill="#f0c8a0" ${S}/>
    ${eye(41, 48, 7.5, 2, 2)}${eye(59, 48, 7.5, 3, -2)}
    <circle cx="46" cy="60" r="1.8" fill="${K}"/><circle cx="54" cy="60" r="1.8" fill="${K}"/>
    <path d="M38 66 q12 12 24 0 z" fill="#c0392b" ${S}/>
    <path d="M42 66 h16 v3 h-16z" fill="#fff"/>` },
  { id: 'polpo', name: 'Polpo Confuso', bg: '#c6f2ff', body: `
    <path d="M22 66 q-6 18 4 22 q2 -10 8 -12 M36 72 q-2 18 8 18 q0 -10 4 -14 M56 74 q2 16 10 14 q-4 -8 0 -14 M70 68 q10 14 16 8 q-8 -4 -8 -12" fill="none" stroke="#9b59b6" stroke-width="9" stroke-linecap="round"/>
    <path d="M22 66 q-6 18 4 22 M36 72 q-2 18 8 18 M56 74 q2 16 10 14 M70 68 q10 14 16 8" fill="none" ${S}/>
    <ellipse cx="50" cy="46" rx="30" ry="30" fill="#b06ad0" ${S}/>
    <circle cx="36" cy="28" r="4" fill="#d6a3ea"/><circle cx="62" cy="24" r="3" fill="#d6a3ea"/>
    ${eye(39, 48, 9, 3, -3)}${eye(62, 46, 9, -2, 4)}
    <ellipse cx="50" cy="64" rx="5" ry="6" fill="#7d3c98" ${S}/>` },
  { id: 'panda', name: 'Panda Pigro', bg: '#d9f7c9', body: `
    <circle cx="24" cy="27" r="11" fill="#222" ${S}/><circle cx="76" cy="27" r="11" fill="#222" ${S}/>
    <circle cx="50" cy="54" r="32" fill="#fff" ${S}/>
    <ellipse cx="37" cy="48" rx="10" ry="13" fill="#222" transform="rotate(25 37 48)"/>
    <ellipse cx="63" cy="48" rx="10" ry="13" fill="#222" transform="rotate(-25 63 48)"/>
    <path d="M31 49 q6 -4 12 0 M57 49 q6 -4 12 0" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <ellipse cx="50" cy="62" rx="6" ry="4" fill="#222"/>
    <path d="M43 69 q7 4 14 0" fill="none" ${S}/>
    <text x="70" y="30" font-family="Georgia,serif" font-size="12" font-weight="700" fill="#555">z</text><text x="78" y="20" font-family="Georgia,serif" font-size="9" font-weight="700" fill="#777">z</text>` },
  { id: 'volpe', name: 'Volpe Furbetta', bg: '#e0e8ff', body: `
    <path d="M16 44 L22 10 L42 32 Z" fill="#ee6c2b" ${S}/><path d="M84 44 L78 10 L58 32 Z" fill="#ee6c2b" ${S}/>
    <path d="M22 36 L24 18 L35 30Z" fill="#3a2418"/><path d="M78 36 L76 18 L65 30Z" fill="#3a2418"/>
    <path d="M16 46 Q20 26 50 28 Q80 26 84 46 Q76 66 50 86 Q24 66 16 46 Z" fill="#ee6c2b" ${S}/>
    <path d="M26 56 Q40 58 50 86 Q60 58 74 56 Q62 72 50 86 Q38 72 26 56Z" fill="#fff5ea"/>
    ${eye(38, 48, 7, 3, 0)}${eye(62, 48, 7, 3, 0)}
    <path d="M30 42 l12 3 M70 42 l-12 3" ${S} fill="none"/>
    <ellipse cx="50" cy="74" rx="5" ry="4" fill="${K}"/>
    <path d="M44 79 q6 3 12 -1" fill="none" ${S}/>` },
  { id: 'pecora', name: 'Pecora Spettinata', bg: '#ffe8b8', body: `
    <g fill="#fffdf6" ${S}>
      <circle cx="30" cy="34" r="12"/><circle cx="46" cy="26" r="13"/><circle cx="64" cy="28" r="13"/><circle cx="76" cy="42" r="11"/><circle cx="24" cy="50" r="10"/>
    </g>
    <ellipse cx="14" cy="56" rx="10" ry="5" fill="#4a3b33" ${S} transform="rotate(25 14 56)"/><ellipse cx="86" cy="56" rx="10" ry="5" fill="#4a3b33" ${S} transform="rotate(-25 86 56)"/>
    <ellipse cx="50" cy="60" rx="24" ry="26" fill="#4a3b33" ${S}/>
    <g fill="#fffdf6" ${S}><circle cx="40" cy="36" r="9"/><circle cx="54" cy="34" r="9"/><circle cx="64" cy="40" r="7"/></g>
    ${eye(41, 55, 8, 3, 3)}${eye(59, 55, 8, -3, -3)}
    <path d="M44 74 q6 -4 12 0" fill="none" stroke="#fffdf6" stroke-width="2.6" stroke-linecap="round"/>` },
  { id: 'tartaruga', name: 'Tartaruga Sprint', bg: '#ffd9e1', body: `
    <ellipse cx="50" cy="74" rx="38" ry="20" fill="#5aa845" ${S}/>
    <path d="M30 66 l10 -6 l10 6 l10 -6 l10 6" fill="none" stroke="#3d7c2f" stroke-width="3" stroke-linecap="round"/>
    <circle cx="50" cy="44" r="25" fill="#9ed36a" ${S}/>
    ${eye(40, 40, 9, 3, 0)}${eye(61, 40, 9, 3, 0)}
    <path d="M40 54 q10 8 20 0" fill="none" ${S}/>
    <path d="M22 26 q6 -12 20 -10 l-2 7 q-10 -1 -14 7z" fill="#e74c3c" ${S}/>
    <path d="M38 16 l10 -4" ${S}/>` },
];

const byId = Object.fromEntries(AVATARS.map(a => [a.id, a]));
export const avatarName = id => byId[id]?.name || '';
export const randomAvatar = () => AVATARS[Math.floor(Math.random() * AVATARS.length)].id;
export function avatarSVG(id) {
  const a = byId[id] || AVATARS[0];
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="${a.bg}"/>${a.body}</svg>`;
}
// Avatar tondo pronto da inserire nell'HTML
export const avatarHTML = (id, size = 40, cls = '') =>
  `<span class="av ${cls}" style="width:${size}px;height:${size}px">${avatarSVG(id)}</span>`;
