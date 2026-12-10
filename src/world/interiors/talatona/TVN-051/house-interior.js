/**
 * Modular Ground + Upper Architectural Interior & Private Rear Pool Deck Builder.
 * Strictly aligned at Y = 0 inside VillaBuilder's Ground [-15.76..15.76, -10.76..14.76]
 * and Upper [-15.36..14.56, -10.26..13.96] envelopes with sealed corners and anchored balustrades.
 */
export function buildHouseInterior(b, config, options = {}) {
  const m = b.m;
  const stageY = b.stageY; // 0.0
  const gY = stageY + config.groundOffsetY;           // 0.24
  const gCeilY = gY + config.groundHeight;            // 4.34
  const uY = gCeilY + config.slabThickness;           // 4.74
  const uCeilY = uY + config.upperHeight;             // 8.84
  const roofTopY = uCeilY + config.roofThickness;     // 8.92
  const floorBaseY = stageY + 0.14;

  const { gMinX, gMaxX, gMinZ, gMaxZ, uMinX, uMaxX, uMinZ, uMaxZ } = config;
  const variant = options.archetype ?? {};
  const hasPool = variant.hasPool !== false;
  const reverseStair = Boolean(variant.reverseStair);
  const fourSuitesUpper = Boolean(variant.fourSuitesUpper);

  // 1. GROUND FLOOR WALKABLE SLAB (excludes garage bay slab which uses porcelain tile)
  b.slab('ground_slab_main', gMinX - 0.18, 5.15, gMinZ - 0.18, gMaxZ + 0.18, floorBaseY, gY, m.floorGround, {
    walkable: true,
    solid: true,
    surfaceType: 'interior_floor'
  });
  b.slab('ground_slab_east_rear', 5.15, gMaxX + 0.18, -3.50, gMaxZ + 0.18, floorBaseY, gY, m.floorGround, {
    walkable: true,
    solid: true,
    surfaceType: 'interior_floor'
  });

  // 2. PRIVATE REAR TERRACE, POOL DECK & REAL LOT GARDEN CONNECTION (Y = 0.04 .. 0.24)
  // Built directly onto the real 55x48m walled lot (Z: 15.0..23.35) — zero sky void!
  b.slab('rear_terrace_deck', -15.6, 4.6, 14.95, 19.2, stageY + 0.02, gY, m.terracePaving, {
    walkable: true,
    solid: true,
    surfaceType: 'interior_terrace'
  });
  // Wide garden steps down from terrace (0.24) to lot courtyard (0.06)
  b.slab('rear_terrace_step_1', -10.8, -1.0, 19.2, 19.85, stageY + 0.01, stageY + 0.15, m.terracePaving, { walkable: true });
  b.slab('rear_courtyard_patio', -15.6, 4.6, 19.85, 23.35, stageY + 0.01, stageY + 0.06, m.terracePaving, { walkable: true });

  if (hasPool) {
    // Private Swimming Pool on Right-Rear Courtyard (X: +5.2..+15.4, Z: +15.3..+22.8)
    b.slab('pool_coping_deck', 4.6, 16.0, 14.95, 23.35, stageY + 0.02, gY, m.terracePaving, {
      walkable: false,
      surfaceType: 'interior_terrace'
    });
    // Walkable pool perimeter deck strips (prevent falling into basin collider while keeping coping walkable)
    b.addWalkableRect('pool_walk_north', 4.6, 16.0, 14.95, 16.0, gY, { surfaceType: 'interior_terrace' });
    b.addWalkableRect('pool_walk_south', 4.6, 16.0, 22.1, 23.35, gY, { surfaceType: 'interior_terrace' });
    b.addWalkableRect('pool_walk_west', 4.6, 5.8, 16.0, 22.1, gY, { surfaceType: 'interior_terrace' });
    b.addWalkableRect('pool_walk_east', 14.8, 16.0, 16.0, 22.1, gY, { surfaceType: 'interior_terrace' });
    // Pool tiled basin & luminous turquoise water surface
    b.slab('pool_basin_tile', 5.85, 14.75, 16.05, 22.05, stageY + 0.03, stageY + 0.14, m.poolTile);
    b.box('pool_water_surface', [10.30, stageY + 0.195, 19.05], [8.85, 0.05, 5.95], m.poolWater);
    b.addColliderBox('pool_water_guard', [10.30, stageY + 0.45, 19.05], [8.80, 0.75, 5.90], {
      category: 'interior_pool',
      cameraBlocks: false,
      noStepUp: true
    });
    // Poolside timber sun-lounger plinths
    b.box('pool_lounger_1', [1.8, gY + 0.14, 17.6], [1.8, 0.24, 0.85], m.woodSlat);
    b.box('pool_lounger_2', [1.8, gY + 0.14, 16.3], [1.8, 0.24, 0.85], m.woodSlat);
  } else {
    b.slab('rear_garden_extension', 4.6, 16.0, 14.95, 23.35, stageY + 0.01, stageY + 0.04, m.gardenGrass, { walkable: true });
  }
  // Fill remaining rear lot corners seamlessly up to lot boundary walls (-27.2..+27.2, Z <= 23.65)
  b.slab('rear_lot_lawn_w', -27.15, -15.6, 15.0, 23.65, stageY + 0.005, stageY + 0.04, m.gardenGrass, { walkable: true });
  b.slab('rear_lot_lawn_e', 16.0, 27.15, 15.0, 23.65, stageY + 0.005, stageY + 0.04, m.gardenGrass, { walkable: true });
  b.balustradeX('rear_terrace_guard_w', -15.55, -10.8, gY, 19.12, 1.00);
  b.balustradeX('rear_terrace_guard_e', -1.0, 4.55, gY, 19.12, 1.00);

  // 3. GROUND FLOOR PERIMETER WALL LINERS (Aligned 100% to VillaBuilder Exterior Openings!)
  // 3A. Front Wall (Z = -10.76, X = -15.76 .. +5.15 — Garage spans +5.20..+13.00!)
  b.segmentedWallX(
    'front_wall_ground',
    gMinX,
    5.15,
    gY,
    gCeilY,
    gMinZ,
    0.26,
    m.wall,
    [
      { x0: -13.8, x1: -9.8, y0: gY + 0.90, y1: gY + 3.25, solidGlaze: true },
      { x0: -6.2, x1: -2.6, y0: gY, y1: gY + 3.40, solidGlaze: false },
      { x0: -0.8, x1: 2.8, y0: gY + 0.90, y1: gY + 3.25, solidGlaze: true }
    ]
  );
  b.windowPaneX('front_win_living_g', -13.8, -9.8, gY + 0.90, gY + 3.25, gMinZ);
  b.windowPaneX('front_win_office_g', -0.8, 2.8, gY + 0.90, gY + 3.25, gMinZ);
  // East front stub beside garage (X = +13.00 .. +15.76)
  b.wallX('front_wall_east_garage_stub', 13.0, gMaxX, gY, gCeilY, gMinZ, 0.26, m.wall);

  // Animated Front Entrance Social Door inside portal (-6.2 .. -2.6, centered at -4.4)
  b.wallX('front_door_sidelight_l', -6.2, -5.8, gY, gY + 3.40, gMinZ, 0.24, m.trim);
  b.wallX('front_door_sidelight_r', -3.0, -2.6, gY, gY + 3.40, gMinZ, 0.24, m.trim);
  b.wallX('front_door_transom_bar', -5.8, -3.0, gY + 2.95, gY + 3.40, gMinZ, 0.24, m.trim);
  const frontDoor = b.interiorDoor({
    id: 'door_principal',
    label: 'Porta Principal da Vivenda',
    axis: 'x',
    x: -4.4,
    z: gMinZ,
    y0: gY,
    width: 2.80,
    height: 2.95,
    isExteriorPortal: true
  });
  frontDoor.requiresPropertyKey = true;

  // 3B. Left Ground Wall (X = -15.76) matching VillaBuilder left windows (-4.5..0.5, 5.0..9.8)
  b.segmentedWallZ(
    'left_wall_ground',
    gMinZ,
    gMaxZ,
    gY,
    gCeilY,
    gMinX,
    0.26,
    m.wall,
    [
      { z0: -4.5, z1: 0.5, y0: gY + 0.90, y1: gY + 3.20, solidGlaze: true },
      { z0: 5.0, z1: 9.8, y0: gY + 0.90, y1: gY + 3.20, solidGlaze: true }
    ]
  );
  b.windowPaneZ('left_win_living_g', -4.5, 0.5, gY + 0.90, gY + 3.20, gMinX);
  b.windowPaneZ('left_win_dining_g', 5.0, 9.8, gY + 0.90, gY + 3.20, gMinX);

  // 3C. Rear Ground Wall (Z = +14.76) matching VillaBuilder rear sliding portals & kitchen window
  b.segmentedWallX(
    'rear_wall_ground',
    gMinX,
    gMaxX,
    gY,
    gCeilY,
    gMaxZ,
    0.26,
    m.wall,
    [
      { x0: -12.4, x1: -7.6, y0: gY, y1: gY + 3.20, solidGlaze: false },
      { x0: -4.2, x1: 1.4, y0: gY, y1: gY + 3.20, solidGlaze: false },
      { x0: 6.2, x1: 10.8, y0: gY + 1.00, y1: gY + 3.20, solidGlaze: true }
    ]
  );
  b.slidingGlassDoor({
    id: 'sliding_patio_jantar',
    label: 'Porta de Vidro (Sala de Jantar → Terraço)',
    axis: 'x',
    x: -10.0,
    z: gMaxZ,
    y0: gY,
    width: 4.80,
    height: 3.20,
    startOpen: false
  });
  b.slidingGlassDoor({
    id: 'sliding_patio_cozinha',
    label: 'Porta de Vidro (Cozinha → Piscina)',
    axis: 'x',
    x: -1.4,
    z: gMaxZ,
    y0: gY,
    width: 5.60,
    height: 3.20,
    startOpen: false
  });
  b.windowPaneX('rear_win_service_g', 6.2, 10.8, gY + 1.00, gY + 3.20, gMaxZ);

  // 3D. Right Ground Wall (X = +15.76) matching VillaBuilder right window (4.5..9.5) + garage flank
  b.segmentedWallZ(
    'right_wall_ground',
    gMinZ,
    gMaxZ,
    gY,
    gCeilY,
    gMaxX,
    0.26,
    m.wall,
    [
      { z0: 4.5, z1: 9.5, y0: gY + 0.90, y1: gY + 3.20, solidGlaze: true }
    ]
  );
  b.windowPaneZ('right_win_wc_g', 4.5, 9.5, gY + 0.90, gY + 3.20, gMaxX);

  // 4. UPPER FLOOR PERIMETER WALL LINERS (Strictly inside VillaBuilder upper envelope!)
  // 4A. Upper Front Wall (Z = -10.26) matching VillaBuilder upper openings
  b.segmentedWallX(
    'front_wall_upper',
    uMinX,
    uMaxX,
    uY,
    uCeilY,
    uMinZ,
    0.24,
    m.wall,
    [
      { x0: -13.8, x1: -9.4, y0: uY + 0.80, y1: uY + 3.25, solidGlaze: true },
      { x0: -6.4, x1: -1.8, y0: uY, y1: uY + 3.25, solidGlaze: false },
      { x0: 0.2, x1: 4.0, y0: uY + 0.80, y1: uY + 3.25, solidGlaze: true },
      { x0: 6.6, x1: 12.0, y0: uY + 0.80, y1: uY + 3.25, solidGlaze: true }
    ]
  );
  b.windowPaneX('front_win_atrium_u', -13.8, -9.4, uY + 0.80, uY + 3.25, uMinZ);
  b.slidingGlassDoor({
    id: 'sliding_varanda_superior',
    label: 'Porta de Vidro (Varanda Superior)',
    axis: 'x',
    x: -4.1,
    z: uMinZ,
    y0: uY,
    width: 4.60,
    height: 3.25,
    startOpen: false
  });
  b.windowPaneX('front_win_hall_u', 0.2, 4.0, uY + 0.80, uY + 3.25, uMinZ);
  b.windowPaneX('front_win_bed3_u', 6.6, 12.0, uY + 0.80, uY + 3.25, uMinZ);

  // 4B. Upper Left Wall (X = -15.36) matching VillaBuilder (-3.5..1.5)
  b.segmentedWallZ(
    'left_wall_upper',
    uMinZ,
    uMaxZ,
    uY,
    uCeilY,
    uMinX,
    0.24,
    m.wall,
    [
      { z0: -3.5, z1: 1.5, y0: uY + 0.85, y1: uY + 3.20, solidGlaze: true }
    ]
  );
  b.windowPaneZ('left_win_mezz_u', -3.5, 1.5, uY + 0.85, uY + 3.20, uMinX);

  // 4C. Upper Rear Wall (Z = +13.96) matching VillaBuilder (-12.0..-7.2, -2.4..2.4, 6.8..11.6)
  b.segmentedWallX(
    'rear_wall_upper',
    uMinX,
    uMaxX,
    uY,
    uCeilY,
    uMaxZ,
    0.24,
    m.wall,
    [
      { x0: -12.0, x1: -7.2, y0: uY + 0.80, y1: uY + 3.20, solidGlaze: true },
      { x0: -2.4, x1: 2.4, y0: uY + 0.80, y1: uY + 3.20, solidGlaze: true },
      { x0: 6.8, x1: 11.6, y0: uY + 0.80, y1: uY + 3.20, solidGlaze: true }
    ]
  );
  b.windowPaneX('rear_win_suite_u', -12.0, -7.2, uY + 0.80, uY + 3.20, uMaxZ);
  b.windowPaneX('rear_win_closet_u', -2.4, 2.4, uY + 0.80, uY + 3.20, uMaxZ);
  b.windowPaneX('rear_win_bed2_u', 6.8, 11.6, uY + 0.80, uY + 3.20, uMaxZ);

  // 4D. Upper Right Wall (X = +14.56) matching VillaBuilder (3.5..8.5)
  b.segmentedWallZ(
    'right_wall_upper',
    uMinZ,
    uMaxZ,
    uY,
    uCeilY,
    uMaxX,
    0.24,
    m.wall,
    [
      { z0: 3.5, z1: 8.5, y0: uY + 0.85, y1: uY + 3.20, solidGlaze: true }
    ]
  );
  b.windowPaneZ('right_win_wc_u', 3.5, 8.5, uY + 0.85, uY + 3.20, uMaxX);

  // Sealed Double-Height Atrium Spandrel Band (gCeilY .. uY) bridging corner cleanly
  b.wallZ('atrium_window_spandrel', -10.8, 4.35, gCeilY, uY, -15.54, 0.36, m.trim);
  b.wallX('atrium_front_spandrel', -15.8, -6.6, gCeilY, uY, -10.50, 0.36, m.trim);
  // Corner structural pilasters eliminating any hairline seam at outer wall junctions
  for (const [cx, cz] of [[gMinX, gMinZ], [gMinX, gMaxZ], [gMaxX, gMaxZ], [uMinX, uMinZ], [uMaxX, uMaxZ]]) {
    b.box(`corner_pilaster_${cx}_${cz}`, [cx, gY + 4.25, cz], [0.28, 8.55, 0.28], m.wall);
  }

  // 5. GROUND FLOOR PARTITIONS, OFFICE GALLERY, KITCHEN & SERVICE ROOMS
  // Hall <-> Living Room (X = -6.8) & Hall <-> Corridor (Z = -4.8)
  b.segmentedWallZ('part_hall_living', gMinZ, -4.8, gY, gCeilY, -6.8, 0.24, m.wall, [
    { z0: -9.8, z1: -5.8, y0: gY, y1: gY + 3.30, solidGlaze: false }
  ]);
  b.segmentedWallX('part_hall_corridor', -6.8, -1.8, gY, gCeilY, -4.8, 0.24, m.wall, [
    { x0: -5.8, x1: -2.4, y0: gY, y1: gY + 3.30, solidGlaze: false }
  ]);
  b.segmentedWallZ('part_hall_office', gMinZ, -3.5, gY, gCeilY, -1.8, 0.24, m.wall, [
    { z0: -8.6, z1: -7.1, y0: gY, y1: gY + 2.52, solidGlaze: false }
  ]);
  b.interiorDoor({ id: 'door_escritorio', label: 'Porta do Escritório', axis: 'z', x: -1.8, z: -7.85, y0: gY, width: 1.40, height: 2.50 });
  b.wallX('part_office_south', -1.8, 5.15, gY, gCeilY, -3.5, 0.24, m.wall);
  b.baseboardX(-15.6, 5.1, gY, gMinZ + 0.14);
  b.baseboardZ(gMinZ, gMaxZ, gY, gMinX + 0.14);

  // Living Room <-> Dining Feature Wall (Z = +4.2) + Wood Slat & Walnut Accent Panel
  b.segmentedWallX('part_living_dining', gMinX, -6.8, gY, gCeilY, 4.2, 0.26, m.wall, [
    { x0: -13.8, x1: -10.2, y0: gY, y1: gY + 3.35, solidGlaze: false }
  ]);
  b.box('living_feature_accent', [-8.4, gY + 2.0, 4.02], [2.8, 3.85, 0.08], m.accentWall);
  b.box('living_feature_band', [-8.4, gY + 1.85, 4.06], [1.6, 3.2, 0.04], m.wallGradientBand);

  // Dining <-> Kitchen Open Arch (X = -6.8, Z = +4.2..+14.76)
  b.segmentedWallZ('part_dining_kitchen', 4.2, gMaxZ, gY, gCeilY, -6.8, 0.24, m.wall, [
    { z0: 5.4, z1: 10.6, y0: gY, y1: gY + 3.35, solidGlaze: false }
  ]);

  // Kitchen <-> Corridor (Z = +4.2, X = -6.8..+4.6)
  b.segmentedWallX('part_kitchen_north', -6.8, 4.6, gY, gCeilY, 4.2, 0.24, m.wall, [
    { x0: -5.8, x1: -2.2, y0: gY, y1: gY + 3.25, solidGlaze: false },
    { x0: 1.4, x1: 4.0, y0: gY, y1: gY + 3.25, solidGlaze: false }
  ]);

  // Kitchen Island & Gourmet Counter Shells
  b.box('kitchen_island_base', [-0.7, gY + 0.44, 8.6], [4.2, 0.88, 1.3], m.doorLeaf, { collide: true, category: 'interior_counter' });
  b.box('kitchen_island_top', [-0.7, gY + 0.92, 8.6], [4.35, 0.08, 1.44], m.kitchenShell, { collide: true, category: 'interior_counter' });
  b.box('kitchen_back_counter', [4.05, gY + 0.45, 9.6], [0.92, 0.90, 8.2], m.doorLeaf, { collide: true, category: 'interior_counter' });
  b.box('kitchen_back_top', [4.05, gY + 0.93, 9.6], [0.98, 0.08, 8.26], m.kitchenShell, { collide: true, category: 'interior_counter' });

  // Pantry (X = +4.6..+9.8, Z = +9.2..+14.76)
  b.wallZ('part_kitchen_pantry', 4.2, gMaxZ, gY, gCeilY, 4.6, 0.24, m.wall);
  b.segmentedWallX('part_pantry_north', 4.6, 9.8, gY, gCeilY, 9.2, 0.24, m.wall, [
    { x0: 6.5, x1: 7.9, y0: gY, y1: gY + 2.5, solidGlaze: false }
  ]);
  b.interiorDoor({ id: 'door_despensa', label: 'Porta da Despensa', axis: 'x', x: 7.2, z: 9.2, y0: gY, width: 1.35, height: 2.48 });

  // Laundry (X = +9.8..+15.76, Z = +9.2..+14.76)
  b.wallZ('part_pantry_laundry', 9.2, gMaxZ, gY, gCeilY, 9.8, 0.24, m.wall);
  b.segmentedWallX('part_laundry_north', 9.8, gMaxX, gY, gCeilY, 9.2, 0.24, m.wall, [
    { x0: 11.9, x1: 13.3, y0: gY, y1: gY + 2.5, solidGlaze: false }
  ]);
  b.interiorDoor({ id: 'door_lavandaria', label: 'Porta da Lavandaria', axis: 'x', x: 12.6, z: 9.2, y0: gY, width: 1.35, height: 2.48 });

  // Social WC (X = +9.8..+15.76, Z = +2.6..+9.2)
  b.wallX('part_wc_social_north', 9.8, gMaxX, gY, gCeilY, 2.6, 0.24, m.wall);
  b.segmentedWallZ('part_wc_social_west', 2.6, 9.2, gY, gCeilY, 9.8, 0.24, m.wall, [
    { z0: 4.9, z1: 6.3, y0: gY, y1: gY + 2.5, solidGlaze: false }
  ]);
  b.interiorDoor({ id: 'door_wc_social', label: 'Porta do WC Social', axis: 'z', x: 9.8, z: 5.6, y0: gY, width: 1.35, height: 2.48 });
  b.box('wc_social_vanity', [14.95, gY + 0.44, 7.6], [0.85, 0.88, 1.9], m.bathCeramic, { collide: true, category: 'interior_counter' });

  // Lounge / Wine Gallery behind garage (X = +5.8..+15.76, Z = -3.5..+2.6)
  b.box('lounge_bar_counter', [14.9, gY + 0.48, -0.4], [0.9, 0.96, 3.6], m.woodSlat, { collide: true, category: 'interior_counter' });

  // 6. L-SHAPED ARCHITECTURAL STAIRCASE (Ground 0.24 -> Mid 2.49 -> Upper 4.74)
  const midY = (gY + uY) * 0.5; // 2.49
  const xFlightStart = reverseStair ? 3.6 : -1.6;
  const xFlightEnd = reverseStair ? -1.6 : 3.6;
  const landingX0 = reverseStair ? -3.75 : 3.6;
  const landingX1 = reverseStair ? -1.6 : 5.75;

  b.stairFlightX({
    id: 'stair_flight_1',
    xStart: xFlightStart,
    xEnd: xFlightEnd,
    z0: -3.2,
    z1: -1.35,
    yStart: gY,
    yEnd: midY,
    steps: 10
  });
  b.slab('stair_mid_landing', landingX0, landingX1, -3.25, 1.35, midY - 0.16, midY, m.stairTread, {
    walkable: true,
    solid: false,
    surfaceType: 'interior_stairs'
  });
  b.stairFlightX({
    id: 'stair_flight_2',
    xStart: xFlightEnd,
    xEnd: xFlightStart,
    z0: -0.55,
    z1: 1.30,
    yStart: midY,
    yEnd: uY,
    steps: 10
  });
  b.wallZ('stair_feature_back', -3.45, 1.45, gY, uCeilY, reverseStair ? -3.85 : 5.85, 0.26, m.accentWall);
  b.box('stair_feature_trim', [reverseStair ? -3.68 : 5.68, (gY + uCeilY) * 0.5, -1.0], [0.06, uCeilY - gY - 0.6, 4.2], m.wallGradientBand);

  // 7. UPPER FLOOR STRUCTURAL SLAB (Walkable around Open Atrium & Stairwell)
  b.slab('upper_slab_north_center', -6.8, 5.8, uMinZ - 0.18, -3.3, gCeilY, uY, m.floorUpper, {
    walkable: true,
    solid: true
  });
  b.slab('upper_slab_west_bridge', -6.8, -1.8, -3.3, 4.2, gCeilY, uY, m.floorUpper, {
    walkable: true,
    solid: true
  });
  b.slab('upper_slab_south_wing', uMinX - 0.18, uMaxX + 0.18, 4.2, uMaxZ + 0.18, gCeilY, uY, m.floorUpper, {
    walkable: true,
    solid: true
  });
  b.slab('upper_slab_east_wing', 5.8, uMaxX + 0.18, uMinZ - 0.18, 4.2, gCeilY, uY, m.floorUpper, {
    walkable: true,
    solid: true
  });
  b.slab('upper_slab_center_south', -1.8, 5.8, 1.35, 4.2, gCeilY, uY, m.floorUpper, {
    walkable: true,
    solid: true
  });

  // Walkable Upper Balcony aligned atop VillaBuilder Balcony (uY = 4.74)
  b.addWalkableRect('upper_front_balcony_walk', -8.3, 3.9, -13.7, -10.3, uY, {
    surfaceType: 'interior_terrace'
  });

  // Anchored Mezzanine & Stairwell Glass Balustrades
  b.balustradeZ('mezzanine_atrium_rail_z', -10.18, 4.18, uY, -6.72, 1.05);
  b.balustradeX('mezzanine_atrium_rail_x', uMinX + 0.15, -6.72, uY, 4.18, 1.05);
  b.balustradeX('stairwell_rail_north', -1.75, 5.75, uY, -3.32, 1.05);
  b.balustradeX('stairwell_rail_south', -1.75, 5.75, uY, 1.36, 1.05);

  // 8. UPPER FLOOR PARTITIONS & DOORS (Strictly within uMinX..uMaxX, uMinZ..uMaxZ)
  b.wallX('upper_suite_north_wall', uMinX, -6.8, uY, uCeilY, 4.2, 0.24, m.wall);
  b.segmentedWallZ('upper_suite_east_wall', 4.2, uMaxZ, uY, uCeilY, -6.8, 0.24, m.wall, [
    { z0: 5.1, z1: 6.5, y0: uY, y1: uY + 2.5, solidGlaze: false },
    { z0: 9.6, z1: 12.0, y0: uY, y1: uY + 2.85, solidGlaze: false }
  ]);
  b.interiorDoor({ id: 'door_suite', label: 'Porta da Suíte Principal', axis: 'z', x: -6.8, z: 5.8, y0: uY, width: 1.35, height: 2.48 });
  b.box('suite_molding_panel_1', [-12.6, uY + 1.9, uMaxZ - 0.18], [2.4, 3.1, 0.06], m.wallGradientBand);
  b.box('suite_molding_panel_2', [-9.8, uY + 1.9, uMaxZ - 0.18], [2.4, 3.1, 0.06], m.wallGradientBand);

  // Closet da Suíte
  b.wallX('upper_closet_north_wall', -6.8, 0.6, uY, uCeilY, 8.0, 0.24, m.wall);
  b.box('closet_wardrobe_west', [-6.25, uY + 1.3, 12.7], [0.75, 2.6, 2.2], m.doorLeaf, { collide: true, category: 'interior_cabinet' });
  b.box('closet_wardrobe_north', [-3.0, uY + 1.3, 8.45], [5.8, 2.6, 0.72], m.doorLeaf, { collide: true, category: 'interior_cabinet' });

  // WC da Suíte
  b.wallX('upper_wc_suite_north_wall', 0.6, 6.4, uY, uCeilY, 8.0, 0.24, m.wall);
  b.segmentedWallZ('upper_wc_suite_west_wall', 8.0, uMaxZ, uY, uCeilY, 0.6, 0.24, m.wall, [
    { z0: 10.2, z1: 11.6, y0: uY, y1: uY + 2.5, solidGlaze: false }
  ]);
  b.interiorDoor({ id: 'door_wc_suite', label: 'Porta do WC da Suíte', axis: 'z', x: 0.6, z: 10.9, y0: uY, width: 1.35, height: 2.48 });
  b.box('wc_suite_vanity', [3.4, uY + 0.44, uMaxZ - 0.55], [3.6, 0.88, 0.82], m.bathCeramic, { collide: true, category: 'interior_counter' });
  b.box('wc_suite_shower_glass', [5.1, uY + 1.25, 11.2], [2.2, 2.5, 0.06], m.glass, { collide: true, category: 'interior_glass' });

  // East Wing Bedrooms & Upper Bath
  b.wallZ('upper_wc_suite_east_wall', 8.0, uMaxZ, uY, uCeilY, 6.4, 0.24, m.wall);
  b.segmentedWallZ('upper_east_corridor_wall', uMinZ, 8.0, uY, uCeilY, 6.4, 0.24, m.wall, [
    { z0: -6.9, z1: -5.5, y0: uY, y1: uY + 2.5, solidGlaze: false },
    { z0: 0.1, z1: 1.5, y0: uY, y1: uY + 2.5, solidGlaze: false },
    { z0: 5.7, z1: 7.1, y0: uY, y1: uY + 2.5, solidGlaze: false }
  ]);
  b.interiorDoor({ id: 'door_quarto_3', label: 'Porta do Quarto 3', axis: 'z', x: 6.4, z: -6.2, y0: uY, width: 1.35, height: 2.48 });
  b.interiorDoor({ id: 'door_wc_superior', label: 'Porta do WC Superior', axis: 'z', x: 6.4, z: 0.8, y0: uY, width: 1.35, height: 2.48 });
  b.interiorDoor({ id: 'door_quarto_2', label: 'Porta do Quarto 2', axis: 'z', x: 6.4, z: 6.4, y0: uY, width: 1.35, height: 2.48 });
  b.wallX('upper_bed3_wc_div', 6.4, uMaxX, uY, uCeilY, -2.4, 0.24, m.wall);
  b.wallX('upper_wc_bed2_div', 6.4, uMaxX, uY, uCeilY, 4.2, 0.24, m.wall);
  b.box('wc_superior_vanity', [uMaxX - 0.58, uY + 0.44, 0.9], [0.85, 0.88, 2.0], m.bathCeramic, { collide: true, category: 'interior_counter' });

  if (fourSuitesUpper) {
    // Optional 4th Upper Study / Junior Suite partition on North Mezzanine East wing
    b.segmentedWallZ('upper_junior_suite_wall', uMinZ, -3.3, uY, uCeilY, 0.2, 0.22, m.wall, [
      { z0: -6.4, z1: -5.0, y0: uY, y1: uY + 2.5, solidGlaze: false }
    ]);
    b.interiorDoor({ id: 'door_suite_junior', label: 'Porta da Suíte Júnior', axis: 'z', x: 0.2, z: -5.7, y0: uY, width: 1.35, height: 2.48 });
  }

  // 9. ARCHITECTURAL LED COVES & SEALED CEILING SLAB
  b.coveCeilingLightRect(-14.4, -7.8, -9.2, 3.2, uCeilY);
  b.coveCeilingLightRect(-5.8, 3.6, 5.2, 13.4, gCeilY);
  b.coveCeilingLightRect(-14.2, -7.8, 5.2, 13.0, uCeilY);
  b.coveCeilingLightRect(7.2, 13.8, 5.2, 13.0, uCeilY);

  b.slab('upper_ceiling_roof', uMinX - 0.20, uMaxX + 0.20, uMinZ - 0.20, uMaxZ + 0.20, uCeilY - 0.04, roofTopY, m.ceiling, {
    walkable: false,
    solid: true,
    category: 'interior_ceiling'
  });

  const entrySpawnWorld = b.localToWorldPoint([-4.4, gY, -8.8]);
  const exitDoorWorld = b.localToWorldPoint([-4.4, gY, -10.2]);
  const originPt = b.localToWorldPoint([0, gY, 0]);
  const inwardPt = b.localToWorldPoint([0, gY, 1]);
  const entrySpawnYaw = Math.atan2(inwardPt[0] - originPt[0], inwardPt[2] - originPt[2]);

  return {
    frontDoor,
    entrySpawnWorld,
    entrySpawnYaw,
    exitDoorWorld
  };
}
