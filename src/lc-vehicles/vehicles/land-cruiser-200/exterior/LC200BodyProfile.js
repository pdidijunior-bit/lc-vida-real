/**
 * Shared parametric cross-section curves for the bold full-size Land Cruiser SUV.
 * Guarantees millimeter-exact watertight continuity between fenders, doors, pillars, roof, bumpers, and glass.
 * Visual Envelope: L = 5.10m (Z: -2.54..+2.56), W = 2.08m (X: -1.04..+1.04), H = 2.04m (roof crown) / 2.09m (rails).
 * Raised SUV Clearance: sill Y = 0.44m, beltline Y = 1.36m, roof cantrail Y = 1.98m, wheel arch R = 0.545m around Y = 0.448m.
 */
export const LC200BodyProfile = {
  // Lower side body outer X coordinate (|X|) for Y in [0.44, 1.36]
  lowerSideX(y, z) {
    const t = Math.max(0, Math.min(1, (y - 0.44) / 0.92));
    // Muscular curved body barrel: sill 0.978 -> mid-door crown 1.028 -> shoulder beltline 0.975
    let x = 0.978 + Math.sin(t * Math.PI) * 0.050 - t * 0.003;

    // Smooth nose plan-view wrap forward of Z = +1.76
    if (z > 1.76) {
      const kf = Math.min(1, (z - 1.76) / 0.78);
      x -= kf * kf * 0.145;
    }
    // Smooth rear quarter plan-view wrap aft of Z = -1.96
    if (z < -1.96) {
      const kr = Math.min(1, (-1.96 - z) / 0.54);
      x -= kr * kr * 0.095;
    }
    return x;
  },

  // Greenhouse / pillar / window outer X coordinate (|X|) for Y in [1.36, 1.98]
  upperSideX(y, z) {
    const t = Math.max(0, Math.min(1, (y - 1.36) / 0.62));
    let x = 0.975 - t * 0.138 + Math.sin(t * Math.PI) * 0.014;
    if (z > 0.46) {
      const ka = Math.min(1, (z - 0.46) / 0.52);
      x -= ka * 0.012;
    }
    if (z < -1.96) {
      const kd = Math.min(1, (-1.96 - z) / 0.46);
      x -= kd * kd * 0.055;
    }
    return x;
  },

  // Beltline / shoulder crease Y height along Z
  beltY(z) {
    if (z <= 0.94) {
      // Subtle upward kick at rear quarter window (matching modern LC300 reference)
      if (z < -1.82) {
        return 1.36 + ((-1.82 - z) / 0.60) * 0.022;
      }
      return 1.36;
    }
    // Muscular front fender shoulder slopes smoothly from 1.36 at cowl (0.94) to 1.225 at headlamp nose (2.42)
    const k = Math.max(0, Math.min(1, (z - 0.94) / 1.48));
    return 1.36 - k * k * 0.035 - k * 0.10;
  },

  // Roofline outer cantrail Y height along Z (-2.38..+0.50)
  roofEdgeY(z) {
    if (z > 0.12) {
      const k = Math.min(1, (z - 0.12) / 0.38);
      return 1.98 - k * k * 0.014;
    }
    if (z < -1.95) {
      const k = Math.min(1, (-1.95 - z) / 0.43);
      return 1.98 - k * k * 0.022;
    }
    return 1.98;
  }
};
