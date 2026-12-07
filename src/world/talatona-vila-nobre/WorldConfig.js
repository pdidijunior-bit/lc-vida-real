export const WORLD_CONFIG = Object.freeze({
  units: 'meters',
  seed: 20261205,
  worldBounds: Object.freeze({
    minX: -1820,
    maxX: 1820,
    minZ: -640,
    maxZ: 640,
    yGround: 0
  }),
  heights: Object.freeze({
    soilTop: -0.08,
    grassBaseTop: -0.03,
    asphaltTop: 0.0,
    roadMarkingTop: 0.025,
    pavingTop: 0.06,
    sidewalkTop: 0.14,
    curbTop: 0.18
  }),
  villa: Object.freeze({
    width: 32,
    depth: 26,
    height: 10.4,
    groundHeight: 4.5,
    upperHeight: 4.1,
    garageWidth: 7.4,
    garageDepth: 7.5
  }),
  lot: Object.freeze({
    width: 55,
    depth: 48,
    rearBuffer: 4,
    rowSpacing: 60,
    columnSpacing: 0
  }),
  road: Object.freeze({
    mainWidth: 32,
    mainMedian: 3.2,
    mainSidewalk: 5,
    secondaryWidth: 20,
    secondarySidewalk: 4,
    xRoads: Object.freeze([-1500, -900, -300, 300, 900, 1500]),
    zRoads: Object.freeze([-560, -320, -160, 0, 160, 320, 560]),
    mainX: Object.freeze([-300, 300]),
    mainZ: Object.freeze([0])
  }),
  block: Object.freeze({
    cols: 5,
    rows: 4,
    lotsPerRow: 10,
    rowsPerBlock: 2,
    pitchX: 600,
    pitchZ: 160,
    originX: -1200,
    originZ: -240
  }),
  town: Object.freeze({
    blockCount: 20,
    villasPerBlock: 20,
    totalVillas: 400
  }),
  powerCorridor: Object.freeze({
    x: 1640,
    towerZ: Object.freeze([-380, -130, 130, 380]),
    substation: Object.freeze({ x: 1640, z: 465, halfW: 26, halfD: 26 })
  }),
  timeOfDay: Object.freeze({
    DAY_NIGHT_CYCLE: 'DISABLED',
    lockedTimeNormalized: 0.375,
    lockedDaylight: 1.0
  })
});

export function worldAABB(id, position, size, type = 'object', tags = []) {
  const { x = 0, y = 0, z = 0 } = position;
  const { x: sx = 0.5, y: sy = 0.5, z: sz = 0.5 } = size;
  return Object.freeze({
    id,
    type,
    tags: Object.freeze([...tags]),
    min: Object.freeze([x - sx, y - sy, z - sz]),
    max: Object.freeze([x + sx, y + sy, z + sz]),
    center: Object.freeze([x, y, z]),
    size: Object.freeze([sx * 2, sy * 2, sz * 2])
  });
}
