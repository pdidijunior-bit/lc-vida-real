import { WORLD_CONFIG } from '../../world/talatona-vila-nobre/WorldConfig.js';
import { RoadZones } from '../../world/talatona-vila-nobre/roads/RoadZones.js';
import { SpatialTransform } from '../../core/WorldSpace.js';
import { PHYSICS_MATERIALS } from './PhysicsMaterials.js';

export class WorldCollidersBuilder {
  static buildFromScene(scene, collisionSystem) {
    if (!scene || !collisionSystem) return { staticCount: 0, walkableCount: 0 };
    collisionSystem.clearStatic();

    // 1. Import all registered solid building colliders (412 villas + 32 facility structural blocks)
    collisionSystem.importWorldSpaceSolids();

    const h = WORLD_CONFIG.heights;
    const xRoads = WORLD_CONFIG.road.xRoads;
    const zRoads = WORLD_CONFIG.road.zRoads;
    const minX = xRoads[0] - 28;
    const maxX = xRoads[xRoads.length - 1] + 28;
    const minZ = zRoads[0] - 28;
    const maxZ = zRoads[zRoads.length - 1] + 28;

    // 2. Walkable Road Sidewalks, Curbs & Medians
    for (const x of xRoads) {
      const roadW = RoadZones.widthOfX(x);
      const hw = roadW / 2;
      const sw = RoadZones.sidewalkOfX(x);
      const isMain = roadW >= 30;
      for (let zi = 0; zi < zRoads.length - 1; zi++) {
        const z0 = zRoads[zi] + RoadZones.widthOfZ(zRoads[zi]) / 2;
        const z1 = zRoads[zi + 1] - RoadZones.widthOfZ(zRoads[zi + 1]) / 2;
        for (const side of [-1, 1]) {
          const curbX = x + side * (hw + 0.18);
          collisionSystem.addWalkableSurface(
            `curb_x_${x}_${zi}_${side}`,
            curbX - 0.18,
            curbX + 0.18,
            z0,
            z1,
            h.curbTop,
            { material: PHYSICS_MATERIALS.CONCRETE, surfaceType: 'curb' }
          );
          const swCenter = x + side * (hw + 0.36 + sw / 2);
          collisionSystem.addWalkableSurface(
            `sw_x_${x}_${zi}_${side}`,
            swCenter - sw / 2,
            swCenter + sw / 2,
            z0,
            z1,
            h.sidewalkTop,
            { material: PHYSICS_MATERIALS.SIDEWALK, surfaceType: 'sidewalk' }
          );
        }
        if (isMain) {
          const medHalf = WORLD_CONFIG.road.mainMedian / 2;
          const zStart = z0 + 7.5;
          const zEnd = z1 - 7.5;
          if (zEnd > zStart) {
            collisionSystem.addWalkableSurface(
              `med_x_${x}_${zi}`,
              x - medHalf,
              x + medHalf,
              zStart,
              zEnd,
              h.curbTop,
              { material: PHYSICS_MATERIALS.GRASS, surfaceType: 'median' }
            );
          }
        }
      }
      // Road outer corner aprons
      for (const side of [-1, 1]) {
        const swCenter = x + side * (hw + 0.36 + sw / 2);
        collisionSystem.addWalkableSurface(
          `sw_x_outer_${x}_${side}`,
          swCenter - sw / 2,
          swCenter + sw / 2,
          minZ,
          maxZ,
          h.sidewalkTop,
          { material: PHYSICS_MATERIALS.SIDEWALK, surfaceType: 'sidewalk' }
        );
      }
    }

    for (const z of zRoads) {
      const roadW = RoadZones.widthOfZ(z);
      const hw = roadW / 2;
      const sw = RoadZones.sidewalkOfZ(z);
      const isMain = roadW >= 30;
      for (let xi = 0; xi < xRoads.length - 1; xi++) {
        const x0 = xRoads[xi] + RoadZones.widthOfX(xRoads[xi]) / 2;
        const x1 = xRoads[xi + 1] - RoadZones.widthOfX(xRoads[xi + 1]) / 2;
        for (const side of [-1, 1]) {
          const curbZ = z + side * (hw + 0.18);
          collisionSystem.addWalkableSurface(
            `curb_z_${z}_${xi}_${side}`,
            x0,
            x1,
            curbZ - 0.18,
            curbZ + 0.18,
            h.curbTop,
            { material: PHYSICS_MATERIALS.CONCRETE, surfaceType: 'curb' }
          );
          const swCenter = z + side * (hw + 0.36 + sw / 2);
          collisionSystem.addWalkableSurface(
            `sw_z_${z}_${xi}_${side}`,
            x0,
            x1,
            swCenter - sw / 2,
            swCenter + sw / 2,
            h.sidewalkTop,
            { material: PHYSICS_MATERIALS.SIDEWALK, surfaceType: 'sidewalk' }
          );
        }
        if (isMain) {
          const medHalf = WORLD_CONFIG.road.mainMedian / 2;
          const xStart = x0 + 7.5;
          const xEnd = x1 - 7.5;
          if (xEnd > xStart) {
            collisionSystem.addWalkableSurface(
              `med_z_${z}_${xi}`,
              xStart,
              xEnd,
              z - medHalf,
              z + medHalf,
              h.curbTop,
              { material: PHYSICS_MATERIALS.GRASS, surfaceType: 'median' }
            );
          }
        }
      }
    }

    // 3. Community Park Plazas
    const parkZones = scene.terrain?.parkZones ?? [];
    for (let i = 0; i < parkZones.length; i++) {
      const p = parkZones[i];
      collisionSystem.addWalkableSurface(
        `park_plaza_${i}`,
        p.x - p.halfW,
        p.x + p.halfW,
        p.z - p.halfD,
        p.z + p.halfD,
        0.09,
        { material: PHYSICS_MATERIALS.CONCRETE, surfaceType: 'plaza' }
      );
    }

    // 4. All 412 Villa Lot Perimeter Walls, Closed Gates, Gate Piers & Walkable Driveways
    const allLots = scene.allLots ?? [];
    for (let i = 0; i < allLots.length; i++) {
      const lot = allLots[i];
      const tf = new SpatialTransform([lot.cx, 0, lot.cz], [0, lot.rotationY ?? 0, 0]);
      const idPrefix = lot.villaId ?? lot.lotId ?? `L${i}`;
      const rotY = lot.rotationY ?? 0;

      const addWallOBB = (suffix, lx, ly, lz, hx, hy, hz, camBlocks = true) => {
        const w = tf.localToWorld([lx, ly, lz]);
        collisionSystem.addStaticOBB(`${idPrefix}_${suffix}`, w, [hx, hy, hz], rotY, {
          category: 'wall',
          material: PHYSICS_MATERIALS.WALL,
          tags: ['solid', 'wall'],
          cameraBlocks: camBlocks
        });
      };

      // Left, right & rear lot perimeter walls (height 2.0m, thickness 0.28m)
      addWallOBB('wall_l', -27.35, 1.0, 0, 0.16, 1.0, 23.85, true);
      addWallOBB('wall_r', 27.35, 1.0, 0, 0.16, 1.0, 23.85, true);
      addWallOBB('wall_b', 0, 1.0, 23.85, 27.35, 1.0, 0.16, true);

      // Front wall segments + gate piers + closed steel gates
      addWallOBB('wall_f1', (-27.35 + -5.8) / 2, 1.0, -23.85, (-5.8 - -27.35) / 2, 1.0, 0.16, true);
      addWallOBB('wall_f2', (-3.0 + 5.0) / 2, 1.0, -23.85, (5.0 - -3.0) / 2, 1.0, 0.16, true);
      addWallOBB('wall_f3', (13.2 + 27.35) / 2, 1.0, -23.85, (27.35 - 13.2) / 2, 1.0, 0.16, true);

      // Closed pedestrian & dual-leaf vehicle gates (gate_ped remains static; gate_veh_l/r open sequentially via GateController)
      addWallOBB('gate_ped', -4.4, 0.95, -23.80, 1.35, 0.95, 0.12, false);
      addWallOBB('gate_veh_l', 7.1, 0.95, -23.80, 2.02, 0.95, 0.12, false);
      addWallOBB('gate_veh_r', 11.1, 0.95, -23.80, 2.02, 0.95, 0.12, false);

      // Freestanding pedestal mailbox outside front wall
      if (lot.mailbox?.style === 'pedestal_modern' && lot.mailbox.localPosition) {
        const mp = lot.mailbox.localPosition;
        addWallOBB('mailbox_pedestal', mp.x, 0.72, mp.z, 0.24, 0.72, 0.24, false);
      }

      // Walkable courtyard lawns, paving, front/rear verandas, steps & sloped garage ramp
      const addLotWalkable = (suffix, lx0, lx1, lz0, lz1, topY, opts = {}) => {
        const p0 = tf.localToWorld([lx0, 0, lz0]);
        const p1 = tf.localToWorld([lx1, 0, lz1]);
        collisionSystem.addWalkableSurface(
          `${idPrefix}_${suffix}`,
          Math.min(p0[0], p1[0]),
          Math.max(p0[0], p1[0]),
          Math.min(p0[2], p1[2]),
          Math.max(p0[2], p1[2]),
          topY,
          opts
        );
      };
      // Courtyard base lawn (0.04m) + paved driveway, walkways & aprons (0.06m)
      addLotWalkable('lawn', -27.21, 27.21, -23.71, 23.71, 0.04, {
        material: PHYSICS_MATERIALS.GRASS,
        surfaceType: 'grass'
      });
      addLotWalkable('driveway', 5.20, 13.00, -25.40, -13.40, 0.06, {
        material: PHYSICS_MATERIALS.CONCRETE,
        surfaceType: 'paving'
      });
      addLotWalkable('ped_walk', -5.80, -3.00, -25.20, -14.80, 0.06, {
        material: PHYSICS_MATERIALS.CONCRETE,
        surfaceType: 'paving'
      });
      addLotWalkable('front_apron', -6.50, 5.20, -14.80, -13.40, 0.06, {
        material: PHYSICS_MATERIALS.CONCRETE,
        surfaceType: 'paving'
      });
      addLotWalkable('side_walk_l', -17.30, -16.00, -14.20, 18.20, 0.06, {
        material: PHYSICS_MATERIALS.CONCRETE,
        surfaceType: 'paving'
      });
      addLotWalkable('side_walk_r', 16.00, 17.30, -13.40, 15.20, 0.06, {
        material: PHYSICS_MATERIALS.CONCRETE,
        surfaceType: 'paving'
      });
      // Front veranda terrace (0.24m) & social step (0.15m)
      addLotWalkable('front_step', -6.40, -2.40, -14.80, -14.20, 0.15, {
        material: PHYSICS_MATERIALS.CONCRETE,
        surfaceType: 'plinth'
      });
      addLotWalkable('front_veranda', -9.20, 4.60, -14.20, -11.05, 0.24, {
        material: PHYSICS_MATERIALS.CONCRETE,
        surfaceType: 'plinth'
      });
      // Rear veranda terrace (0.24m), rear step (0.15m) & garden terrace (0.06m)
      addLotWalkable('rear_veranda', -12.80, 3.20, 15.05, 18.20, 0.24, {
        material: PHYSICS_MATERIALS.CONCRETE,
        surfaceType: 'plinth'
      });
      addLotWalkable('rear_step', -7.80, -1.80, 18.20, 18.85, 0.15, {
        material: PHYSICS_MATERIALS.CONCRETE,
        surfaceType: 'plinth'
      });
      addLotWalkable('rear_patio', -10.80, 1.20, 18.85, 21.05, 0.06, {
        material: PHYSICS_MATERIALS.CONCRETE,
        surfaceType: 'paving'
      });
      // Sloped garage driveway ramp (0.06m at z=-13.40 -> 0.24m at z=-11.05)
      const rLow = tf.localToWorld([9.10, 0, -13.40]);
      const rHigh = tf.localToWorld([9.10, 0, -11.05]);
      const alongX = Math.abs(rHigh[0] - rLow[0]) > Math.abs(rHigh[2] - rLow[2]);
      addLotWalkable('garage_ramp', 5.20, 13.00, -13.40, -11.05, 0.24, {
        material: PHYSICS_MATERIALS.CONCRETE,
        surfaceType: 'ramp',
        ramp: {
          axis: alongX ? 'x' : 'z',
          start: alongX ? rLow[0] : rLow[2],
          end: alongX ? rHigh[0] : rHigh[2],
          yStart: 0.06,
          yEnd: 0.24
        }
      });
    }

    // 5. Facility Plinths, Ramps & Facility Props (poles, bollards, planters, benches, corrals, columns)
    const facilities = scene.facilities ?? [];
    for (let i = 0; i < facilities.length; i++) {
      const f = facilities[i];
      const b = f.parcelBounds;
      if (b) {
        collisionSystem.addWalkableSurface(
          `fac_apron_${f.id}`,
          b.minX,
          b.maxX,
          b.minZ,
          b.maxZ,
          h.pavingTop,
          { material: PHYSICS_MATERIALS.CONCRETE, surfaceType: 'plaza' }
        );
      }
      const walkables = f.walkableSurfaces ?? [];
      for (let w = 0; w < walkables.length; w++) {
        const ws = walkables[w];
        collisionSystem.addWalkableSurface(
          ws.id,
          ws.minX,
          ws.maxX,
          ws.minZ,
          ws.maxZ,
          ws.topY,
          {
            material: ws.surfaceType === 'asphalt' ? PHYSICS_MATERIALS.ASPHALT : PHYSICS_MATERIALS.CONCRETE,
            surfaceType: ws.surfaceType ?? 'plinth',
            ramp: ws.ramp ?? null
          }
        );
      }
      const props = f.propColliders ?? [];
      for (let p = 0; p < props.length; p++) {
        const pcSpec = props[p];
        const noStepUp = pcSpec.noStepUp ?? (pcSpec.category !== 'wall');
        if (pcSpec.kind === 'capsule') {
          collisionSystem.addStaticCapsule(
            pcSpec.id,
            pcSpec.x,
            pcSpec.z,
            pcSpec.radius,
            pcSpec.yMin,
            pcSpec.yMax,
            { category: pcSpec.category, material: PHYSICS_MATERIALS.CONCRETE, cameraBlocks: pcSpec.cameraBlocks, noStepUp }
          );
        } else {
          collisionSystem.addStaticOBB(
            pcSpec.id,
            pcSpec.center,
            pcSpec.halfExtents,
            pcSpec.rotationY ?? 0,
            { category: pcSpec.category, material: PHYSICS_MATERIALS.CONCRETE, cameraBlocks: pcSpec.cameraBlocks, noStepUp }
          );
        }
      }
    }

    // 6. Traffic Signals (base flange + mast), Hydrants, Streetlights, Utility Cabinets, Benches & Power Corridor
    const signals = scene.traffic?.signals ?? [];
    for (let i = 0; i < signals.length; i++) {
      const s = signals[i];
      collisionSystem.addStaticCapsule(`sig_base_${s.id}`, s.x, s.z, 0.42, 0, 0.40, {
        category: 'signal',
        material: PHYSICS_MATERIALS.CONCRETE,
        cameraBlocks: false,
        noStepUp: true
      });
      collisionSystem.addStaticCapsule(`sig_${s.id}`, s.x, s.z, 0.25, 0.40, 7.6, {
        category: 'signal',
        material: PHYSICS_MATERIALS.CONCRETE,
        cameraBlocks: false,
        noStepUp: true
      });
    }

    const infra = scene.infrastructure;
    if (infra) {
      for (let i = 0; i < (infra.hydrantList?.length ?? 0); i++) {
        const hy = infra.hydrantList[i];
        collisionSystem.addStaticCapsule(hy.id, hy.x, hy.z, hy.radius, 0, hy.height, {
          category: 'hydrant',
          material: PHYSICS_MATERIALS.CONCRETE,
          cameraBlocks: false,
          noStepUp: true
        });
      }
      for (let i = 0; i < (infra.streetLightList?.length ?? 0); i++) {
        const sl = infra.streetLightList[i];
        collisionSystem.addStaticCapsule(sl.id, sl.x, sl.z, sl.radius, 0, sl.height, {
          category: 'streetlight',
          material: PHYSICS_MATERIALS.CONCRETE,
          cameraBlocks: false,
          noStepUp: true
        });
      }
      for (let i = 0; i < (infra.cabinetList?.length ?? 0); i++) {
        const cab = infra.cabinetList[i];
        collisionSystem.addStaticAABB(
          cab.id,
          [cab.x - cab.halfW, 0, cab.z - cab.halfD],
          [cab.x + cab.halfW, cab.halfH * 2, cab.z + cab.halfD],
          { category: 'utility', material: PHYSICS_MATERIALS.CONCRETE, cameraBlocks: false, noStepUp: true }
        );
      }
      for (let i = 0; i < (infra.benchList?.length ?? 0); i++) {
        const bch = infra.benchList[i];
        collisionSystem.addStaticOBB(
          bch.id,
          [bch.x, bch.halfH, bch.z],
          [bch.halfW, bch.halfH, bch.halfD],
          bch.rotY,
          { category: 'bench', material: PHYSICS_MATERIALS.CONCRETE, cameraBlocks: false, noStepUp: true }
        );
      }
    }

    const pc = WORLD_CONFIG.powerCorridor;
    for (let i = 0; i < pc.towerZ.length; i++) {
      const tz = pc.towerZ[i];
      collisionSystem.addStaticAABB(
        `hv_tower_${i}`,
        [pc.x - 3.6, 0, tz - 3.6],
        [pc.x + 3.6, 12, tz + 3.6],
        { category: 'power', material: PHYSICS_MATERIALS.CONCRETE, cameraBlocks: false }
      );
    }
    collisionSystem.addStaticAABB(
      'hv_substation',
      [pc.substation.x - pc.substation.halfW, 0, pc.substation.z - pc.substation.halfD],
      [pc.substation.x + pc.substation.halfW, 8, pc.substation.z + pc.substation.halfD],
      { category: 'power', material: PHYSICS_MATERIALS.WALL, cameraBlocks: true }
    );

    // 7. Structural Palms & Shade Trees (capsule trunks from Vegetation.occupied)
    const occupied = scene.vegetation?.occupied ?? [];
    for (let i = 0; i < occupied.length; i++) {
      const o = occupied[i];
      if (o.r < 2.0) continue; // Only structural palms & large trees, not low shrubs
      collisionSystem.addStaticCapsule(`tree_${i}`, o.x, o.z, 0.42, 0, 9.0, {
        category: 'tree',
        material: PHYSICS_MATERIALS.CONCRETE,
        cameraBlocks: false
      });
    }

    // 8. Urban Signage Colliders (412 street house number monoliths & 42 block information signs)
    const houseMarkers = scene.signage?.houseMarkers ?? [];
    for (let i = 0; i < houseMarkers.length; i++) {
      const mk = houseMarkers[i];
      const wp = mk.worldPosition;
      if (!wp) continue;
      collisionSystem.addStaticOBB(
        mk.id,
        [wp.x, 0.70, wp.z],
        [0.44, 0.70, 0.23],
        mk.rotationY ?? 0,
        { category: 'signage', material: PHYSICS_MATERIALS.CONCRETE, cameraBlocks: false }
      );
    }
    const blockSigns = scene.signage?.blockSigns ?? [];
    for (let i = 0; i < blockSigns.length; i++) {
      const bs = blockSigns[i];
      const wp = bs.worldPosition;
      if (!wp) continue;
      collisionSystem.addStaticOBB(
        bs.id,
        [wp.x, 1.60, wp.z],
        [1.36, 1.60, 0.44],
        bs.rotationY ?? 0,
        { category: 'signage', material: PHYSICS_MATERIALS.CONCRETE, cameraBlocks: true }
      );
    }

    return {
      staticCount: collisionSystem.staticColliders.length,
      walkableCount: collisionSystem.walkableSurfaces.length
    };
  }
}
