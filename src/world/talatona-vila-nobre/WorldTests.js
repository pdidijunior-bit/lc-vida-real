import { WORLD_CONFIG } from './WorldConfig.js';
import { getCablePoint } from '../../core/Geometry.js';
import { RoadZones } from './roads/RoadZones.js';
import { SpatialValidation } from './planning/SpatialValidation.js';
import { ScaleAudit } from './diagnostics/ScaleAudit.js';
import { DOOR_PROFILES, RESIDENTIAL_VISUAL_CONFIG } from './architecture/DoorBuilder.js';
import { calculateWindowGlow } from '../../scripts/Lighting.js';

export class WorldTests {
  static validateWorld(sceneOrVillas) {
    const isScene = Boolean(sceneOrVillas?.villas);
    const villas = isScene ? sceneOrVillas.villas : sceneOrVillas;
    const failures = [];

    if (!villas || villas.count !== WORLD_CONFIG.town.totalVillas) {
      failures.push(`Contagem: ${villas?.count ?? 0} em vez de ${WORLD_CONFIG.town.totalVillas}`);
    }
    if (!villas?.lots || villas.lots.length !== WORLD_CONFIG.town.totalVillas) {
      failures.push(`Lotes: ${villas?.lots?.length ?? 0} em vez de ${WORLD_CONFIG.town.totalVillas}`);
    }

    // 1. Validate strict ground/road height separation (prevent Z-fighting)
    const h = WORLD_CONFIG.heights;
    if (!(h.soilTop < h.grassBaseTop && h.grassBaseTop < h.asphaltTop && h.asphaltTop < h.roadMarkingTop && h.roadMarkingTop < h.sidewalkTop && h.sidewalkTop < h.curbTop)) {
      failures.push('Hierarquia de alturas de terreno/asfalto inválida (risco de Z-fighting)');
    }

    const lots = villas?.lots ?? [];
    for (let i = 0; i < lots.length; i++) {
      const lot = lots[i];
      if (lot.width !== WORLD_CONFIG.lot.width || lot.depth !== WORLD_CONFIG.lot.depth) {
        failures.push(`Dimensões inválidas no lote ${lot.id}`);
        break;
      }
      if (
        lot.houseMinX < lot.minX ||
        lot.houseMaxX > lot.maxX ||
        lot.houseMinZ < lot.minZ ||
        lot.houseMaxZ > lot.maxZ
      ) {
        failures.push(`Vivenda ${lot.id} excede os limites do lote`);
        break;
      }
      // Ensure no lot overlaps any road or sidewalk
      for (const rx of WORLD_CONFIG.road.xRoads) {
        const hw = RoadZones.widthOfX(rx) / 2 + RoadZones.sidewalkOfX(rx);
        if (lot.minX < rx + hw && lot.maxX > rx - hw) {
          failures.push(`Lote ${lot.id} invade a estrada X=${rx}`);
          break;
        }
      }
      for (const rz of WORLD_CONFIG.road.zRoads) {
        const hw = RoadZones.widthOfZ(rz) / 2 + RoadZones.sidewalkOfZ(rz);
        if (lot.minZ < rz + hw && lot.maxZ > rz - hw) {
          failures.push(`Lote ${lot.id} invade a estrada Z=${rz}`);
          break;
        }
      }
    }

    if (isScene) {
      const scene = sceneOrVillas;
      const expansionLots = scene.villaExpansion?.lots ?? [];
      const allLots = [...lots, ...expansionLots];
      const facilities = scene.facilities ?? [];

      // 2. Validate expansion villas preserved full 32x26 / 55x48 scale
      if (expansionLots.length < 10) {
        failures.push(`Expansão residencial insuficiente: ${expansionLots.length}`);
      }
      for (const elot of expansionLots) {
        if (elot.width !== WORLD_CONFIG.lot.width || elot.depth !== WORLD_CONFIG.lot.depth) {
          failures.push(`Lote de expansão ${elot.lotId} com dimensões reduzidas`);
          break;
        }
      }

      // 3. Validate all 21 required urban facilities & spatial separation
      const countBy = pred => facilities.filter(pred).length;
      if (countBy(f => f.type === 'hospital') < 2) failures.push('Menos de 2 hospitais construídos');
      if (countBy(f => f.category === 'medical_clinic') < 4) failures.push('Menos de 4 clínicas privadas construídas');
      if (countBy(f => f.id === 'administration_talatona') !== 1) failures.push('Administração do condomínio ausente');
      if (countBy(f => f.id === 'traffic_police_hq') !== 1) failures.push('Sede da Polícia de Viação e Trânsito ausente');
      if (countBy(f => f.id === 'used_car_auction') !== 1) failures.push('Centro de Leilões Automóveis ausente');
      if (countBy(f => f.type === 'commercial_store') < 4) failures.push('Menos de 4 lojas comerciais construídas');
      if (countBy(f => f.category === 'supermarket') < 3) failures.push('Menos de 3 supermercados construídos');
      if (countBy(f => f.type === 'religious_facility') < 2) failures.push('Menos de 2 igrejas construídas');
      if (countBy(f => f.category === 'reference_bar') < 1) failures.push('Bar de referência ausente');
      if (countBy(f => f.category.startsWith('snack_bar')) < 2) failures.push('Menos de 2 snack-bars construídos');

      const spatialCheck = SpatialValidation.validateFacilities({
        facilities,
        lots,
        expansionLots
      });
      if (!spatialCheck.ok) {
        failures.push(...spatialCheck.errors.slice(0, 5));
      }

      // 4. Validate zero vegetation or grass tufts inside roads, sidewalks, driveways, or facility buildings
      const corridors = RoadZones.getRoadCorridors();
      const onMedian = (x, z) => {
        const onMainX = WORLD_CONFIG.road.mainX.some(rx => Math.abs(x - rx) < 1.2) &&
          !WORLD_CONFIG.road.zRoads.some(rz => Math.abs(z - rz) < 28);
        const onMainZ = WORLD_CONFIG.road.mainZ.some(rz => Math.abs(z - rz) < 1.2) &&
          !WORLD_CONFIG.road.xRoads.some(rx => Math.abs(x - rx) < 28);
        return onMainX || onMainZ;
      };

      for (const tree of scene.vegetation?.occupied ?? []) {
        for (const lot of allLots) {
          if (tree.x + tree.r > lot.minX && tree.x - tree.r < lot.maxX && tree.z + tree.r > lot.minZ && tree.z - tree.r < lot.maxZ) {
            failures.push(`Árvore em (${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}) sobreposta ao lote ${lot.lotId}`);
            break;
          }
        }
        if (!onMedian(tree.x, tree.z)) {
          for (const road of corridors) {
            if (tree.x + tree.r > road.minX && tree.x - tree.r < road.maxX && tree.z + tree.r > road.minZ && tree.z - tree.r < road.maxZ) {
              failures.push(`Vegetação em (${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}) invade estrada ${road.id}`);
              break;
            }
          }
        }
      }

      for (const tuft of scene.vegetation?.grassPositions ?? []) {
        for (const road of corridors) {
          if (tuft.x + tuft.r > road.minX && tuft.x - tuft.r < road.maxX && tuft.z + tuft.r > road.minZ && tuft.z - tuft.r < road.maxZ) {
            failures.push(`Relva em (${tuft.x.toFixed(1)}, ${tuft.z.toFixed(1)}) sobre estrada ${road.id}`);
            break;
          }
        }
      }

      // 5. Validate crosswalks exist & aligned
      if (!scene.roads?.crosswalks?.length || scene.roads.crosswalks.some(c => !c.aligned)) {
        failures.push('Passadeiras ausentes ou desalinhadas');
      }

      // 6. Validate traffic signals have 3 physical modules and mutually exclusive phases
      const signals = scene.traffic?.signals ?? [];
      if (signals.length < 30) {
        failures.push(`Semáforos insuficientes: ${signals.length}`);
      }
      for (const sig of signals) {
        if (!sig.modules?.red || !sig.modules?.amber || !sig.modules?.green) {
          failures.push(`Semáforo ${sig.id} sem 3 módulos físicos`);
          break;
        }
      }
      for (let t = 0; t < scene.traffic.cycle; t += 0.5) {
        const ns = scene.traffic.getAxisState('NS', t);
        const ew = scene.traffic.getAxisState('EW', t);
        if (ns !== 'RED' && ew !== 'RED') {
          failures.push(`Conflito semafórico em t=${t}: NS=${ns}, EW=${ew}`);
          break;
        }
      }

      // 7. Validate power towers & suspended catenary cables
      const cables = scene.infrastructure?.cables ?? [];
      if (!cables.length) {
        failures.push('Cabos elétricos suspensos ausentes');
      } else {
        const sample = cables[0];
        const mid = getCablePoint(sample.start, sample.end, 0.5, sample.sag);
        const linearMidY = (sample.start.y + sample.end.y) / 2;
        if (Math.abs(linearMidY - mid.y - sample.sag) > 0.01) {
          failures.push('Curva de flecha (sag) dos cabos elétricos incorreta');
        }
      }
      for (const tz of WORLD_CONFIG.powerCorridor.towerZ) {
        for (const lot of allLots) {
          const dist = Math.hypot(WORLD_CONFIG.powerCorridor.x - lot.cx, tz - lot.cz);
          if (dist < 100) {
            failures.push(`Torre elétrica demasiado próxima do lote ${lot.lotId}`);
            break;
          }
        }
      }

      // 8. Validate dynamic collision system against both a villa and a new facility collider
      if (scene.collisionSystem) {
        const probeId = '__validation_probe__';
        const firstLot = lots[0];
        scene.collisionSystem.addDynamic(probeId, [firstLot.cx, 1, firstLot.cz - 22], [1, 2, 1]);
        const moved = scene.collisionSystem.updateDynamic(probeId, 0.016, [0, 0, 5000]);
        scene.collisionSystem.removeDynamic(probeId);
        if (typeof moved !== 'boolean') {
          failures.push('Sistema de colisões não respondeu corretamente');
        }

        const hospCollider = scene.hierarchy?.worldSpace?.colliders.get('hospital_talatona_main_spine');
        if (!hospCollider) {
          failures.push('Colisor do Hospital Talatona não registado');
        }
      }

      // 9. Validate individual residential mailboxes across all 412 villas (400 original + 12 expansion)
      const mailboxIds = new Set();
      const houseNumbers = new Set();
      for (const lot of allLots) {
        const mb = lot.mailbox;
        if (!mb || !mb.id || !mb.houseNumber || !mb.worldPosition) {
          failures.push(`Caixa de correio em falta no lote ${lot.lotId || lot.id}`);
          break;
        }
        if (mailboxIds.has(mb.id) || houseNumbers.has(mb.houseNumber)) {
          failures.push(`Identificador de caixa de correio duplicado: ${mb.id} (${mb.houseNumber})`);
          break;
        }
        mailboxIds.add(mb.id);
        houseNumbers.add(mb.houseNumber);
        const wp = mb.worldPosition;
        if (
          wp.x < lot.minX - 1.5 ||
          wp.x > lot.maxX + 1.5 ||
          wp.z < lot.minZ - 1.5 ||
          wp.z > lot.maxZ + 1.5
        ) {
          failures.push(`Caixa de correio ${mb.id} fora dos limites do lote`);
          break;
        }
      }
      if (mailboxIds.size !== allLots.length) {
        failures.push(`Total de caixas de correio único (${mailboxIds.size}) difere do total de vivendas (${allLots.length})`);
      }

      // 10. Validate architectural scale audit
      const audit = ScaleAudit.run(scene);
      if (!audit.ok) {
        failures.push(...audit.issues);
      }

      // 11. Regression lock: separated door profiles & residential luxury proportions
      if (
        !Object.isFrozen(DOOR_PROFILES) ||
        !Object.isFrozen(DOOR_PROFILES.residential) ||
        !Object.isFrozen(DOOR_PROFILES.commercial) ||
        !Object.isFrozen(DOOR_PROFILES.institutional)
      ) {
        failures.push('DOOR_PROFILES não está devidamente congelado e separado');
      }
      if (
        DOOR_PROFILES.residential.portalWidth !== 3.6 ||
        DOOR_PROFILES.residential.doubleLeafTotal < 2.2 ||
        DOOR_PROFILES.residential.pivotLeafWidth < 1.4 ||
        DOOR_PROFILES.residential.leafHeight < 2.3 ||
        DOOR_PROFILES.residential.leafHeight > 2.7 ||
        DOOR_PROFILES.commercial.defaultWidth !== 8.0 ||
        DOOR_PROFILES.institutional.defaultWidth !== 6.2 ||
        RESIDENTIAL_VISUAL_CONFIG.preserveFacilities !== true
      ) {
        failures.push('Perfis de portas residenciais/comerciais/institucionais fora das especificações');
      }

      // 12. Residential premium dark tint glass & day/night glow + facility glazing preservation
      const rGlass = scene.palette?.residentialDarkTintGlass ?? scene.palette?.residentialBlackGlass;
      const cGlass = scene.palette?.glass;
      if (!rGlass || rGlass.opacity < 0.9 || rGlass.color[0] > 0.05 || rGlass.reflectivity < 0.85 || rGlass.emissionMask !== 1.0) {
        failures.push('Material residentialDarkTintGlass ausente ou fora do padrão escuro/reflexivo/emissivo');
      }
      if (!cGlass || cGlass === rGlass || cGlass.opacity > 0.6) {
        failures.push('Vidro padrão dos estabelecimentos (m.glass) foi indevidamente alterado');
      }
      const dayGlow = calculateWindowGlow(0, 1);
      const nightGlow = calculateWindowGlow(1, 1);
      if (!(dayGlow.glassEmissionIntensity === 0 && nightGlow.glassEmissionIntensity > 0 && nightGlow.glassEmissionIntensity <= 0.25)) {
        failures.push('Modulação dia/noite da iluminação interior através do vidro fumê fora dos parâmetros');
      }
      const objects = scene.engine?.objects ?? [];
      const blackGlassCount = objects.filter(o => o.material === rGlass).length;
      const standardGlassCount = objects.filter(o => o.material === cGlass).length;
      if (blackGlassCount < allLots.length * 10) {
        failures.push(`Janelas residenciais com vidro fumê insuficientes (${blackGlassCount})`);
      }
      if (standardGlassCount < 50) {
        failures.push(`Vidros de estabelecimentos/balaustradas insuficientes (${standardGlassCount})`);
      }

      // 13. Residential Address Registry (412 residences, 21 blocks) + 3D Markers & Block Signs
      const reg = scene.addressRegistry;
      const sig = scene.signage;
      if (!reg || !sig) {
        failures.push('Sistema de registo residencial e sinalização urbana ausente');
      } else {
        if (reg.residences.length !== allLots.length || reg.residences.length !== 412) {
          failures.push(`Registo residencial com ${reg.residences.length} entradas em vez de 412`);
        }
        if (reg.blocks.length !== 21) {
          failures.push(`Registo de quarteirões com ${reg.blocks.length} entradas em vez de 21`);
        }
        if (sig.houseMarkers.length !== 412) {
          failures.push(`Placas numéricas residenciais construídas: ${sig.houseMarkers.length} em vez de 412`);
        }
        if (sig.blockSigns.length < 21) {
          failures.push(`Placas informativas de quarteirão insuficientes: ${sig.blockSigns.length}`);
        }
        const seenNums = new Set();
        const seenMarkers = new Set();
        for (const rec of reg.residences) {
          if (seenNums.has(rec.houseNumber) || seenMarkers.has(rec.markerId)) {
            failures.push(`Identificação residencial duplicada: ${rec.houseNumber} / ${rec.markerId}`);
            break;
          }
          seenNums.add(rec.houseNumber);
          seenMarkers.add(rec.markerId);
        }
        const seenBlocks = new Set(reg.blocks.map(b => b.blockId));
        if (seenBlocks.size !== 21) {
          failures.push(`Identificadores de quarteirão duplicados (${seenBlocks.size}/21)`);
        }
        for (const sign of sig.blockSigns) {
          const wp = sign.worldPosition;
          for (const road of corridors) {
            if (wp.x + 1.2 > road.minX && wp.x - 1.2 < road.maxX && wp.z + 1.2 > road.minZ && wp.z - 1.2 < road.maxZ) {
              failures.push(`Placa de quarteirão ${sign.id} invade estrada ${road.id}`);
              break;
            }
          }
          for (const lot of allLots) {
            if (wp.x + 1.2 > lot.minX && wp.x - 1.2 < lot.maxX && wp.z + 1.2 > lot.minZ && wp.z - 1.2 < lot.maxZ) {
              failures.push(`Placa de quarteirão ${sign.id} invade lote ${lot.lotId}`);
              break;
            }
          }
        }
        for (const marker of sig.houseMarkers) {
          const wp = marker.worldPosition;
          for (const road of corridors) {
            if (wp.x + 0.45 > road.minX && wp.x - 0.45 < road.maxX && wp.z + 0.45 > road.minZ && wp.z - 0.45 < road.maxZ) {
              failures.push(`Marcador residencial ${marker.id} invade estrada ${road.id}`);
              break;
            }
          }
        }
      }

      // 14. Playable Physics, Colliders & CAIRO 3D Articulated Character Integration
      const pw = scene.physicsWorld;
      const ctrl = scene.playerController;
      if (!pw || !ctrl || !scene.playerRig || !scene.characterManager?.activeRig) {
        failures.push('Sistema jogável (PhysicsWorld, CharacterManager ou CharacterController) ausente');
      } else {
        if ((scene.collidersSummary?.staticCount ?? 0) < 3500) {
          failures.push(`Colisores estáticos insuficientes: ${scene.collidersSummary?.staticCount ?? 0}`);
        }
        if ((scene.collidersSummary?.walkableCount ?? 0) < 250) {
          failures.push(`Superfícies caminháveis insuficientes: ${scene.collidersSummary?.walkableCount ?? 0}`);
        }
        if (!ctrl.grounded) {
          failures.push('Personagem não iniciou apoiada numa superfície caminhável');
        }
        if ((ctrl.rig.bones?.length ?? 0) !== 26) {
          failures.push(`Esqueleto CAIRO inválido: ${ctrl.rig.bones?.length ?? 0}/26 ossos`);
        }
        if (ctrl.rig.dynamicObjects.length < 12) {
          failures.push(`Malhas do personagem CAIRO insuficientes: ${ctrl.rig.dynamicObjects.length}`);
        }
        if ((ctrl.rig.getTriangleCount?.() ?? 0) < 4000) {
          failures.push(`Densidade geométrica do personagem abaixo do esperado: ${ctrl.rig.getTriangleCount?.() ?? 0}`);
        }
      }
    }

    return { ok: failures.length === 0, failures };
  }
}
