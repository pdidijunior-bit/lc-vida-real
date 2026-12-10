export const ULTRA_BOOST_CONFIG = Object.freeze({
  name: 'LC ULTRA BOOST',
  preserveVisualQuality: true,
  spatialSectorSize: 320,
  maxWorldSectorDistance: 1380,
  evictAfterFrames: 180,
  frustumCullingWorldSectors: true,
  progressiveDistanceStreaming: true,
  materialUniformCaching: true,
  zeroAllocAnimationSampling: true,
  zeroAllocCollisionQueries: true,
  zeroAllocRendererFrame: true,
  staticInteriorVboBatching: true,
  interiorOcclusionCulling: true
});

export const DEVICE_PROFILES = Object.freeze({
  desktop: Object.freeze({
    profile: 'desktop',
    maxPixelRatio: 1.5,
    maxAnisotropy: 4,
    sectorSize: 280,
    maxWorldSectorDistance: 960,
    detailDistance: 190,
    mediumDistance: 520,
    normalCutoff: 45.0,
    evictAfterFrames: 180,
    interiorOcclusionRadius: 150,
    preserveVisualQuality: true
  }),
  tablet_mobile: Object.freeze({
    profile: 'tablet_mobile',
    maxPixelRatio: 1.15,
    maxAnisotropy: 2,
    sectorSize: 240,
    maxWorldSectorDistance: 560,
    detailDistance: 135,
    mediumDistance: 320,
    normalCutoff: 30.0,
    evictAfterFrames: 90,
    interiorOcclusionRadius: 110,
    preserveVisualQuality: true
  }),
  software: Object.freeze({
    profile: 'software',
    maxPixelRatio: 0.85,
    maxAnisotropy: 2,
    sectorSize: 200,
    maxWorldSectorDistance: 380,
    detailDistance: 95,
    mediumDistance: 210,
    normalCutoff: 24.0,
    evictAfterFrames: 60,
    interiorOcclusionRadius: 90,
    preserveVisualQuality: true
  })
});

export function detectDeviceProfile(env = null) {
  const nav = typeof globalThis.navigator !== 'undefined' ? globalThis.navigator : {};
  const win = typeof globalThis.window !== 'undefined' ? globalThis.window : {};
  const forced = env?.profile;
  if (forced === 'tablet_mobile' || forced === 'mobile' || forced === 'tablet') {
    return DEVICE_PROFILES.tablet_mobile;
  }
  if (forced === 'desktop') {
    return DEVICE_PROFILES.desktop;
  }
  if (forced === 'software') {
    return DEVICE_PROFILES.software;
  }

  const ua = String(env?.userAgent ?? nav.userAgent ?? '').toLowerCase();
  const maxTouchPoints = Number(env?.maxTouchPoints ?? nav.maxTouchPoints ?? 0);
  const deviceMemory = Number(env?.deviceMemory ?? nav.deviceMemory ?? 0);
  const hardwareConcurrency = Number(env?.hardwareConcurrency ?? nav.hardwareConcurrency ?? 0);
  const width = Number(env?.width ?? win.innerWidth ?? 1280);
  const isSoftwareRenderer = Boolean(env?.isSoftwareRenderer);

  if (isSoftwareRenderer) {
    return DEVICE_PROFILES.software;
  }

  const isMobileUa = /android|ipad|iphone|ipod|tablet|mobile|silk|kindle/.test(ua);
  const isTouchTablet = maxTouchPoints > 1 && width <= 1400;
  const isLowSpec = (deviceMemory > 0 && deviceMemory <= 4) || (hardwareConcurrency > 0 && hardwareConcurrency <= 4);

  if (isMobileUa || isTouchTablet || isLowSpec) {
    return DEVICE_PROFILES.tablet_mobile;
  }
  return DEVICE_PROFILES.desktop;
}

export class UltraBoost {
  static detectDeviceProfile(env = null) {
    return detectDeviceProfile(env);
  }

  static apply(engine, scene = null, options = {}) {
    const profile = detectDeviceProfile(
      options.env ?? { isSoftwareRenderer: Boolean(engine?._isSoftwareRenderer) }
    );

    if (engine && typeof engine.maxPixelRatio === 'number') {
      engine.maxPixelRatio = profile.maxPixelRatio;
      engine.resize?.();
    }
    scene?.materials?.textures?.setMaxAnisotropy?.(profile.maxAnisotropy);

    if (engine?.renderer?.configureBoost) {
      engine.renderer.configureBoost({
        enabled: true,
        deviceProfile: profile.profile,
        sectorSize: options.sectorSize ?? profile.sectorSize,
        maxWorldSectorDistance: options.maxWorldSectorDistance ?? profile.maxWorldSectorDistance,
        detailDistance: profile.detailDistance,
        mediumDistance: profile.mediumDistance,
        normalCutoff: profile.normalCutoff,
        evictAfterFrames: profile.evictAfterFrames,
        preserveVisualQuality: true
      });
    }
    return UltraBoost.getMetrics(engine, scene);
  }

  static getMetrics(engine, scene = null) {
    const renderer = engine?.renderer ?? null;
    const renderStats = renderer?.stats ?? {};
    const boostStats = renderer?.getBoostStats?.() ?? {
      enabled: true,
      deviceProfile: 'desktop',
      preserveVisualQuality: true,
      sectorSize: ULTRA_BOOST_CONFIG.spatialSectorSize,
      maxWorldSectorDistance: ULTRA_BOOST_CONFIG.maxWorldSectorDistance,
      totalWorldSectors: 0,
      visibleWorldSectors: 0,
      culledWorldSectors: 0,
      occlusionCulledBatches: 0,
      interiorOcclusionEnabled: false,
      interiorStaticBatches: 0,
      activeGpuBuffers: 0,
      evictedBuffers: 0
    };
    const totalBatches = renderStats.totalBatches ?? 0;
    const culled = (renderStats.frustumCulledBatches ?? 0) + (renderStats.lodCulledBatches ?? 0);
    const cullRatio = totalBatches > 0 ? Number((culled / totalBatches).toFixed(3)) : 0;

    return {
      ...boostStats,
      cullRatio,
      drawCalls: renderStats.drawCalls ?? 0,
      triangles: renderStats.triangles ?? 0,
      visibleBatches: renderStats.visibleBatches ?? 0,
      totalBatches,
      gpuBufferBytes: renderStats.gpuBufferBytes ?? 0,
      renderMs: renderStats.renderMs ?? 0,
      staticColliders: scene?.collidersSummary?.staticCount ?? 0,
      walkableSurfaces: scene?.collidersSummary?.walkableCount ?? 0,
      vehicleCount: scene?.vehicleManager?.vehicles?.length ?? 0,
      vehicleTriangles: scene?.vehicleManager?.getTotalTriangleCount?.() ?? 0
    };
  }
}
