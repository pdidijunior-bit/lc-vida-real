import { SurfaceGripRegistry } from '../environment/SurfaceGripRegistry.js';

/**
 * 4-Corner Suspension Solver:
 * - Independent Front Double-Wishbone + Rear 4-Link Coil Springs & Anti-Roll Bars
 * - Probes ground height & surface type under each wheel using CollisionSystem.getGroundInfo
 * - Outputs per-wheel normal loads (N), wheel travel offsets (m), and surface profiles
 */
export class SuspensionSystem {
  constructor(spec) {
    this.spec = spec;
    const dim = spec.dimensions;
    const susp = spec.suspension;

    this.restCompression = susp.restCompression; // 0.095 m
    this.maxTravel = susp.maxTravel; // 0.240 m
    this.wheelRadius = spec.wheels.visualOuterRadius ?? spec.wheels.outerRadius; // 0.448 m

    this.frontK = susp.frontSpringK;
    this.rearK = susp.rearSpringK;
    this.baseFrontK = susp.frontSpringK;
    this.baseRearK = susp.rearSpringK;
    this.frontBumpDamp = susp.frontDamperBump;
    this.frontRebDamp = susp.frontDamperRebound;
    this.rearBumpDamp = susp.rearDamperBump;
    this.rearRebDamp = susp.rearDamperRebound;
    this.frontArb = susp.frontAntiRollK;
    this.rearArb = susp.rearAntiRollK;
    this.stiffnessScale = 1.0;
    this.rideHeightOffset = 0.0;

    const fHalf = dim.frontTrack * 0.5;
    const rHalf = dim.rearTrack * 0.5;

    this.mountPoints = {
      FL: { x:  fHalf, z: dim.frontAxleZ, isFront: true },
      FR: { x: -fHalf, z: dim.frontAxleZ, isFront: true },
      RL: { x:  rHalf, z: dim.rearAxleZ,  isFront: false },
      RR: { x: -rHalf, z: dim.rearAxleZ,  isFront: false }
    };

    this.compressions = { FL: this.restCompression, FR: this.restCompression, RL: this.restCompression, RR: this.restCompression };
    this.prevCompressions = { FL: this.restCompression, FR: this.restCompression, RL: this.restCompression, RR: this.restCompression };
    this.loadsN = { FL: 6500, FR: 6500, RL: 6200, RR: 6200 };
    this.wheelTravels = { FL: 0, FR: 0, RL: 0, RR: 0 };
    this.groundHeights = { FL: 0, FR: 0, RL: 0, RR: 0 };
    this.surfaceTypes = { FL: 'asphalt', FR: 'asphalt', RL: 'asphalt', RR: 'asphalt' };
    this.surfaceProfiles = {
      FL: SurfaceGripRegistry.getProfile('asphalt'),
      FR: SurfaceGripRegistry.getProfile('asphalt'),
      RL: SurfaceGripRegistry.getProfile('asphalt'),
      RR: SurfaceGripRegistry.getProfile('asphalt')
    };
    this.contactWorldPoints = {
      FL: [0, 0, 0],
      FR: [0, 0, 0],
      RL: [0, 0, 0],
      RR: [0, 0, 0]
    };

    this._groundOut = { height: 0, material: null, surfaceType: 'asphalt', normal: [0, 1, 0] };
    this._aheadGroundOut = { height: 0, material: null, surfaceType: 'asphalt', normal: [0, 1, 0] };
  }

  setModeTuning({ stiffnessScale = 1.0, rideHeightOffset = 0.0 } = {}) {
    this.stiffnessScale = Math.max(0.65, Math.min(1.8, stiffnessScale));
    this.frontK = this.baseFrontK * this.stiffnessScale;
    this.rearK = this.baseRearK * this.stiffnessScale;
    this.rideHeightOffset = Math.max(-0.06, Math.min(0.14, rideHeightOffset));
  }

  /**
   * Evaluates 4-corner ground heights (with tire-edge lookahead probes for curbs & speed bumps),
   * suspension compression, anti-roll bars & tire normal loads.
   */
  step(dt, state, collisionSystem, accelBody = null) {
    const sy = Math.sin(state.yaw);
    const cy = Math.cos(state.yaw);
    const px = state.position[0];
    const py = state.position[1];
    const pz = state.position[2];

    const restHeight = this.wheelRadius + this.rideHeightOffset;
    const totalVerticalForces = {};
    const avgBaseY = py + restHeight + state.chassisHeave;

    // Direction for leading-edge tire bump probe (+0.34m ahead when moving forward, -0.34m in reverse)
    const fwdSign = (state.forwardSpeedMps ?? 0) >= -0.25 ? 1 : -1;
    const probeDist = 0.34 * fwdSign;

    // Safe sprung-pitch & roll contributions clamped to suspension droop headroom so tires retain ground contact on road
    const safePitch = Math.max(-0.045, Math.min(0.045, state.pitch * 0.65));
    const safeRoll = Math.max(-0.055, Math.min(0.055, state.roll * 0.72));

    // 1. Sample ground elevation & spring compression at each wheel footprint
    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      const m = this.mountPoints[id];
      const wx = px + m.x * cy + m.z * sy;
      const wz = pz - m.x * sy + m.z * cy;

      let gHeight = 0;
      let sType = 'asphalt';
      if (collisionSystem) {
        const g = collisionSystem.getGroundInfo(wx, py + 0.65, wz, 0.56, this._groundOut);
        gHeight = g.height;
        sType = g.surfaceType || 'asphalt';

        // Tire-edge leading probe allows tires to roll smoothly onto curbs, ramps & driveways
        const ax = wx + sy * probeDist;
        const az = wz + cy * probeDist;
        const ahead = collisionSystem.getGroundInfo(ax, py + 0.65, az, 0.56, this._aheadGroundOut);
        const stepDiff = ahead.height - gHeight;
        if (stepDiff > 0.01 && stepDiff <= 0.38) {
          gHeight = gHeight + stepDiff * 0.45;
        }
      }
      this.groundHeights[id] = gHeight;
      this.surfaceTypes[id] = sType;
      this.surfaceProfiles[id] = SurfaceGripRegistry.getProfile(sType);
      this.contactWorldPoints[id][0] = wx;
      this.contactWorldPoints[id][1] = gHeight + 0.015;
      this.contactWorldPoints[id][2] = wz;

      // Wheel hub vertical height above local ground contact including bounded pitch & roll kinematics
      const pitchDrop = -m.z * Math.sin(safePitch);
      const rollDrop = m.x * Math.sin(safeRoll);
      const wheelHubBodyY = avgBaseY + pitchDrop + rollDrop;
      const clearance = wheelHubBodyY - gHeight;

      const rawComp = this.restCompression + (this.wheelRadius - clearance);
      const clampedComp = Math.max(0, Math.min(this.maxTravel, rawComp));

      const compVel = (clampedComp - this.prevCompressions[id]) / Math.max(1e-4, dt);
      this.prevCompressions[id] = clampedComp;
      this.compressions[id] = clampedComp;

      // Visual knuckle offset relative to rest ground plane (+ moves wheel up into wheel arch)
      this.wheelTravels[id] = (clampedComp - this.restCompression) - this.rideHeightOffset;

      if (rawComp <= -0.025) {
        totalVerticalForces[id] = 0;
      } else {
        const effComp = Math.max(0.012, clampedComp);
        const k = m.isFront ? this.frontK : this.rearK;
        const damp = compVel >= 0
          ? (m.isFront ? this.frontBumpDamp : this.rearBumpDamp)
          : (m.isFront ? this.frontRebDamp : this.rearRebDamp);
        const bumpStop = clampedComp > this.maxTravel * 0.85
          ? (clampedComp - this.maxTravel * 0.85) * 140000
          : 0;
        totalVerticalForces[id] = Math.max(0, k * effComp + damp * compVel + bumpStop);
      }
    }

    // 2. Real dynamic weight transfer from longitudinal (+Z accel) and lateral (+X left accel) forces
    const mass = (this.spec.massAndInertia?.curbMassKg ?? 2640) + (this.spec.massAndInertia?.driverMassKg ?? 75);
    const cgH = this.spec.massAndInertia?.centerOfMassLocal?.[1] ?? 0.78;
    const wb = this.spec.dimensions.wheelbase || 2.85;
    const track = this.spec.dimensions.frontTrack || 1.65;
    const az = accelBody?.az ?? 0;
    const ax = accelBody?.ax ?? 0;

    // Squat transfers load to rear wheels on forward acceleration; braking transfers load to front
    const longTransferPerWheel = Math.max(-3600, Math.min(3600, ((mass * az * cgH) / wb) * 0.5));
    // Leftward accel (+ax) shifts load onto right wheels (-X); rightward (-ax) shifts load onto left (+X)
    const latTransferFront = Math.max(-3400, Math.min(3400, ((mass * ax * cgH) / track) * 0.55));
    const latTransferRear = Math.max(-3200, Math.min(3200, ((mass * ax * cgH) / track) * 0.45));

    if (totalVerticalForces.FL > 0) totalVerticalForces.FL = Math.max(1400, totalVerticalForces.FL - longTransferPerWheel - latTransferFront);
    if (totalVerticalForces.FR > 0) totalVerticalForces.FR = Math.max(1400, totalVerticalForces.FR - longTransferPerWheel + latTransferFront);
    if (totalVerticalForces.RL > 0) totalVerticalForces.RL = Math.max(1400, totalVerticalForces.RL + longTransferPerWheel - latTransferRear);
    if (totalVerticalForces.RR > 0) totalVerticalForces.RR = Math.max(1400, totalVerticalForces.RR + longTransferPerWheel + latTransferRear);

    // 3. Anti-Roll Bar load coupling across Front & Rear axles
    const fDiff = this.compressions.FL - this.compressions.FR;
    const fArbF = fDiff * this.frontArb * this.stiffnessScale;
    if (totalVerticalForces.FL > 0) totalVerticalForces.FL = Math.max(900, totalVerticalForces.FL + fArbF);
    if (totalVerticalForces.FR > 0) totalVerticalForces.FR = Math.max(900, totalVerticalForces.FR - fArbF);

    const rDiff = this.compressions.RL - this.compressions.RR;
    const rArbF = rDiff * this.rearArb * this.stiffnessScale;
    if (totalVerticalForces.RL > 0) totalVerticalForces.RL = Math.max(900, totalVerticalForces.RL + rArbF);
    if (totalVerticalForces.RR > 0) totalVerticalForces.RR = Math.max(900, totalVerticalForces.RR - rArbF);

    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      this.loadsN[id] = totalVerticalForces[id];
    }

    // Compute net spring force & pitching/rolling moments for sprung body dynamics
    let netVertForce = 0;
    let pitchMoment = 0;
    let rollMoment = 0;
    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      const f = this.loadsN[id];
      const m = this.mountPoints[id];
      netVertForce += f;
      pitchMoment -= f * m.z * 0.28;
      rollMoment += f * m.x * 0.35;
    }

    const frontAvgY = (this.groundHeights.FL + this.groundHeights.FR) * 0.5;
    const rearAvgY = (this.groundHeights.RL + this.groundHeights.RR) * 0.5;
    const leftAvgY = (this.groundHeights.FL + this.groundHeights.RL) * 0.5;
    const rightAvgY = (this.groundHeights.FR + this.groundHeights.RR) * 0.5;

    // Positive pitch in LC200 bodyNode (+X axis) pitches nose DOWN; so front higher than rear => negative pitch
    const terrainPitchRad = Math.max(-0.26, Math.min(0.26, -Math.atan2(frontAvgY - rearAvgY, this.spec.dimensions.wheelbase)));
    // Positive roll around +Z axis lowers -X side / raises +X side; so left higher than right => positive roll
    const terrainRollRad = Math.max(-0.26, Math.min(0.26, Math.atan2(leftAvgY - rightAvgY, this.spec.dimensions.frontTrack)));

    return {
      netVertForce,
      pitchMoment,
      rollMoment,
      avgGroundY: (frontAvgY + rearAvgY) * 0.5,
      terrainPitchRad,
      terrainRollRad
    };
  }
}
