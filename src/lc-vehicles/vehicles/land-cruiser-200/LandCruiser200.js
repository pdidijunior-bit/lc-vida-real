import { VehicleBase } from '../../core/VehicleBase.js';
import { LC200_SPEC } from './spec/LC200Spec.js';
import { LC200Materials } from './materials/LC200Materials.js';
import { LC200Chassis } from './chassis/LC200Chassis.js';
import { FrontFascia } from './exterior/FrontFascia.js';
import { Bonnet } from './exterior/Bonnet.js';
import { BodyShell } from './exterior/BodyShell.js';
import { RearSection } from './exterior/RearSection.js';
import { RoofAssembly } from './exterior/RoofAssembly.js';
import { GlassAssembly } from './exterior/GlassAssembly.js';
import { WheelAssembly } from './wheels/WheelAssembly.js';
import { SideDoorAssembly } from './doors/SideDoorAssembly.js';
import { TailgateAssembly } from './doors/TailgateAssembly.js';
import { Dashboard } from './interior/Dashboard.js';
import { SteeringWheel } from './interior/SteeringWheel.js';
import { InstrumentCluster } from './interior/InstrumentCluster.js';
import { CenterConsole } from './interior/CenterConsole.js';
import { Seats } from './interior/Seats.js';
import { CabinStructure } from './interior/CabinStructure.js';
import { EngineBayVisual } from './engine/EngineBayVisual.js';
import { FrontDoubleWishbone } from './suspension/FrontDoubleWishbone.js';
import { RearFourLink } from './suspension/RearFourLink.js';
import { ExhaustSystem } from './exhaust/ExhaustSystem.js';
import { VehicleLighting } from './lighting/VehicleLighting.js';
import { Engine3URFE } from './engine/Engine3URFE.js';
import { Transmission8Speed } from './transmission/Transmission8Speed.js';
import { Drivetrain4WD } from './drivetrain/Drivetrain4WD.js';
import { SteeringSystem } from './steering/SteeringSystem.js';
import { BrakingSystem } from './brakes/BrakingSystem.js';
import { VehicleResourceCache } from '../../resource-management/VehicleResourceCache.js';

/**
 * Flagship LC-VEHICLES Vehicle:
 * Toyota Land Cruiser 200 V8 (2021 US-Spec URJ200 5.7L 3UR-FE / VX-R Late Facelift)
 */
export class LandCruiser200 extends VehicleBase {
  constructor(engine, options = {}) {
    super(options.id ?? 'lc200_vxr_01', LC200_SPEC, { engine });

    this.cache = new VehicleResourceCache(engine?.gl ?? null);
    this.materials = LC200Materials.buildAll(engine?.gl ?? null, this.cache);
    if (options.paintColor && this.materials.bodyPaint) {
      this.materials.bodyPaint.color.set(options.paintColor);
    }

    // Mechanical powertrain & control subsystems
    this.powertrain = {
      engine: new Engine3URFE(this.spec),
      transmission: new Transmission8Speed(this.spec),
      drivetrain: new Drivetrain4WD(this.spec),
      steering: new SteeringSystem(this.spec),
      brakes: new BrakingSystem(this.spec)
    };

    this.lighting = new VehicleLighting(this.materials);

    // Visual architecture assembly
    this.chassisInfo = LC200Chassis.build(this, this.materials, this.cache);
    this.bodyShellInfo = BodyShell.build(this, this.materials, this.cache);
    FrontFascia.build(this, this.materials, this.cache);
    RearSection.build(this, this.materials, this.cache);
    RoofAssembly.build(this, this.materials, this.cache);
    GlassAssembly.build(this, this.materials, this.cache);

    // Interior & Cabin
    CabinStructure.build(this, this.materials, this.cache);
    Dashboard.build(this, this.materials, this.cache);
    this.steeringWheelNode = SteeringWheel.build(this, this.materials, this.cache);
    this.instrumentCluster = InstrumentCluster.build(this, this.materials, this.cache);
    this.centerConsole = CenterConsole.build(this, this.materials, this.cache);
    Seats.build(this, this.materials, this.cache);

    // Hinged Closures (4 side doors + bonnet + split tailgate)
    const hoodNode = Bonnet.build(this, this.materials, this.cache);
    const sideDoors = SideDoorAssembly.buildAll(this, this.materials, this.cache);
    const tailgate = TailgateAssembly.build(this, this.materials, this.cache);

    this.closures = {
      frontLeft: sideDoors.frontLeft,
      frontRight: sideDoors.frontRight,
      rearLeft: sideDoors.rearLeft,
      rearRight: sideDoors.rearRight,
      hood: {
        id: 'hood',
        hingeNode: hoodNode,
        closedAngle: 0,
        openAngle: -0.92,
        axis: 'x'
      },
      tailgateUpper: { ...tailgate.upper, axis: 'x' },
      tailgateLower: { ...tailgate.lower, axis: 'x' }
    };

    // Under-hood engine bay, suspension linkages & exhaust
    this.engineVisual = EngineBayVisual.build(this, this.materials, this.cache);
    this.frontSuspensionVisual = FrontDoubleWishbone.build(this, this.materials, this.cache);
    this.rearSuspensionVisual = RearFourLink.build(this, this.materials, this.cache);
    this.exhaustInfo = ExhaustSystem.build(this, this.materials, this.cache);

    // 4 Independent Wheel + Brake Corners (full-size SUV stance)
    const dim = this.spec.dimensions;
    const restR = this.spec.wheels.visualOuterRadius ?? this.spec.wheels.outerRadius;
    const fHalfTrack = 0.895;
    const rHalfTrack = 0.892;

    this.wheels = {
      FL: WheelAssembly.buildCorner(this, { id: 'FL', isFront: true,  isLeft: true,  x:  fHalfTrack, y: restR, z: dim.frontAxleZ }, this.materials, this.cache),
      FR: WheelAssembly.buildCorner(this, { id: 'FR', isFront: true,  isLeft: false, x: -fHalfTrack, y: restR, z: dim.frontAxleZ }, this.materials, this.cache),
      RL: WheelAssembly.buildCorner(this, { id: 'RL', isFront: false, isLeft: true,  x:  rHalfTrack, y: restR, z: dim.rearAxleZ },  this.materials, this.cache),
      RR: WheelAssembly.buildCorner(this, { id: 'RR', isFront: false, isLeft: false, x: -rHalfTrack, y: restR, z: dim.rearAxleZ },  this.materials, this.cache)
    };

    this.syncWorldTransforms();
  }

  /**
   * Synchronizes chassis/body attitude, 4 wheel positions/rotations, suspension geometry,
   * interior needles/wheel/shifter, cooling fan, and lighting emissives.
   */
  syncVisualState(dt, simState) {
    const bodyHeightOffset = simState.chassisHeave ?? 0;
    const pitchRad = simState.pitch ?? 0;
    const rollRad = simState.roll ?? 0;

    // Root holds world position & heading yaw
    this.root.setPosition(simState.position[0], simState.position[1], simState.position[2]);
    this.root.setRotation(0, simState.yaw, 0);

    // Sprung body pitch, roll & heave relative to wheel contact plane
    this.bodyNode.setPosition(0, bodyHeightOffset, 0);
    this.bodyNode.setRotation(pitchRad, 0, rollRad);

    // Ladder chassis mirrors sprung heave & slight damped frame twist
    this.chassisNode.setPosition(0, bodyHeightOffset * 0.92, 0);
    this.chassisNode.setRotation(pitchRad * 0.85, 0, rollRad * 0.78);

    // Update each wheel corner's vertical suspension travel, steering & spin
    const travels = simState.wheelTravels;
    const spins = simState.wheelAngles;
    const steerL = this.powertrain.steering.leftWheelAngle;
    const steerR = this.powertrain.steering.rightWheelAngle;

    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      const w = this.wheels[id];
      const dy = travels[id] ?? 0;
      w.knuckleNode.setPosition(w.restPos[0], w.restPos[1] + dy - bodyHeightOffset * 0.92, w.restPos[2]);
      if (w.isFront) {
        w.steerNode.setRotation(0, w.isLeft ? steerL : steerR, 0);
      }
      const spinAngle = spins[id] ?? 0;
      w.spinNode.setRotation(w.isLeft ? spinAngle : -spinAngle, 0, 0);
    }

    // Suspension wishbones, rear live axle & springs
    const adjTravels = {
      FL: (travels.FL ?? 0) - bodyHeightOffset * 0.92,
      FR: (travels.FR ?? 0) - bodyHeightOffset * 0.92,
      RL: (travels.RL ?? 0) - bodyHeightOffset * 0.92,
      RR: (travels.RR ?? 0) - bodyHeightOffset * 0.92
    };
    this.frontSuspensionVisual.update(adjTravels);
    this.rearSuspensionVisual.update(adjTravels);

    // Steering wheel rotates counter-clockwise (-Z) when turning left (+steer)
    this.steeringWheelNode.setRotation(0, 0, -this.powertrain.steering.steeringWheelAngle);

    // Tachometer, Speedometer, Startup Needle Sweep & Gear Shifter
    const eng = this.powertrain.engine;
    const tx = this.powertrain.transmission;
    this.instrumentCluster.update(
      eng.rpm,
      Math.abs(simState.speedMps) * 3.6,
      eng.state,
      dt
    );
    this.centerConsole.update(tx.getGateCoords(), dt);

    // Animated cooling fan, pulleys & V8 engine vibration
    this.engineVisual.update(dt, eng.rpm, eng.state === 'running', eng.state === 'cranking');

    // Dynamic lights
    this.lighting.update(dt, {
      engineRunning: eng.state === 'running' || eng.state === 'cranking',
      braking: this.powertrain.brakes.serviceBrake > 0.05 || (this.powertrain.brakes.parkingBrake && eng.state === 'running'),
      reversing: tx.slot === 'R' && eng.state === 'running'
    });

    this.syncWorldTransforms();
  }

  getExhaustTipWorldPosition(out = [0, 0, 0]) {
    const tip = this.exhaustInfo?.tipLocal ?? [-0.59, 0.34, -2.52];
    return this.chassisNode.localToWorldPoint(tip, out);
  }

  getDriverEyeWorldPosition(out = [0, 0, 0]) {
    return this.bodyNode.localToWorldPoint(this.spec.interiorAndSeats.driverEyeLocal, out);
  }

  getPassengerEyeWorldPosition(out = [0, 0, 0]) {
    const dEye = this.spec.interiorAndSeats.driverEyeLocal;
    return this.bodyNode.localToWorldPoint([-dEye[0], dEye[1], dEye[2]], out);
  }

  getDriverStandWorldPosition(out = [0, 0, 0]) {
    return this.root.localToWorldPoint(this.spec.interiorAndSeats.entryStandOffsetLeft, out);
  }

  getPassengerStandWorldPosition(out = [0, 0, 0]) {
    return this.root.localToWorldPoint(this.spec.interiorAndSeats.entryStandOffsetRight, out);
  }

  getHeadlightBeamParams(out = null) {
    if (!this._beamScratch) {
      this._beamScratch = {
        active: false,
        posL: [0, 0, 0],
        posR: [0, 0, 0],
        dir: [0, 0, 1],
        color: [1.0, 0.97, 0.90],
        intensity: 0,
        range: 68,
        cosInner: 0.96,
        cosOuter: 0.85,
        _fwdEnd: [0, 0, 0]
      };
    }
    const target = out ?? this._beamScratch;
    const mode = this.lighting?.mode ?? 'off';
    const isLow = mode === 'low';
    const isHigh = mode === 'high';
    target.active = isLow || isHigh;
    if (!target.active) {
      target.intensity = 0;
      return target;
    }

    this.bodyNode.localToWorldPoint([0.74, 1.135, 2.46], target.posL);
    this.bodyNode.localToWorldPoint([-0.74, 1.135, 2.46], target.posR);

    const originMidX = (target.posL[0] + target.posR[0]) * 0.5;
    const originMidY = (target.posL[1] + target.posR[1]) * 0.5;
    const originMidZ = (target.posL[2] + target.posR[2]) * 0.5;
    const fwdEnd = this._beamScratch._fwdEnd;
    this.bodyNode.localToWorldPoint([0, 1.135 + (isHigh ? -0.025 : -0.065), 3.46], fwdEnd);
    const dx = fwdEnd[0] - originMidX;
    const dy = fwdEnd[1] - originMidY;
    const dz = fwdEnd[2] - originMidZ;
    const len = Math.hypot(dx, dy, dz) || 1;
    target.dir[0] = dx / len;
    target.dir[1] = dy / len;
    target.dir[2] = dz / len;

    target.color[0] = 1.0;
    target.color[1] = isHigh ? 0.98 : 0.96;
    target.color[2] = isHigh ? 0.94 : 0.88;
    target.intensity = isHigh ? 3.4 : 2.1;
    target.range = isHigh ? 130.0 : 68.0;
    target.cosInner = isHigh ? 0.95 : 0.93;
    target.cosOuter = isHigh ? 0.84 : 0.78;
    if (out) return out;
    return {
      active: target.active,
      posL: [target.posL[0], target.posL[1], target.posL[2]],
      posR: [target.posR[0], target.posR[1], target.posR[2]],
      dir: [target.dir[0], target.dir[1], target.dir[2]],
      color: [target.color[0], target.color[1], target.color[2]],
      intensity: target.intensity,
      range: target.range,
      cosInner: target.cosInner,
      cosOuter: target.cosOuter
    };
  }

  dispose() {
    this.cache.dispose();
    super.dispose();
  }
}
