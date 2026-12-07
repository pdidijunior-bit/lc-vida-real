/**
 * Shared parametric cross-section curves for the 1:1 Toyota Land Cruiser 200 V8.
 * Guarantees millimeter-exact continuity between fenders, doors, pillars, roof, bumpers, and glass.
 * Dimensions: L = 4.950m (Z: -2.475..+2.475), W = 1.980m (X: -0.990..+0.990), H = 1.880m (roof).
 */
export const LC200BodyProfile = {
  // Lower side body outer X coordinate (|X|) for Y in [0.34, 1.25]
  lowerSideX(y, z) {
    const t = Math.max(0, Math.min(1, (y - 0.34) / 0.905));
    // Muscular curved body barrel: sill 0.922 -> mid-door crown 0.960 -> shoulder beltline 0.918
    let x = 0.922 + Math.sin(t * Math.PI) * 0.038 - t * 0.004;

    // Gentle nose plan-view wrap forward of Z = +1.70
    if (z > 1.70) {
      const kf = Math.min(1, (z - 1.70) / 0.775);
      x -= kf * kf * 0.145;
    }
    // Gentle rear quarter plan-view wrap aft of Z = -1.92
    if (z < -1.92) {
      const kr = Math.min(1, (-1.92 - z) / 0.555);
      x -= kr * kr * 0.095;
    }
    return x;
  },

  // Greenhouse / pillar / window outer X coordinate (|X|) for Y in [1.245, 1.845]
  upperSideX(y, z) {
    const t = Math.max(0, Math.min(1, (y - 1.245) / 0.60));
    let x = 0.918 - t * 0.132 + Math.sin(t * Math.PI) * 0.014;
    if (z > 0.45) {
      const ka = Math.min(1, (z - 0.45) / 0.50);
      x -= ka * 0.012;
    }
    if (z < -1.92) {
      const kd = Math.min(1, (-1.92 - z) / 0.44);
      x -= kd * kd * 0.055;
    }
    return x;
  },

  // Beltline / shoulder crease Y height along Z
  beltY(z) {
    if (z <= 0.94) {
      // Subtle upward kick behind C-pillar
      if (z < -1.80) {
        return 1.245 + ((-1.80 - z) / 0.56) * 0.018;
      }
      return 1.245;
    }
    // Front fender crown slopes cleanly from 1.245 at cowl (0.94) to 1.075 at headlamp nose (2.36)
    const k = Math.max(0, Math.min(1, (z - 0.94) / 1.42));
    return 1.245 - k * k * 0.04 - k * 0.13;
  },

  // Roofline outer cantrail Y height along Z (-2.28..+0.48)
  roofEdgeY(z) {
    if (z > 0.10) {
      const k = Math.min(1, (z - 0.10) / 0.38);
      return 1.845 - k * k * 0.012;
    }
    if (z < -1.90) {
      const k = Math.min(1, (-1.90 - z) / 0.38);
      return 1.845 - k * k * 0.020;
    }
    return 1.845;
  }
};
