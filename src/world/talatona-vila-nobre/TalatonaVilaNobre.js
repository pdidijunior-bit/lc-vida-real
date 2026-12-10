import { Terrain } from './Terrain.js';
import { Roads } from './Roads.js';
import { Villas } from './Villas.js';
import { Vegetation } from './Vegetation.js';
import { Infrastructure } from './Infrastructure.js';
import { WorldHierarchy } from './WorldHierarchy.js';
import { RoadVegetationFix } from './roads/RoadVegetationFix.js';
import { UrbanLayout } from './planning/UrbanLayout.js';
import { SpatialValidation } from './planning/SpatialValidation.js';
import { HospitalComplex } from './facilities/HospitalComplex.js';
import { PrivateClinics } from './facilities/PrivateClinics.js';
import { AdministrationBuilding } from './facilities/AdministrationBuilding.js';
import { TrafficPoliceHQ } from './facilities/TrafficPoliceHQ.js';
import { UsedCarAuction } from './facilities/UsedCarAuction.js';
import { CommercialStores } from './facilities/CommercialStores.js';
import { Supermarkets } from './facilities/Supermarkets.js';
import { Churches } from './facilities/Churches.js';
import { FoodAndLeisure } from './facilities/FoodAndLeisure.js';
import { VillaExpansion } from './residential/VillaExpansion.js';
import { Materials } from '../../core/materials/Materials.js';
import { Lighting } from '../../scripts/Lighting.js';
import { Traffic } from '../../scripts/Traffic.js';
import { CollisionSystem } from '../../systems/collision/CollisionSystem.js';
import { ScaleAudit } from './diagnostics/ScaleAudit.js';
import { ScaleGridOverlay } from './diagnostics/ScaleGridOverlay.js';
import { UrbanSignageManager } from './signage/UrbanSignageManager.js';
import { PhysicsWorld } from '../../systems/physics/PhysicsWorld.js';
import { WorldCollidersBuilder } from '../../systems/physics/WorldCollidersBuilder.js';
import { CharacterManager } from '../../characters/loader/CharacterManager.js';
import { CairoLCEngineAdapter } from '../../integration/cairoLCEngineAdapter.js';
import { AnimationControllerAdapter } from '../../integration/animationControllerAdapter.js';
import { CameraCharacterAdapter } from '../../integration/cameraCharacterAdapter.js';
import { CustomizationAdapter } from '../../integration/customizationAdapter.js';
import { CharacterController } from '../../systems/movement/CharacterController.js';
import { UltraBoost } from '../../systems/boost/UltraBoost.js';
import { VehicleManager } from '../../lc-vehicles/core/VehicleManager.js';
import { VehicleEffectsManager } from '../../lc-vehicles/environment/VehicleEffectsManager.js';
import { VehicleAudioEngine } from '../../lc-vehicles/audio/VehicleAudioEngine.js';
import { StoreManager } from '../../systems/commerce/StoreManager.js';
import { PropertySecurity } from '../../systems/security/PropertySecurity.js';
import { GateController } from '../../systems/security/GateController.js';
import { AccessManager } from '../../systems/security/AccessManager.js';
import { InteriorRegistry, PILOT_PROPERTY_ID } from '../interiors/InteriorRegistry.js';
import { InteriorLoader } from '../interiors/shared/InteriorLoader.js';
import { PropertyDoorManager } from '../../systems/security/PropertyDoorManager.js';
import { GarageManager } from '../../systems/security/GarageManager.js';
import { buildVillaTVN051Interior } from '../interiors/talatona/TVN-051/index.js';
import { buildTalatonaVillaInterior } from '../interiors/talatona/VillaInteriorGenerator.js';

export class TalatonaVilaNobre {
  static current = null;

  constructor(engine) {
    if (TalatonaVilaNobre.current) {
      throw new Error('A cena LC_TALATONA_VILA_NOBRE já está inicializada.');
    }
    this.engine = engine;
    this.name = 'LC_TALATONA_VILA_NOBRE';
    this.hierarchy = new WorldHierarchy();
    this.materials = new Materials(engine);
    this.palette = this.materials.palette();
    this.initialized = false;
    this.traffic = new Traffic();
    this.lighting = new Lighting(engine, this.palette);
    this.collisionSystem = new CollisionSystem(this.hierarchy.worldSpace);
    this.physicsWorld = new PhysicsWorld(this.collisionSystem);
    this.characterManager = null;
    this.playerRig = null;
    this.playerAnimator = null;
    this.playerController = null;
    this.cameraAdapter = null;
    this.customization = null;
    this.vehicleEffects = null;
    this.vehicleAudio = null;
    this.vehicleManager = null;
    this.storeManager = null;
    this.propertySecurity = null;
    this.gateController = null;
    this.accessManager = null;
    this.interiorRegistry = null;
    this.interiorLoader = null;
    this.propertyDoorManager = null;
    this.garageManager = null;
    this._interactionModalOpen = false;
    this.collidersSummary = { staticCount: 0, walkableCount: 0 };
    this.spawnPoint = Object.freeze({ position: [-281.2, 0.14, -205.0], yaw: -2.72 });
    this.vehicleSpawnPoint = Object.freeze({ position: [-287.2, 0.0, -205.0], yaw: Math.PI });
    this.exclusionFix = new RoadVegetationFix();
    this.scaleGrid = new ScaleGridOverlay(engine, this.palette);
    this.scaleAudit = null;
    this.signage = new UrbanSignageManager(engine, this.palette, this.hierarchy);
    this.addressRegistry = this.signage.registry;
    this.allLots = [];
    this.facilities = [];
    this.facilityMap = new Map();
  }

  _registerFacility(built) {
    if (!built) return;
    this.facilities.push(built);
    this.facilityMap.set(built.id, built);
  }

  _buildTerrainRoadsAndVillas() {
    UrbanLayout.validateConfigBounds();

    // 1. Base Terrain & Roads (strictly separated Y heights)
    this.terrain = new Terrain(this.engine, this.palette);
    this.terrain.build();

    this.roads = new Roads(this.engine, this.palette, this.hierarchy);
    this.roads.build();

    // 2. Preserved 400 Residential Villas + Strategic West Boulevard Expansion
    this.villas = new Villas(this.engine, this.palette, this.hierarchy);
    this.villas.build();

    this.villaExpansion = new VillaExpansion(this.engine, this.palette, this.hierarchy);
    this._expansionLots = this.villaExpansion.build();

    // 3. Spatial Validation of Planned Parcels vs Villas, Expansion Lots, Roads & Power Corridor
    const layoutValidation = SpatialValidation.validateFacilities({
      facilities: UrbanLayout.getFacilities(),
      lots: this.villas.lots,
      expansionLots: this._expansionLots
    });
    if (!layoutValidation.ok) {
      throw new Error(`Erro no planeamento espacial: ${layoutValidation.errors.join(' | ')}`);
    }
  }

  _buildFacilities() {
    // 4. Build All 21 Civic, Healthcare, Law Enforcement, Commercial, Religious & Leisure Facilities
    this.facilities.length = 0;
    this.facilityMap.clear();

    const allSpecs = UrbanLayout.getFacilities();
    const byCat = pred => allSpecs.filter(pred);

    const hospitals = new HospitalComplex(this.engine, this.palette, this.hierarchy);
    const hospTalatona = UrbanLayout.getFacilityById('hospital_talatona');
    const hospNovaVida = UrbanLayout.getFacilityById('hospital_nova_vida');
    if (hospTalatona) this._registerFacility(hospitals.buildTalatonaHospital(hospTalatona));
    if (hospNovaVida) this._registerFacility(hospitals.buildNovaVidaHospital(hospNovaVida));

    const clinics = new PrivateClinics(this.engine, this.palette, this.hierarchy);
    for (const f of clinics.buildAll(byCat(s => s.category === 'medical_clinic'))) {
      this._registerFacility(f);
    }

    const adminSpec = UrbanLayout.getFacilityById('administration_talatona');
    if (adminSpec) {
      this._registerFacility(new AdministrationBuilding(this.engine, this.palette, this.hierarchy).build(adminSpec));
    }

    const policeSpec = UrbanLayout.getFacilityById('traffic_police_hq');
    if (policeSpec) {
      this._registerFacility(new TrafficPoliceHQ(this.engine, this.palette, this.hierarchy).build(policeSpec));
    }

    const auctionSpec = UrbanLayout.getFacilityById('used_car_auction');
    if (auctionSpec) {
      this._registerFacility(new UsedCarAuction(this.engine, this.palette, this.hierarchy).build(auctionSpec));
    }

    const stores = new CommercialStores(this.engine, this.palette, this.hierarchy);
    for (const f of stores.buildAll(byCat(s => s.type === 'commercial_store'))) {
      this._registerFacility(f);
    }

    const markets = new Supermarkets(this.engine, this.palette, this.hierarchy);
    for (const f of markets.buildAll(byCat(s => s.category === 'supermarket'))) {
      this._registerFacility(f);
    }

    const churches = new Churches(this.engine, this.palette, this.hierarchy);
    for (const f of churches.buildAll(byCat(s => s.type === 'religious_facility'))) {
      this._registerFacility(f);
    }

    const leisure = new FoodAndLeisure(this.engine, this.palette, this.hierarchy);
    for (const f of leisure.buildAll(byCat(s => s.type === 'food_and_leisure'))) {
      this._registerFacility(f);
    }
  }

  _buildEnvironmentAndColliders() {
    // 5. Build Comprehensive Exclusion Mask & Deterministic Vegetation
    const allLots = [...this.villas.lots, ...this._expansionLots];
    this.allLots = allLots;
    this.exclusionFix.buildFromWorld({
      lots: allLots,
      facilities: this.facilities
    });

    this.vegetation = new Vegetation(this.engine, this.palette, this.hierarchy);
    this.vegetation.build(allLots, this.terrain.parkZones, this.exclusionFix);

    // 6. Traffic Signals, East HV Corridor, Lighting & Hydrants
    this.infrastructure = new Infrastructure(this.engine, this.palette, this.traffic, this.hierarchy);
    this.infrastructure.build(this.terrain.parkZones);

    // 7. Residential Address Registry, 412 House Number Markers & 21 Urban Block Signs
    this.signage.build({
      lots: allLots,
      vegetation: this.vegetation
    });

    // 8. Broadphase World Colliders + Walkable Sidewalks/Curbs/Plinths + CAIRO 3D Playable Character
    this.collidersSummary = WorldCollidersBuilder.buildFromScene(this, this.collisionSystem);
    this.characterManager = new CharacterManager(this.engine?.gl ?? null);
    this.playerRig = new CairoLCEngineAdapter(this.engine, this.characterManager);
    this.playerRig.attachToEngine();
    this.playerAnimator = new AnimationControllerAdapter(this.playerRig);
    const camSpec = this.characterManager.getCameraSpec();
    this.playerController = new CharacterController(this.playerRig, this.playerAnimator, {
      spawnPosition: this.spawnPoint.position,
      spawnYaw: this.spawnPoint.yaw,
      config: {
        capsuleHeight: camSpec.capsuleHeight
      }
    });
    this.cameraAdapter = new CameraCharacterAdapter(
      this.engine?.camera ?? null,
      this.characterManager,
      this.playerRig
    );
    this.customization = new CustomizationAdapter({
      characterManager: this.characterManager,
      rigAdapter: this.playerRig,
      animationAdapter: this.playerAnimator,
      controller: this.playerController,
      cameraAdapter: this.cameraAdapter
    });

    this.physicsWorld.addController(this.playerController);
  }

  _buildVehiclesAndSecurity() {
    const allLots = this.allLots;
    // 9. LC-VEHICLES: Toyota Land Cruiser 200 V8 VX-R parked beside spawn (non-blocking optional guard)
    this.vehicleStartupError = null;
    try {
      try {
        this.vehicleAudio = new VehicleAudioEngine();
      } catch (audioErr) {
        console.warn('[LC-VEHICLES] Áudio do veículo desativado no arranque:', audioErr);
        this.vehicleAudio = null;
      }
      this.vehicleEffects = new VehicleEffectsManager(this.engine);
      this.vehicleManager = new VehicleManager(this.engine, {
        collisionSystem: this.collisionSystem,
        physicsWorld: this.physicsWorld,
        playerController: this.playerController,
        effects: this.vehicleEffects,
        audioEngine: this.vehicleAudio
      });
      this.vehicleManager.spawnVehicle('land_cruiser_200', {
        spawnPosition: this.vehicleSpawnPoint.position,
        spawnYaw: this.vehicleSpawnPoint.yaw
      });
    } catch (vehicleErr) {
      this.vehicleStartupError = vehicleErr;
      console.error('[LC-VEHICLES] Falha ao iniciar sistema de veículos; a continuar no condomínio:', vehicleErr);
      this.vehicleManager?.dispose?.();
      this.vehicleManager = null;
      this.vehicleEffects = null;
      this.vehicleAudio = null;
    }

    // 10. Lojas Interativas, Portas Automáticas, Atendentes NPC & Segurança Residencial (412 Vivendas)
    this.storeManager = new StoreManager(this.engine, this.collisionSystem, this.palette, this.vehicleAudio);
    this.storeManager.registerFacilities(this.facilities);

    this.propertySecurity = new PropertySecurity();
    this.propertySecurity.registerLots(allLots, this.spawnPoint.position);
    this.gateController = new GateController(this.engine, this.collisionSystem, this.palette, this.vehicleAudio);
    this.gateController.registerLots(allLots);
    this.accessManager = new AccessManager(this.propertySecurity, this.gateController);

    // 11. Sistema Independente de Interiores & Garagens Privadas das 412 Vivendas (Y = 0)
    this.interiorRegistry = new InteriorRegistry(allLots);
    this.interiorLoader = new InteriorLoader(this.engine, this.collisionSystem, this.materials, this.interiorRegistry);
    this.interiorLoader.registerBuilder(PILOT_PROPERTY_ID, buildVillaTVN051Interior);
    this.interiorLoader.setDefaultBuilder(buildTalatonaVillaInterior);
    this.propertyDoorManager = new PropertyDoorManager(this.interiorRegistry, this.interiorLoader, this.vehicleAudio);
    this.garageManager = new GarageManager(this.interiorRegistry, this.interiorLoader, this.collisionSystem, this.vehicleAudio);

    this.physicsWorld.step(this.physicsWorld.fixedDt);
    this.playerController.updateVisualInterpolation(1);
    this.playerRig.updateSkinning();
    this.vehicleManager?.updateFrame(0);

    this.scaleAudit = ScaleAudit.run(this);
    this.traffic.update(0);
    this.lighting.update(0);
    UltraBoost.apply(this.engine, this);
    TalatonaVilaNobre.current = this;
    this.initialized = true;
  }

  initialize() {
    if (this.initialized) return this;
    try {
      this._buildTerrainRoadsAndVillas();
      this._buildFacilities();
      this._buildEnvironmentAndColliders();
      this._buildVehiclesAndSecurity();
      return this;
    } catch (error) {
      TalatonaVilaNobre.current = null;
      throw error;
    }
  }

  async initializeAsync(yieldFn = null) {
    if (this.initialized) return this;
    try {
      this._buildTerrainRoadsAndVillas();
      if (yieldFn) await yieldFn();
      this._buildFacilities();
      if (yieldFn) await yieldFn();
      this._buildEnvironmentAndColliders();
      if (yieldFn) await yieldFn();
      this._buildVehiclesAndSecurity();
      return this;
    } catch (error) {
      TalatonaVilaNobre.current = null;
      throw error;
    }
  }

  getFacility(id) {
    return this.facilityMap.get(id) ?? null;
  }

  toggleScaleGrid() {
    return this.scaleGrid.toggle(this.allLots, this.facilities);
  }

  getDiagnostics() {
    const mailboxes = this.allLots.filter(l => l.mailbox).length;
    return {
      scaleAudit: this.scaleAudit ?? ScaleAudit.run(this),
      renderStats: { ...this.engine.renderer.stats },
      ultraBoost: UltraBoost.getMetrics(this.engine, this),
      textureStats: this.materials.textures.getStats(),
      mailboxCount: mailboxes,
      facilityCount: this.facilities.length,
      totalVillas: this.allLots.length,
      signage: this.signage.getSummary(),
      colliders: { ...this.collidersSummary },
      physics: { ...this.physicsWorld.stats },
      vehicles: this.vehicleManager?.getDiagnostics() ?? null
    };
  }

  setInteractionModalOpen(open) {
    this._interactionModalOpen = Boolean(open);
  }

  getInteractionPrompt() {
    return (
      this.storeManager?.getActivePrompt?.() ??
      this.propertyDoorManager?.getActivePrompt?.() ??
      this.garageManager?.getActivePrompt?.() ??
      this.accessManager?.getActivePrompt?.() ??
      null
    );
  }

  update(dt) {
    this.physicsWorld.update(dt);
    this.vehicleManager?.updateFrame(dt);
    const activeVehicleCtrl = this.vehicleManager?.getActiveController?.();
    this.propertyDoorManager?.update(dt, this.playerController);
    this.garageManager?.update(dt, this.playerController, activeVehicleCtrl);

    const occludedInside = Boolean(this.interiorLoader?.isOcclusionActive?.());
    this.traffic.update(dt, occludedInside);
    if (!occludedInside) {
      this.lighting.update(dt);
    }
    this.storeManager?.update(dt, this.playerController, this._interactionModalOpen, occludedInside);
    this.accessManager?.update(dt, this.playerController, activeVehicleCtrl);
  }

  dispose() {
    this.scaleGrid.hide();
    this.garageManager?.dispose?.();
    this.garageManager = null;
    this.propertyDoorManager?.dispose?.();
    this.propertyDoorManager = null;
    this.interiorLoader = null;
    this.interiorRegistry = null;
    this.storeManager?.dispose?.();
    this.storeManager = null;
    this.gateController?.dispose?.();
    this.gateController = null;
    this.accessManager = null;
    this.propertySecurity = null;
    this.vehicleManager?.dispose?.();
    this.vehicleManager = null;
    this.vehicleEffects = null;
    this.vehicleAudio = null;
    this.playerRig?.dispose?.();
    this.characterManager?.dispose?.();
    if (this.playerController) {
      this.physicsWorld.removeController(this.playerController);
    }
    if (TalatonaVilaNobre.current === this) TalatonaVilaNobre.current = null;
    this.initialized = false;
  }
}
