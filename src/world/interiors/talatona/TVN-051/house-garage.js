/**
 * Modular Private Integrated Garage Builder (7.80m x 7.50m bay at X: 5.20..13.00, Z: -11.00..-3.50).
 * Aligns 1:1 with VillaBuilder exterior garage aperture and driveway ramp at Y = 0.
 * Features porcelain tiled bay floor, wood-slat accent wall with LED light channels,
 * wheel stops, parking stripes, smoked-glass showcase partition into house office/hall,
 * communicating glass/wood door, and animated sectional overhead garage door.
 */
export function buildHouseGarage(b, config, options = {}) {
  const m = b.m;
  const gY = b.stageY + config.groundOffsetY; // 0.24
  const gCeilY = gY + config.groundHeight;    // 4.34
  const g = config.garage;
  const gx0 = g.x0;   // 5.20
  const gx1 = g.x1;   // 13.00
  const gz0 = g.z0;   // -11.00
  const gz1 = g.z1;   // -3.50

  // 1. Porcelain Garage Slab & Walkable Driveway Ramp Link (0.06 -> 0.24)
  b.slab('garage_floor_slab', gx0 - 0.15, gx1 + 0.15, gz0 - 0.05, gz1 + 0.15, b.stageY + 0.14, gY, m.garageFloor, {
    walkable: true,
    solid: true,
    walkableTopY: gY,
    surfaceType: 'garage_floor'
  });

  // Walkable driveway ramp transition connecting driveway (z = -13.40, y = 0.06) to garage bay (z = -11.00, y = 0.24)
  b.addWalkableRect('garage_entry_ramp', gx0, gx1, -13.40, gz0, gY, {
    ramp: { axis: 'z', start: -13.40, end: gz0, yStart: b.stageY + 0.06, yEnd: gY },
    surfaceType: 'garage_ramp'
  });

  // 2. Garage Ceiling + Linear LED Lighting Channels
  b.slab('garage_ceiling_slab', gx0 - 0.15, gx1 + 0.15, gz0 - 0.05, gz1 + 0.15, gCeilY - 0.06, gCeilY + 0.04, m.garageWall);
  b.box('garage_led_left', [gx0 + 1.55, gCeilY - 0.07, -7.25], [0.12, 0.04, 5.6], m.ledCove);
  b.box('garage_led_right', [gx1 - 1.55, gCeilY - 0.07, -7.25], [0.12, 0.04, 5.6], m.ledCove);
  b.box('garage_led_rear', [g.doorCenterX, gCeilY - 0.07, gz1 - 0.65], [5.8, 0.04, 0.12], m.ledCove);

  // 3. Parking Bay Markings & Concrete Wheel Stops
  b.box('garage_bay_stripe_l', [6.75, gY + 0.008, -7.25], [0.09, 0.014, 5.4], m.garageStripe);
  b.box('garage_bay_stripe_r', [11.45, gY + 0.008, -7.25], [0.09, 0.014, 5.4], m.garageStripe);
  b.box('garage_bay_stripe_front', [g.doorCenterX, gY + 0.008, -4.55], [4.79, 0.014, 0.09], m.garageStripe);
  b.box('garage_wheel_stop_l', [8.15, gY + 0.055, -4.72], [0.85, 0.11, 0.22], m.trim, { collide: true, category: 'interior_wheel_stop' });
  b.box('garage_wheel_stop_r', [10.05, gY + 0.055, -4.72], [0.85, 0.11, 0.22], m.trim, { collide: true, category: 'interior_wheel_stop' });

  // 4. Right Solid Garage Wall (X = 13.00) & Rear Wood-Slat Accent Wall (Z = -3.50)
  b.wallZ('garage_east_wall', gz0, gz1, gY, gCeilY, gx1, 0.26, m.garageWall);
  b.wallX('garage_rear_wall', gx0, gx1, gY, gCeilY, gz1, 0.26, m.garageWall);

  // Architectural Wood Slat Panels & Storage Workbench on Rear Wall
  for (let sx = gx0 + 0.65; sx <= gx1 - 0.65; sx += 0.36) {
    b.box(`garage_slat_${sx.toFixed(2)}`, [sx, gY + 2.25, gz1 - 0.16], [0.12, 3.60, 0.05], m.woodSlat);
  }
  b.box('garage_storage_bench', [g.doorCenterX, gY + 0.46, gz1 - 0.48], [3.60, 0.92, 0.68], m.trim, {
    collide: true,
    category: 'interior_cabinet'
  });
  b.box('garage_storage_led', [g.doorCenterX, gY + 0.96, gz1 - 0.22], [3.50, 0.04, 0.06], m.ledCove);

  // 5. Left Partition Wall (X = 5.20): Smoked-Glass Showcase Window + Communicating House Door
  // Allows seeing the parked vehicle directly from inside the house office/gallery!
  b.segmentedWallZ(
    'garage_house_showcase_wall',
    gz0,
    gz1,
    gY,
    gCeilY,
    gx0,
    0.26,
    m.garageWall,
    [
      { z0: -9.85, z1: -6.30, y0: gY + 0.55, y1: gY + 3.25, solidGlaze: true },
      { z0: -5.85, z1: -4.15, y0: gY, y1: gY + 2.55, solidGlaze: false }
    ]
  );
  b.windowPaneZ('garage_showcase_glass', -9.85, -6.30, gY + 0.55, gY + 3.25, gx0, m.smokedGlass ?? m.windowGlass);

  // Communicating sliding/hinged door between House Interior (X < 5.20) & Private Garage (X > 5.20)
  const commDoor = b.interiorDoor({
    id: 'door_garagem_casa',
    label: 'Porta Casa ↔ Garagem',
    axis: 'z',
    x: gx0,
    z: -5.00,
    y0: gY,
    width: 1.65,
    height: 2.52,
    doorMat: m.smokedGlass ?? m.doorLeaf
  });
  commDoor.requiresPropertyKey = true;
  commDoor.isGarageAccess = true;

  // 6. Animated Exterior Sectional Overhead Garage Door (X: 5.40..12.80, Z: -10.95)
  const garageDoor = b.sectionalGarageDoor({
    id: 'garage_main_door',
    label: 'Portão da Garagem',
    cx: g.doorCenterX,
    z: g.doorZ,
    y0: gY,
    height: g.doorHeight,
    width: g.doorWidth,
    startOpen: Boolean(options.garageDoorOpen)
  });

  return {
    garageDoor,
    communicatingDoor: commDoor,
    parkSpotLocal: [...g.parkSpotLocal],
    parkYawLocal: g.parkYawLocal
  };
}
