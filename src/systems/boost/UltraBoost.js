export const ULTRA_BOOST_CONFIG = Object.freeze({
  name: 'LC ULTRA BOOST',
  preserveVisualQuality: true,
  spatialSectorSize: 320,
  frustumCullingWorldSectors: true,
  materialUniformCaching: true,
  zeroAllocAnimationSampling: true,
  zeroAllocCollisionQueries: true,
  zeroAllocRendererFrame: true
});

export class UltraBoost {
  static apply(engine, scene = null) {
    if (engine?.renderer?.configureBoost) {
      engine.renderer.configureBoost({
        enabled: true,
        sectorSize: ULTRA_BOOST_CONFIG.spatialSectorSize,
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
      preserveVisualQuality: true,
      sectorSize: ULTRA_BOOST_CONFIG.spatialSectorSize,
      totalWorldSectors: 0,
      visibleWorldSectors: 0,
      culledWorldSectors: 0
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
      renderMs: renderStats.renderMs ?? 0,
      staticColliders: scene?.collidersSummary?.staticCount ?? 0,
      walkableSurfaces: scene?.collidersSummary?.walkableCount ?? 0,
      vehicleCount: scene?.vehicleManager?.vehicles?.length ?? 0,
      vehicleTriangles: scene?.vehicleManager?.getTotalTriangleCount?.() ?? 0
    };
  }
}
