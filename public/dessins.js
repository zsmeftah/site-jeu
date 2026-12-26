// Les petits animaux et les icônes, en SVG.
export const ANIMALS = { ours: 'Ours', lapin: 'Lapin', grenouille: 'Grenouille', chat: 'Chat', panda: 'Panda', renard: 'Renard', poussin: 'Poussin', pingouin: 'Pingouin' };
export function critter(id) {
  const f = `url(#g-${id})`, eye = (x, y) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#23202F"/><circle cx="${x + 1.2}" cy="${y - 1.3}" r="1.2" fill="#fff"/>`, eyes = eye(29, 44) + eye(51, 44);
  const cheeks = '<ellipse cx="22" cy="52" rx="4.6" ry="3" fill="#FF5C7A" opacity=".45"/><ellipse cx="58" cy="52" rx="4.6" ry="3" fill="#FF5C7A" opacity=".45"/>';
  const head = `<ellipse cx="40" cy="46" rx="28" ry="25" fill="${f}"/>`, paws = (c = f) => `<ellipse cx="25" cy="71" rx="8" ry="6" fill="${c}"/><ellipse cx="55" cy="71" rx="8" ry="6" fill="${c}"/>`;
  const line = d => `<path d="${d}" fill="none" stroke="#23202F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ears = (c, i) => `<circle cx="19" cy="26" r="10" fill="${c}"/><circle cx="61" cy="26" r="10" fill="${c}"/><circle cx="19" cy="26" r="5" fill="${i}"/><circle cx="61" cy="26" r="5" fill="${i}"/>`;
  const points = i => `<path d="M14 40L15 13q1-3 4-1l17 13z" fill="${f}"/><path d="M66 40L65 13q-1-3-4-1L44 25z" fill="${f}"/><path d="M19 31l1-11 9 7z" fill="${i}"/><path d="M61 31l-1-11-9 7z" fill="${i}"/>`;
  const A = {
    ours: () => `${ears(f, '#FFE0AE')}${head}<ellipse cx="40" cy="54" rx="11" ry="8" fill="#FFE9C9"/><ellipse cx="40" cy="50.5" rx="3.6" ry="2.6" fill="#23202F"/>${line('M36 56q4 4 8 0')}${eyes}${cheeks}${paws()}`,
    lapin: () => `<ellipse cx="29" cy="17" rx="7" ry="17" fill="${f}" transform="rotate(-8 29 17)"/><ellipse cx="51" cy="17" rx="7" ry="17" fill="${f}" transform="rotate(8 51 17)"/><ellipse cx="29" cy="18" rx="3" ry="11" fill="#fff" opacity=".7" transform="rotate(-8 29 17)"/><ellipse cx="51" cy="18" rx="3" ry="11" fill="#fff" opacity=".7" transform="rotate(8 51 17)"/>${head}<ellipse cx="40" cy="50" rx="3" ry="2.2" fill="#C73A6B"/>${line('M34 55q3 3 6 0q3 3 6 0')}${eyes}${cheeks}${paws()}`,
    grenouille: () => `<circle cx="24" cy="25" r="11" fill="${f}"/><circle cx="56" cy="25" r="11" fill="${f}"/>${head}<circle cx="24" cy="25" r="7" fill="#fff"/><circle cx="56" cy="25" r="7" fill="#fff"/>${eye(25, 26)}${eye(55, 26)}${line('M27 49q13 12 26 0')}${cheeks}${paws()}`,
    chat: () => `${points('#FFB3D0')}${head}<path d="M37.5 49h5L40 52z" fill="#C73A6B"/>${line('M34 55q3 3 6 0q3 3 6 0')}${line('M8 46l9 2M8 55l9-2M72 46l-9 2M72 55l-9-2')}${eyes}${paws()}`,
    panda: () => `${ears('#34323F', '#34323F')}${head}<ellipse cx="28" cy="45" rx="8" ry="9.500" fill="#34323F" transform="rotate(18 28 45)"/><ellipse cx="52" cy="45" rx="8" ry="9.500" fill="#34323F" transform="rotate(-18 52 45)"/><circle cx="29" cy="44" r="3.600" fill="#fff"/><circle cx="51" cy="44" r="3.600" fill="#fff"/><circle cx="29.600" cy="44.500" r="2" fill="#23202F"/><circle cx="50.400" cy="44.500" r="2" fill="#23202F"/><ellipse cx="40" cy="53" rx="3.600" ry="2.600" fill="#23202F"/>${line('M36 58q4 4 8 0')}${paws('#34323F')}`,
    renard: () => `${points('#5A2A1B')}${head}<path d="M13 50q12-6 27 6q15-12 27-6q-4 21-27 21T13 50z" fill="#FFF3E6"/><ellipse cx="40" cy="56" rx="4" ry="3" fill="#23202F"/>${line('M35 62q5 4 10 0')}${eyes}${paws()}`,
    poussin: () => `<path d="M34 24q-3-10 4-12q-1 5 3 6q1-6 7-5q-4 4-2 11z" fill="${f}"/>${head}<path d="M33 51q7-6 14 0q-7 9-14 0z" fill="#FF8A1F"/>${line('M34 51.500h12')}${eyes}${cheeks}${paws('#FF9F3A')}`,
    pingouin: () => `${head}<path d="M40 40q-6-13-16-7q-8 7-2 21q6 13 18 13t18-13q6-14-2-21q-10-6-16 7z" fill="#fff"/><path d="M34 51q6-5 12 0q-6 8-12 0z" fill="#FFA62B"/>${eyes}${cheeks}${paws('#FFA62B')}`,
    intrus: () => `<path d="M12 40a28 28 0 0 1 56 0v33l-7-5-7 5-7-5-7 5-7-5-7 5-7-5-7 5z" fill="${f}" stroke="#D5DBEA" stroke-width="2" stroke-linejoin="round"/>${eye(31, 42)}${eye(49, 42)}<ellipse cx="40" cy="53" rx="4" ry="5" fill="#23202F"/>${cheeks}`,
    q: () => `${head}${paws()}<text x="40" y="58" text-anchor="middle" font-size="34" font-weight="800" fill="#fff">?</text>`
  };
  return `<svg viewBox="0 0 80 80" aria-hidden="true">${A[id]()}</svg>`;
}
export const STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.800l3 6.500 7.100.8-5.300 4.800 1.500 7L12 17.300l-6.300 3.600 1.500-7L1.900 9.100 9 8.300z" fill="#FFC21A" stroke="#fff" stroke-width="1.800" stroke-linejoin="round"/></svg>';
export const CROWN = '<svg class="crown" viewBox="0 0 40 26" aria-hidden="true"><path d="M4 23L2 6l10 7 8-11 8 11 10-7-2 17z" fill="#FFC21A" stroke="#fff" stroke-width="2.400" stroke-linejoin="round"/></svg>';
export const DICE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2.200"/><circle cx="8.500" cy="8.500" r="1.700" fill="currentColor"/><circle cx="15.500" cy="15.500" r="1.700" fill="currentColor"/><circle cx="15.500" cy="8.500" r="1.700" fill="currentColor"/><circle cx="8.500" cy="15.500" r="1.700" fill="currentColor"/></svg>';
export const LIGHTS = '<span class="lights" aria-hidden="true"><i></i><i></i><i></i></span>';
