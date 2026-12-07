import { WORLD_CONFIG } from '../WorldConfig.js';
import { RoadZones } from '../roads/RoadZones.js';

export const URBAN_FACILITIES = Object.freeze([
  // NORTH-WEST OUTER (bx = -1200, facing South rotY = PI)
  {
    id: 'clinic_horizonte',
    name: 'Clínica Privada Horizonte',
    category: 'medical_clinic',
    type: 'healthcare_facility',
    zone: 'NORTH_WEST_OUTER',
    position: { x: -1402, y: 0, z: -438 },
    rotationY: Math.PI,
    dimensions: { width: 46, depth: 32, height: 10.5 },
    floors: 2,
    parcelBounds: { minX: -1472, maxX: -1332, minZ: -534, maxZ: -342 },
    access: {
      mainEntrance: { x: -1402, z: -366 },
      pedestrianAccess: true,
      emergencyAccess: { x: -1358, z: -380 },
      serviceAccess: { x: -1445, z: -505 }
    },
    parking: { spaces: 24, accessibleSpaces: 3, ambulanceBay: true },
    futureCapabilities: ['medical_appointments', 'diagnostics', 'emergency_triage']
  },
  {
    id: 'church_contemporanea',
    name: 'Igreja Luz de Talatona',
    category: 'religious_contemporary',
    type: 'religious_facility',
    zone: 'NORTH_WEST_OUTER',
    position: { x: -1204, y: 0, z: -438 },
    rotationY: Math.PI,
    dimensions: { width: 44, depth: 58, height: 26 },
    floors: 2,
    parcelBounds: { minX: -1304, maxX: -1104, minZ: -534, maxZ: -342 },
    access: {
      mainEntrance: { x: -1204, z: -364 },
      pedestrianAccess: true,
      emergencyAccess: false,
      serviceAccess: { x: -1240, z: -512 }
    },
    parking: { spaces: 42, accessibleSpaces: 4 },
    futureCapabilities: ['religious_services', 'community_events']
  },
  {
    id: 'store_convenience',
    name: 'Conveniência & Serviços Vila Nobre',
    category: 'commercial_convenience',
    type: 'commercial_store',
    zone: 'NORTH_WEST_OUTER',
    position: { x: -1004, y: 0, z: -438 },
    rotationY: Math.PI,
    dimensions: { width: 34, depth: 24, height: 7.2 },
    floors: 1,
    parcelBounds: { minX: -1076, maxX: -932, minZ: -534, maxZ: -342 },
    access: {
      mainEntrance: { x: -1004, z: -378 },
      pedestrianAccess: true,
      emergencyAccess: false,
      serviceAccess: { x: -960, z: -502 }
    },
    parking: { spaces: 20, accessibleSpaces: 2 },
    futureCapabilities: ['retail_sales', 'quick_services']
  },

  // NORTH-WEST INNER (bx = -600, facing South rotY = PI)
  {
    id: 'traffic_police_hq',
    name: 'Sede da Polícia de Viação e Trânsito',
    category: 'traffic_police',
    type: 'law_enforcement_facility',
    zone: 'NORTH_WEST_INNER',
    position: { x: -604, y: 0, z: -440 },
    rotationY: Math.PI,
    dimensions: { width: 540, depth: 192, height: 15.5 },
    floors: 3,
    parcelBounds: { minX: -876, maxX: -332, minZ: -538, maxZ: -342 },
    access: {
      mainEntrance: { x: -756, z: -348 },
      pedestrianAccess: true,
      emergencyAccess: { x: -570, z: -348 },
      serviceAccess: { x: -405, z: -348 }
    },
    parking: {
      spaces: 120,
      patrolBays: 36,
      motorcycleBays: 20,
      inspectionBays: 8,
      impoundSpaces: 44,
      coveredBays: 16
    },
    futureCapabilities: [
      'patrol_dispatch',
      'vehicle_checkout',
      'vehicle_impound',
      'vehicle_inspection',
      'traffic_enforcement'
    ]
  },

  // NORTH CENTER (bx = 0, facing South rotY = PI)
  {
    id: 'hospital_talatona',
    name: 'Complexo Hospitalar Talatona',
    category: 'reference_hospital',
    type: 'hospital',
    zone: 'NORTH_CENTER',
    position: { x: -141, y: 0, z: -440 },
    rotationY: Math.PI,
    dimensions: { width: 108, depth: 68, height: 22 },
    floors: 4,
    parcelBounds: { minX: -268, maxX: -14, minZ: -538, maxZ: -342 },
    access: {
      mainEntrance: { x: -150, z: -358 },
      pedestrianAccess: true,
      emergencyAccess: { x: -64, z: -362 },
      serviceAccess: { x: -242, z: -522 }
    },
    parking: { spaces: 68, visitorSpaces: 44, staffSpaces: 24, accessibleSpaces: 6, ambulanceBay: true },
    futureCapabilities: ['emergency_care', 'consultations', 'inpatient_ward', 'ambulance_dispatch']
  },
  {
    id: 'administration_talatona',
    name: 'Administração do Condomínio Talatona Vila Nobre',
    category: 'condominium_administration',
    type: 'government_facility',
    zone: 'NORTH_CENTER',
    position: { x: 141, y: 0, z: -440 },
    rotationY: Math.PI,
    dimensions: { width: 72, depth: 46, height: 17.5 },
    floors: 3,
    parcelBounds: { minX: 14, maxX: 268, minZ: -538, maxZ: -342 },
    access: {
      mainEntrance: { x: 141, z: -364 },
      pedestrianAccess: true,
      emergencyAccess: { x: 245, z: -410 },
      serviceAccess: { x: 235, z: -518 }
    },
    parking: { spaces: 58, visitorSpaces: 36, adminSpaces: 22, accessibleSpaces: 4 },
    futureCapabilities: [
      'business_registration',
      'license_issuance',
      'document_services',
      'permit_requests',
      'commercial_management'
    ]
  },

  // NORTH-EAST INNER (bx = +600, facing South rotY = PI)
  {
    id: 'supermarket_kwanza',
    name: 'Mercado Kwanza',
    category: 'supermarket',
    type: 'hypermarket',
    zone: 'NORTH_EAST_INNER',
    position: { x: 474, y: 0, z: -439 },
    rotationY: Math.PI,
    dimensions: { width: 94, depth: 58, height: 13.5 },
    floors: 1,
    parcelBounds: { minX: 334, maxX: 614, minZ: -536, maxZ: -342 },
    access: {
      mainEntrance: { x: 474, z: -366 },
      pedestrianAccess: true,
      emergencyAccess: false,
      serviceAccess: { x: 586, z: -522 }
    },
    parking: { spaces: 84, accessibleSpaces: 6, loadingDocks: 3 },
    futureCapabilities: ['grocery_retail', 'supply_delivery', 'commercial_employment']
  },
  {
    id: 'snackbar_urbano',
    name: 'Snack-Bar Avenida 24',
    category: 'snack_bar_urban',
    type: 'food_and_leisure',
    zone: 'NORTH_EAST_INNER',
    position: { x: 691, y: 0, z: -438 },
    rotationY: Math.PI,
    dimensions: { width: 28, depth: 20, height: 6.4 },
    floors: 1,
    parcelBounds: { minX: 634, maxX: 748, minZ: -534, maxZ: -342 },
    access: {
      mainEntrance: { x: 691, z: -378 },
      pedestrianAccess: true,
      emergencyAccess: false,
      serviceAccess: { x: 691, z: -505 }
    },
    parking: { spaces: 14, accessibleSpaces: 2 },
    futureCapabilities: ['fast_food', 'outdoor_seating']
  },
  {
    id: 'store_tech',
    name: 'Kwanza Tech & Eletrónica',
    category: 'commercial_tech',
    type: 'commercial_store',
    zone: 'NORTH_EAST_INNER',
    position: { x: 820, y: 0, z: -438 },
    rotationY: Math.PI,
    dimensions: { width: 32, depth: 26, height: 9.2 },
    floors: 2,
    parcelBounds: { minX: 764, maxX: 876, minZ: -534, maxZ: -342 },
    access: {
      mainEntrance: { x: 820, z: -378 },
      pedestrianAccess: true,
      emergencyAccess: false,
      serviceAccess: { x: 820, z: -510 }
    },
    parking: { spaces: 16, accessibleSpaces: 2 },
    futureCapabilities: ['electronics_retail', 'tech_support']
  },

  // NORTH-EAST OUTER (bx = +1200, facing South rotY = PI)
  {
    id: 'clinic_vitalis',
    name: 'Clínica Médica Vitalis',
    category: 'medical_clinic',
    type: 'healthcare_facility',
    zone: 'NORTH_EAST_OUTER',
    position: { x: 1001, y: 0, z: -438 },
    rotationY: Math.PI,
    dimensions: { width: 48, depth: 34, height: 13.5 },
    floors: 3,
    parcelBounds: { minX: 926, maxX: 1076, minZ: -534, maxZ: -342 },
    access: {
      mainEntrance: { x: 1001, z: -368 },
      pedestrianAccess: true,
      emergencyAccess: { x: 1044, z: -380 },
      serviceAccess: { x: 960, z: -508 }
    },
    parking: { spaces: 26, accessibleSpaces: 3, ambulanceBay: true },
    futureCapabilities: ['medical_appointments', 'specialist_care']
  },
  {
    id: 'supermarket_novacompra',
    name: 'Nova Compra Hiper',
    category: 'supermarket',
    type: 'hypermarket',
    zone: 'NORTH_EAST_OUTER',
    position: { x: 1287, y: 0, z: -439 },
    rotationY: Math.PI,
    dimensions: { width: 106, depth: 62, height: 14.5 },
    floors: 1,
    parcelBounds: { minX: 1100, maxX: 1474, minZ: -536, maxZ: -342 },
    access: {
      mainEntrance: { x: 1287, z: -366 },
      pedestrianAccess: true,
      emergencyAccess: false,
      serviceAccess: { x: 1435, z: -522 }
    },
    parking: { spaces: 110, accessibleSpaces: 8, loadingDocks: 4 },
    futureCapabilities: ['grocery_retail', 'supply_delivery', 'commercial_employment']
  },

  // SOUTH-WEST OUTER (bx = -1200, facing North rotY = 0)
  {
    id: 'snackbar_palmeira',
    name: 'Kiosque & Snack-Bar da Palmeira',
    category: 'snack_bar_tropical',
    type: 'food_and_leisure',
    zone: 'SOUTH_WEST_OUTER',
    position: { x: -1402, y: 0, z: 438 },
    rotationY: 0,
    dimensions: { width: 30, depth: 22, height: 6.2 },
    floors: 1,
    parcelBounds: { minX: -1472, maxX: -1332, minZ: 342, maxZ: 534 },
    access: {
      mainEntrance: { x: -1402, z: 376 },
      pedestrianAccess: true,
      emergencyAccess: false,
      serviceAccess: { x: -1402, z: 505 }
    },
    parking: { spaces: 18, accessibleSpaces: 2 },
    futureCapabilities: ['fast_food', 'outdoor_seating']
  },
  {
    id: 'clinic_premium_talatona',
    name: 'Clínica Premium Talatona',
    category: 'medical_clinic',
    type: 'healthcare_facility',
    zone: 'SOUTH_WEST_OUTER',
    position: { x: -1214, y: 0, z: 438 },
    rotationY: 0,
    dimensions: { width: 52, depth: 36, height: 14.0 },
    floors: 3,
    parcelBounds: { minX: -1304, maxX: -1124, minZ: 342, maxZ: 534 },
    access: {
      mainEntrance: { x: -1214, z: 366 },
      pedestrianAccess: true,
      emergencyAccess: { x: -1160, z: 378 },
      serviceAccess: { x: -1260, z: 510 }
    },
    parking: { spaces: 32, accessibleSpaces: 4, ambulanceBay: true },
    futureCapabilities: ['medical_appointments', 'executive_checkup']
  },
  {
    id: 'store_furniture',
    name: 'Casa Nobre Mobiliário & Design',
    category: 'commercial_furniture',
    type: 'commercial_store',
    zone: 'SOUTH_WEST_OUTER',
    position: { x: -1013, y: 0, z: 438 },
    rotationY: 0,
    dimensions: { width: 46, depth: 30, height: 10.2 },
    floors: 2,
    parcelBounds: { minX: -1096, maxX: -930, minZ: 342, maxZ: 534 },
    access: {
      mainEntrance: { x: -1013, z: 374 },
      pedestrianAccess: true,
      emergencyAccess: false,
      serviceAccess: { x: -960, z: 515 }
    },
    parking: { spaces: 24, accessibleSpaces: 2, loadingDocks: 1 },
    futureCapabilities: ['furniture_retail', 'interior_design']
  },

  // SOUTH-WEST INNER (bx = -600, facing North rotY = 0)
  {
    id: 'used_car_auction',
    name: 'Centro de Leilões Automóveis Talatona',
    category: 'automotive_auction',
    type: 'commercial_automotive',
    zone: 'SOUTH_WEST_INNER',
    position: { x: -684, y: 0, z: 440 },
    rotationY: 0,
    dimensions: { width: 90, depth: 60, height: 16.5 },
    floors: 2,
    parcelBounds: { minX: -874, maxX: -494, minZ: 342, maxZ: 538 },
    access: {
      mainEntrance: { x: -684, z: 366 },
      pedestrianAccess: true,
      emergencyAccess: { x: -575, z: 370 },
      serviceAccess: { x: -575, z: 518 }
    },
    parking: { spaces: 96, displayLotSpaces: 44, visitorSpaces: 52, accessibleSpaces: 4 },
    futureCapabilities: ['vehicle_auction', 'vehicle_inspection', 'dealership_trade']
  },
  {
    id: 'store_apparel',
    name: 'Atelier Moda & Estilo',
    category: 'commercial_apparel',
    type: 'commercial_store',
    zone: 'SOUTH_WEST_INNER',
    position: { x: -403, y: 0, z: 438 },
    rotationY: 0,
    dimensions: { width: 38, depth: 28, height: 9.8 },
    floors: 2,
    parcelBounds: { minX: -472, maxX: -334, minZ: 342, maxZ: 534 },
    access: {
      mainEntrance: { x: -403, z: 374 },
      pedestrianAccess: true,
      emergencyAccess: false,
      serviceAccess: { x: -370, z: 512 }
    },
    parking: { spaces: 20, accessibleSpaces: 2 },
    futureCapabilities: ['fashion_retail']
  },

  // SOUTH CENTER (bx = 0, facing North rotY = 0)
  {
    id: 'bar_miradouro',
    name: 'Miradouro Lounge Bar',
    category: 'reference_bar',
    type: 'food_and_leisure',
    zone: 'SOUTH_CENTER',
    position: { x: -138, y: 0, z: 438 },
    rotationY: 0,
    dimensions: { width: 42, depth: 30, height: 9.2 },
    floors: 1,
    parcelBounds: { minX: -266, maxX: -10, minZ: 342, maxZ: 534 },
    access: {
      mainEntrance: { x: -138, z: 368 },
      pedestrianAccess: true,
      emergencyAccess: false,
      serviceAccess: { x: -230, z: 510 }
    },
    parking: { spaces: 42, accessibleSpaces: 3 },
    futureCapabilities: ['bar_service', 'hospitality', 'social_events']
  },
  {
    id: 'clinic_bem_estar',
    name: 'Centro Clínico Bem-Estar',
    category: 'medical_clinic',
    type: 'healthcare_facility',
    zone: 'SOUTH_CENTER',
    position: { x: 140, y: 0, z: 438 },
    rotationY: 0,
    dimensions: { width: 50, depth: 34, height: 10.8 },
    floors: 2,
    parcelBounds: { minX: 14, maxX: 266, minZ: 342, maxZ: 534 },
    access: {
      mainEntrance: { x: 140, z: 368 },
      pedestrianAccess: true,
      emergencyAccess: { x: 210, z: 378 },
      serviceAccess: { x: 64, z: 512 }
    },
    parking: { spaces: 44, accessibleSpaces: 4, ambulanceBay: true },
    futureCapabilities: ['medical_appointments', 'wellness_therapy', 'diagnostics']
  },

  // SOUTH-EAST INNER (bx = +600, facing North rotY = 0)
  {
    id: 'hospital_nova_vida',
    name: 'Centro Médico e Hospitalar Nova Vida',
    category: 'reference_hospital',
    type: 'hospital',
    zone: 'SOUTH_EAST_INNER',
    position: { x: 484, y: 0, z: 440 },
    rotationY: 0,
    dimensions: { width: 102, depth: 72, height: 26 },
    floors: 5,
    parcelBounds: { minX: 334, maxX: 634, minZ: 342, maxZ: 538 },
    access: {
      mainEntrance: { x: 484, z: 360 },
      pedestrianAccess: true,
      emergencyAccess: { x: 582, z: 365 },
      serviceAccess: { x: 370, z: 522 }
    },
    parking: { spaces: 76, visitorSpaces: 50, staffSpaces: 26, accessibleSpaces: 6, ambulanceBay: true },
    futureCapabilities: ['emergency_care', 'consultations', 'surgery_unit', 'ambulance_dispatch']
  },
  {
    id: 'church_classica',
    name: 'Igreja São Lucas da Vila',
    category: 'religious_classic_modern',
    type: 'religious_facility',
    zone: 'SOUTH_EAST_INNER',
    position: { x: 766, y: 0, z: 440 },
    rotationY: 0,
    dimensions: { width: 40, depth: 56, height: 30 },
    floors: 2,
    parcelBounds: { minX: 658, maxX: 874, minZ: 342, maxZ: 538 },
    access: {
      mainEntrance: { x: 766, z: 366 },
      pedestrianAccess: true,
      emergencyAccess: false,
      serviceAccess: { x: 820, z: 512 }
    },
    parking: { spaces: 48, accessibleSpaces: 4 },
    futureCapabilities: ['religious_services', 'community_events']
  },

  // SOUTH-EAST OUTER (bx = +1200, facing North rotY = 0)
  {
    id: 'supermarket_supermais',
    name: 'SuperMais Angola',
    category: 'supermarket',
    type: 'hypermarket',
    zone: 'SOUTH_EAST_OUTER',
    position: { x: 1120, y: 0, z: 439 },
    rotationY: 0,
    dimensions: { width: 100, depth: 60, height: 14.0 },
    floors: 1,
    parcelBounds: { minX: 930, maxX: 1310, minZ: 342, maxZ: 536 },
    access: {
      mainEntrance: { x: 1120, z: 366 },
      pedestrianAccess: true,
      emergencyAccess: false,
      serviceAccess: { x: 1270, z: 522 }
    },
    parking: { spaces: 116, accessibleSpaces: 8, loadingDocks: 4 },
    futureCapabilities: ['grocery_retail', 'supply_delivery', 'commercial_employment']
  }
]);

export const WEST_VILLA_EXPANSION_SLOTS = Object.freeze([
  // Facing East (+X) onto West Boulevard x = -1500 (rotY = -Math.PI / 2)
  // Between Z roads [-560, -320], [-320, -160], [-160, 0], [0, 160], [160, 320], [320, 560]
  { id: 'VE01', lotId: 'LE01', cx: -1542, cz: -492, rotationY: -Math.PI / 2, styleIndex: 0, variant: 'cantilever' },
  { id: 'VE02', lotId: 'LE02', cx: -1542, cz: -432, rotationY: -Math.PI / 2, styleIndex: 1, variant: 'terracotta' },
  { id: 'VE03', lotId: 'LE03', cx: -1542, cz: -268, rotationY: -Math.PI / 2, styleIndex: 2, variant: 'courtyard' },
  { id: 'VE04', lotId: 'LE04', cx: -1542, cz: -212, rotationY: -Math.PI / 2, styleIndex: 3, variant: 'cantilever' },
  { id: 'VE05', lotId: 'LE05', cx: -1542, cz: -114, rotationY: -Math.PI / 2, styleIndex: 4, variant: 'terracotta' },
  { id: 'VE06', lotId: 'LE06', cx: -1542, cz: -56, rotationY: -Math.PI / 2, styleIndex: 0, variant: 'courtyard' },
  { id: 'VE07', lotId: 'LE07', cx: -1542, cz: 56, rotationY: -Math.PI / 2, styleIndex: 1, variant: 'cantilever' },
  { id: 'VE08', lotId: 'LE08', cx: -1542, cz: 114, rotationY: -Math.PI / 2, styleIndex: 2, variant: 'terracotta' },
  { id: 'VE09', lotId: 'LE09', cx: -1542, cz: 212, rotationY: -Math.PI / 2, styleIndex: 3, variant: 'courtyard' },
  { id: 'VE10', lotId: 'LE10', cx: -1542, cz: 268, rotationY: -Math.PI / 2, styleIndex: 4, variant: 'cantilever' },
  { id: 'VE11', lotId: 'LE11', cx: -1542, cz: 432, rotationY: -Math.PI / 2, styleIndex: 0, variant: 'terracotta' },
  { id: 'VE12', lotId: 'LE12', cx: -1542, cz: 492, rotationY: -Math.PI / 2, styleIndex: 1, variant: 'courtyard' }
]);

export class UrbanLayout {
  static getFacilities() {
    return URBAN_FACILITIES;
  }

  static getFacilityById(id) {
    return URBAN_FACILITIES.find(f => f.id === id) ?? null;
  }

  static getWestVillaExpansionSlots() {
    return WEST_VILLA_EXPANSION_SLOTS;
  }

  static computeMinVillaDistance(facility, lots = []) {
    let minD = Infinity;
    const b = facility.parcelBounds;
    for (let i = 0; i < lots.length; i++) {
      const l = lots[i];
      const dx = Math.max(0, b.minX - l.maxX, l.minX - b.maxX);
      const dz = Math.max(0, b.minZ - l.maxZ, l.minZ - b.maxZ);
      const d = Math.hypot(dx, dz);
      if (d < minD) minD = d;
    }
    return minD;
  }

  static getRoadCorridors() {
    return RoadZones.getRoadCorridors();
  }

  static getWorldSummary(lots = []) {
    return URBAN_FACILITIES.map(f => ({
      ...f,
      minDistanceToVillas: Number(this.computeMinVillaDistance(f, lots).toFixed(2)),
      parcelAreaM2: (f.parcelBounds.maxX - f.parcelBounds.minX) * (f.parcelBounds.maxZ - f.parcelBounds.minZ)
    }));
  }

  static validateConfigBounds() {
    const wb = WORLD_CONFIG.worldBounds;
    for (const f of URBAN_FACILITIES) {
      const p = f.parcelBounds;
      if (p.minX < wb.minX || p.maxX > wb.maxX || p.minZ < wb.minZ || p.maxZ > wb.maxZ) {
        throw new Error(`Instalação ${f.id} fora dos limites do mundo.`);
      }
    }
    return true;
  }
}
