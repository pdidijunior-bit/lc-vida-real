export const SKIN_TONE_PALETTE = [
  { id: 'castanho_muito_escuro', label: 'Castanho muito escuro', swatchHex: '#3b2419', baseHex: 0x452b1e, sheenHex: 0x6b4330, lipMaleHex: 0x331d19, lipFemaleHex: 0x57282b, roughness: 0.86, sheen: 0.12 },
  { id: 'castanho_escuro_profundo', label: 'Castanho escuro profundo', swatchHex: '#4d2f20', baseHex: 0x593726, sheenHex: 0x7d4e36, lipMaleHex: 0x3f231d, lipFemaleHex: 0x682f32, roughness: 0.87, sheen: 0.12 },
  { id: 'castanho_escuro', label: 'Castanho escuro', swatchHex: '#633c28', baseHex: 0x72462f, sheenHex: 0x945d40, lipMaleHex: 0x4b2921, lipFemaleHex: 0x7a383a, roughness: 0.88, sheen: 0.11 },
  { id: 'castanho_medio_escuro', label: 'Castanho médio-escuro', swatchHex: '#77482f', baseHex: 0x895437, sheenHex: 0xa36443, lipMaleHex: 0x542e24, lipFemaleHex: 0x874142, roughness: 0.89, sheen: 0.11 },
  { id: 'castanho_medio', label: 'Castanho médio', swatchHex: '#8c5636', baseHex: 0xa0633f, sheenHex: 0xa66642, lipMaleHex: 0x5c3326, lipFemaleHex: 0x934a4b, roughness: 0.90, sheen: 0.10 },
  { id: 'castanho_quente', label: 'Castanho quente', swatchHex: '#9d6039', baseHex: 0xb36e42, sheenHex: 0xc98154, lipMaleHex: 0x6b3a29, lipFemaleHex: 0xa1514d, roughness: 0.89, sheen: 0.11 },
  { id: 'castanho_dourado', label: 'Castanho dourado', swatchHex: '#ac7242', baseHex: 0xc2814c, sheenHex: 0xd99962, lipMaleHex: 0x784632, lipFemaleHex: 0xab5c54, roughness: 0.88, sheen: 0.11 },
  { id: 'castanho_claro', label: 'Castanho claro', swatchHex: '#b88255', baseHex: 0xcf9361, sheenHex: 0xe3ac7b, lipMaleHex: 0x84523e, lipFemaleHex: 0xb56660, roughness: 0.88, sheen: 0.10 },
  { id: 'castanho_claro_quente', label: 'Castanho claro quente', swatchHex: '#c48958', baseHex: 0xdc9a65, sheenHex: 0xebb07e, lipMaleHex: 0x8d5743, lipFemaleHex: 0xbe6c66, roughness: 0.87, sheen: 0.10 },
  { id: 'bronzeado', label: 'Tom bronzeado', swatchHex: '#ca8f5f', baseHex: 0xe1a16d, sheenHex: 0xf0b886, lipMaleHex: 0x945d49, lipFemaleHex: 0xc2706b, roughness: 0.87, sheen: 0.10 },
  { id: 'oliva', label: 'Tom oliva', swatchHex: '#c69e74', baseHex: 0xdcb183, sheenHex: 0xebc69a, lipMaleHex: 0x915f52, lipFemaleHex: 0xbc6d6b, roughness: 0.88, sheen: 0.09 },
  { id: 'bege', label: 'Tom bege', swatchHex: '#d9b391', baseHex: 0xf0c7a3, sheenHex: 0xf7d8bc, lipMaleHex: 0xa66f63, lipFemaleHex: 0xc87a7a, roughness: 0.88, sheen: 0.10 },
  { id: 'claro', label: 'Tom claro', swatchHex: '#e5c4a8', baseHex: 0xf9d8bc, sheenHex: 0xffe4ce, lipMaleHex: 0xb3786e, lipFemaleHex: 0xd18285, roughness: 0.89, sheen: 0.10 },
  { id: 'muito_claro', label: 'Tom muito claro', swatchHex: '#f1d9c7', baseHex: 0xffe9d8, sheenHex: 0xfff0e4, lipMaleHex: 0xbe837d, lipFemaleHex: 0xd98c92, roughness: 0.90, sheen: 0.10 }
];

export const SKIN_TONE_MAP = Object.fromEntries(
  SKIN_TONE_PALETTE.map((t) => [t.id, t])
);
