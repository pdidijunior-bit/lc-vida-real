/**
 * Surface Grip & Environmental Interaction Registry for LC-VEHICLES.
 * Maps CollisionSystem `surfaceType` identifiers to tire friction, rolling resistance,
 * loose dust generation, and tire track style.
 */
const SURFACE_PROFILES = Object.freeze({
  asphalt: Object.freeze({
    id: 'asphalt',
    grip: 1.04,
    rollingResistance: 0.013,
    dustFactor: 0.0,
    skidStyle: 'asphalt_skid'
  }),
  concrete: Object.freeze({
    id: 'concrete',
    grip: 1.00,
    rollingResistance: 0.014,
    dustFactor: 0.02,
    skidStyle: 'asphalt_skid'
  }),
  sidewalk: Object.freeze({
    id: 'sidewalk',
    grip: 0.96,
    rollingResistance: 0.015,
    dustFactor: 0.03,
    skidStyle: 'asphalt_skid'
  }),
  paving: Object.freeze({
    id: 'paving',
    grip: 0.94,
    rollingResistance: 0.016,
    dustFactor: 0.05,
    skidStyle: 'asphalt_skid'
  }),
  plaza: Object.freeze({
    id: 'plaza',
    grip: 0.92,
    rollingResistance: 0.016,
    dustFactor: 0.05,
    skidStyle: 'asphalt_skid'
  }),
  dirt: Object.freeze({
    id: 'dirt',
    grip: 0.72,
    rollingResistance: 0.036,
    dustFactor: 1.0,
    skidStyle: 'dirt_rut'
  }),
  grass: Object.freeze({
    id: 'grass',
    grip: 0.65,
    rollingResistance: 0.044,
    dustFactor: 0.68,
    skidStyle: 'dirt_rut'
  })
});

export class SurfaceGripRegistry {
  static getProfile(surfaceType) {
    return SURFACE_PROFILES[surfaceType] ?? SURFACE_PROFILES.asphalt;
  }
}
