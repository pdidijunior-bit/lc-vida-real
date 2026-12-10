export const TVN051_CONFIG = Object.freeze({
  propertyId: 'TVN-051',
  archetypeId: 'tvn_resort_pool',
  width: 32.0,
  depth: 26.0,
  // Ground interior wall bounds aligned inside VillaBuilder ground envelope (-16..16, -11..15)
  gMinX: -15.76,
  gMaxX: 15.76,
  gMinZ: -10.76,
  gMaxZ: 14.76,
  // Upper interior wall bounds aligned strictly inside VillaBuilder asymmetric upper bounds (-15.6..14.8, -10.5..14.2)
  uMinX: -15.36,
  uMaxX: 14.56,
  uMinZ: -10.26,
  uMaxZ: 13.96,
  groundOffsetY: 0.24,
  groundHeight: 4.10,
  slabThickness: 0.40,
  upperHeight: 4.10,
  roofThickness: 0.08,
  garage: Object.freeze({
    x0: 5.20,
    x1: 13.00,
    z0: -11.00,
    z1: -3.50,
    doorCenterX: 9.10,
    doorZ: -10.95,
    doorWidth: 7.40,
    doorHeight: 3.10,
    parkSpotLocal: [9.10, 0.24, -7.25],
    parkYawLocal: 0,
    communicatingDoorLocal: [5.20, 0.24, -5.00]
  })
});

export function getTVN051Rooms(stageY = 0.0) {
  const gY = stageY + TVN051_CONFIG.groundOffsetY;
  const uY = gY + TVN051_CONFIG.groundHeight + TVN051_CONFIG.slabThickness;
  return [
    { id: 'hall_entrada', label: 'Hall de Entrada', floor: 'ground', bounds: [-6.8, -1.8, gY, -10.76, -4.8] },
    { id: 'sala_estar', label: 'Sala de Estar (Pé-Direito Duplo)', floor: 'ground', bounds: [-15.76, -6.8, gY, -10.76, 4.2] },
    { id: 'escritorio', label: 'Escritório & Galeria da Garagem', floor: 'ground', bounds: [-1.8, 5.05, gY, -10.76, -3.5] },
    { id: 'garagem_privada', label: 'Garagem Privada Integrada', floor: 'ground', bounds: [5.20, 13.00, gY, -11.00, -3.50] },
    { id: 'sala_jantar', label: 'Sala de Jantar', floor: 'ground', bounds: [-15.76, -6.8, gY, 4.2, 14.76] },
    { id: 'cozinha_ilha', label: 'Cozinha Gourmet com Ilha', floor: 'ground', bounds: [-6.8, 4.6, gY, 4.2, 14.76] },
    { id: 'despensa', label: 'Despensa', floor: 'ground', bounds: [4.6, 9.8, gY, 9.2, 14.76] },
    { id: 'lavandaria', label: 'Lavandaria', floor: 'ground', bounds: [9.8, 15.76, gY, 9.2, 14.76] },
    { id: 'wc_social', label: 'WC Social', floor: 'ground', bounds: [9.8, 15.76, gY, 2.6, 9.2] },
    { id: 'lounge_bar', label: 'Lounge / Bar Interior', floor: 'ground', bounds: [5.8, 15.76, gY, -3.5, 2.6] },
    { id: 'escada_principal', label: 'Escadaria Arquitetónica', floor: 'stair', bounds: [-1.8, 5.8, gY, -3.3, 1.4] },
    { id: 'terraco_traseiro', label: 'Terraço Lounge & Piscina', floor: 'ground', bounds: [-15.8, 15.0, gY, 15.0, 22.8] },
    { id: 'galeria_familiar', label: 'Mezanino / Sala Íntima Superior', floor: 'upper', bounds: [-6.8, 5.8, uY, -10.26, 4.2] },
    { id: 'varanda_superior', label: 'Varanda Panorâmica Superior', floor: 'upper', bounds: [-8.0, 3.8, uY, -13.6, -10.5] },
    { id: 'suite_principal', label: 'Suíte Principal', floor: 'upper', bounds: [-15.36, -6.8, uY, 4.2, 13.96] },
    { id: 'closet_suite', label: 'Closet da Suíte', floor: 'upper', bounds: [-6.8, 0.6, uY, 8.0, 13.96] },
    { id: 'wc_suite', label: 'WC da Suíte Principal', floor: 'upper', bounds: [0.6, 6.4, uY, 8.0, 13.96] },
    { id: 'corredor_superior', label: 'Corredor Superior', floor: 'upper', bounds: [-1.8, 6.4, uY, -10.26, 8.0] },
    { id: 'quarto_2', label: 'Quarto 2', floor: 'upper', bounds: [6.4, 14.56, uY, 4.2, 13.96] },
    { id: 'wc_superior', label: 'WC Partilhado Superior', floor: 'upper', bounds: [6.4, 14.56, uY, -2.4, 4.2] },
    { id: 'quarto_3', label: 'Quarto 3', floor: 'upper', bounds: [6.4, 14.56, uY, -10.26, -2.4] }
  ];
}

export function getTVN051FurnitureAnchors(stageY = 0.0) {
  const gY = stageY + TVN051_CONFIG.groundOffsetY;
  const uY = gY + TVN051_CONFIG.groundHeight + TVN051_CONFIG.slabThickness;
  return [
    {
      slotId: 'living_main_sofa',
      roomId: 'sala_estar',
      category: 'seating',
      label: 'Espaço Sofá Principal',
      localPosition: [-11.2, gY, -3.2],
      rotationY: 0,
      bounds: { w: 4.2, d: 3.4, h: 1.0 }
    },
    {
      slotId: 'living_coffee_table',
      roomId: 'sala_estar',
      category: 'table',
      label: 'Espaço Mesa de Centro',
      localPosition: [-11.2, gY, -1.0],
      rotationY: 0,
      bounds: { w: 1.6, d: 1.1, h: 0.45 }
    },
    {
      slotId: 'dining_table_set',
      roomId: 'sala_jantar',
      category: 'dining',
      label: 'Espaço Mesa de Jantar (8 Lugares)',
      localPosition: [-11.4, gY, 9.4],
      rotationY: 0,
      bounds: { w: 3.0, d: 1.4, h: 0.78 }
    },
    {
      slotId: 'office_desk',
      roomId: 'escritorio',
      category: 'desk',
      label: 'Espaço Secretária Executiva',
      localPosition: [1.6, gY, -7.2],
      rotationY: Math.PI,
      bounds: { w: 2.2, d: 1.0, h: 0.76 }
    },
    {
      slotId: 'mezzanine_lounge',
      roomId: 'galeria_familiar',
      category: 'seating',
      label: 'Espaço Poltronas do Mezanino',
      localPosition: [-2.4, uY, -7.2],
      rotationY: 0,
      bounds: { w: 2.8, d: 2.0, h: 0.9 }
    },
    {
      slotId: 'master_king_bed',
      roomId: 'suite_principal',
      category: 'bed',
      label: 'Espaço Cama King Suíte',
      localPosition: [-11.2, uY, 10.8],
      rotationY: Math.PI,
      bounds: { w: 2.4, d: 2.3, h: 1.2 }
    },
    {
      slotId: 'bedroom_2_bed',
      roomId: 'quarto_2',
      category: 'bed',
      label: 'Espaço Cama Quarto 2',
      localPosition: [10.6, uY, 10.2],
      rotationY: Math.PI,
      bounds: { w: 2.0, d: 2.1, h: 1.1 }
    },
    {
      slotId: 'bedroom_3_bed',
      roomId: 'quarto_3',
      category: 'bed',
      label: 'Espaço Cama Quarto 3',
      localPosition: [10.6, uY, -6.2],
      rotationY: 0,
      bounds: { w: 2.0, d: 2.1, h: 1.1 }
    }
  ];
}
