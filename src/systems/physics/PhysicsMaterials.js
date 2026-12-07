export const PHYSICS_MATERIALS = Object.freeze({
  ASPHALT: Object.freeze({ name: 'asphalt', staticFriction: 0.85, dynamicFriction: 0.72, restitution: 0.05 }),
  SIDEWALK: Object.freeze({ name: 'sidewalk', staticFriction: 0.82, dynamicFriction: 0.70, restitution: 0.04 }),
  GRASS: Object.freeze({ name: 'grass', staticFriction: 0.72, dynamicFriction: 0.58, restitution: 0.02 }),
  CONCRETE: Object.freeze({ name: 'concrete', staticFriction: 0.80, dynamicFriction: 0.68, restitution: 0.06 }),
  WALL: Object.freeze({ name: 'wall', staticFriction: 0.45, dynamicFriction: 0.25, restitution: 0.0 }),
  PLAYER: Object.freeze({ name: 'player', staticFriction: 0.78, dynamicFriction: 0.65, restitution: 0.0 }),
  DYNAMIC_PROP: Object.freeze({ name: 'dynamic_prop', staticFriction: 0.62, dynamicFriction: 0.50, restitution: 0.25 })
});

export function combineMaterials(a, b) {
  const ma = a ?? PHYSICS_MATERIALS.CONCRETE;
  const mb = b ?? PHYSICS_MATERIALS.CONCRETE;
  return {
    friction: Math.sqrt(ma.dynamicFriction * mb.dynamicFriction),
    staticFriction: Math.sqrt(ma.staticFriction * mb.staticFriction),
    restitution: Math.min(ma.restitution, mb.restitution)
  };
}
