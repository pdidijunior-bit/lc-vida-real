/**
 * Deterministic Individual Mailbox Builder for all residential villas.
 * Generates 4 distinct architectural styles bound strictly to each villa's
 * local coordinate frame so position & rotation follow the lot automatically.
 */
export class MailboxBuilder {
  static STYLES = Object.freeze([
    'wall_recessed',
    'wall_mounted',
    'pedestal_modern',
    'premium_wood_metal'
  ]);

  static formatHouseNumber(villaId, lotNumber) {
    if (typeof villaId === 'string' && villaId.startsWith('VE')) {
      return `E${villaId.slice(2).padStart(2, '0')}`;
    }
    return `N.${String(lotNumber).padStart(3, '0')}`;
  }

  /**
   * Places a detailed mailbox in local villa coordinates beside the pedestrian gate.
   * Pedestrian gate pillar is at x = -5.95, z = -23.85; gate opening is [-5.8, -3.0].
   * Placing mailbox around x = -6.65 ensures clear sidewalk access without blocking either gate.
   */
  static buildForVilla(builder, { lotNumber, villaId, lotId }) {
    const m = builder.materials;
    const style = this.STYLES[(lotNumber - 1) % this.STYLES.length];
    const houseNumber = this.formatHouseNumber(villaId, lotNumber);

    const lzFrontWall = -23.85;
    let mx = -6.65;
    let my = 1.25;
    let mz = lzFrontWall - 0.14;

    if (style === 'wall_recessed') {
      // Built into a dedicated stone/plaster pilaster beside the pedestrian gate
      mx = -6.70;
      mz = lzFrontWall;
      builder._box('Mailbox', [mx, 0.90, mz], [0.68, 1.80, 0.44], m.stone, { lod: 'medium' });
      builder._box('Mailbox', [mx, 1.84, mz], [0.76, 0.10, 0.52], m.aluminum, { lod: 'detail' });
      // Main metallic mailbox faceplate & body recessed in pilaster
      builder._box('Mailbox', [mx, 1.24, mz - 0.12], [0.40, 0.34, 0.28], m.darkGrey, { lod: 'medium' });
      builder._box('Mailbox', [mx, 1.24, mz - 0.26], [0.44, 0.38, 0.04], m.aluminum, { lod: 'detail' }); // Frame
      builder._box('Mailbox', [mx, 1.33, mz - 0.28], [0.28, 0.04, 0.03], m.black, { lod: 'detail' }); // Mail slot
      builder._box('Mailbox', [mx, 1.18, mz - 0.28], [0.28, 0.16, 0.03], m.stainlessSteel, { lod: 'detail' }); // Retrieval door
      builder._box('Mailbox', [mx + 0.10, 1.18, mz - 0.30], [0.03, 0.04, 0.03], m.gold, { lod: 'detail' }); // Lock cylinder
      builder._box('Mailbox', [mx - 0.13, 1.18, mz - 0.29], [0.02, 0.06, 0.02], m.metal, { lod: 'detail' }); // Hinge
    } else if (style === 'pedestal_modern') {
      // Freestanding minimalist brushed-metal pedestal just outside front wall by pedestrian walk
      mx = -6.75;
      mz = lzFrontWall - 0.42;
      my = 1.18;
      builder._box('Mailbox', [mx, 0.04, mz], [0.34, 0.08, 0.34], m.stone, { lod: 'detail' }); // Ground anchor plinth
      builder._box('Mailbox', [mx, 0.56, mz], [0.10, 1.00, 0.10], m.darkGrey, { lod: 'medium' }); // Pedestal post
      builder._box('Mailbox', [mx, my, mz], [0.38, 0.34, 0.42], m.graphite, { lod: 'medium' }); // Main body
      builder._box('Mailbox', [mx, my + 0.18, mz - 0.02], [0.42, 0.06, 0.46], m.stainlessSteel, { lod: 'detail' }); // Sloped rain lid
      builder._box('Mailbox', [mx, my + 0.06, mz - 0.22], [0.28, 0.035, 0.03], m.black, { lod: 'detail' }); // Mail slot
      builder._box('Mailbox', [mx, my - 0.05, mz - 0.22], [0.30, 0.16, 0.03], m.aluminum, { lod: 'detail' }); // Front door
      builder._box('Mailbox', [mx + 0.11, my - 0.05, mz - 0.24], [0.03, 0.04, 0.03], m.gold, { lod: 'detail' }); // Lock
      builder._box('Mailbox', [mx - 0.11, my - 0.05, mz - 0.24], [0.04, 0.03, 0.03], m.stainlessSteel, { lod: 'detail' }); // Handle
    } else if (style === 'premium_wood_metal') {
      // Luxury treated wood & brushed stainless wall-mounted box
      mx = -6.60;
      mz = lzFrontWall - 0.20;
      builder._box('Mailbox', [mx, 1.24, mz + 0.06], [0.48, 0.42, 0.06], m.darkGrey, { lod: 'detail' }); // Back mount plate
      builder._box('Mailbox', [mx, 1.24, mz - 0.04], [0.42, 0.36, 0.22], m.treatedWood, { lod: 'medium' }); // Wood body
      builder._box('Mailbox', [mx, 1.43, mz - 0.06], [0.46, 0.05, 0.26], m.stainlessSteel, { lod: 'detail' }); // Metal rain hood
      builder._box('Mailbox', [mx, 1.32, mz - 0.16], [0.28, 0.035, 0.02], m.black, { lod: 'detail' }); // Slot
      builder._box('Mailbox', [mx, 1.18, mz - 0.16], [0.32, 0.18, 0.03], m.stainlessSteel, { lod: 'detail' }); // Front door
      builder._box('Mailbox', [mx + 0.11, 1.18, mz - 0.18], [0.03, 0.04, 0.03], m.gold, { lod: 'detail' }); // Lock
    } else {
      // Modern wall-mounted architectural dark steel box
      mx = -6.60;
      mz = lzFrontWall - 0.18;
      builder._box('Mailbox', [mx, 1.24, mz - 0.02], [0.42, 0.36, 0.22], m.darkGrey, { lod: 'medium' });
      builder._box('Mailbox', [mx, 1.43, mz - 0.04], [0.46, 0.05, 0.26], m.aluminum, { lod: 'detail' }); // Rain lid
      builder._box('Mailbox', [mx, 1.31, mz - 0.14], [0.28, 0.035, 0.02], m.black, { lod: 'detail' }); // Mail slot
      builder._box('Mailbox', [mx, 1.18, mz - 0.14], [0.32, 0.17, 0.03], m.graphite, { lod: 'detail' }); // Front door
      builder._box('Mailbox', [mx + 0.11, 1.18, mz - 0.16], [0.03, 0.04, 0.03], m.stainlessSteel, { lod: 'detail' }); // Lock
      builder._box('Mailbox', [mx - 0.13, 1.18, mz - 0.16], [0.02, 0.06, 0.02], m.stainlessSteel, { lod: 'detail' }); // Hinge
    }

    // Illuminated / Engraved Architectural House Number Plaque beside mailbox & gate pillar
    const plaqueZ = lzFrontWall - 0.18;
    builder._box('Mailbox', [-2.25, 1.48, plaqueZ], [0.56, 0.28, 0.06], m.darkGrey, { lod: 'medium' });
    builder._box('Mailbox', [-2.25, 1.48, plaqueZ - 0.035], [0.48, 0.20, 0.02], m.ledWarm, { lod: 'detail' });

    const worldPos = builder.transform.localToWorld([mx, my, mz]);
    return {
      id: `mailbox_${villaId}`,
      propertyId: villaId,
      lotId,
      houseNumber,
      style,
      material: style === 'premium_wood_metal' ? 'treated_wood_and_stainless' : 'brushed_dark_metal',
      localPosition: { x: mx, y: my, z: mz },
      worldPosition: {
        x: Number(worldPos[0].toFixed(2)),
        y: Number(worldPos[1].toFixed(2)),
        z: Number(worldPos[2].toFixed(2))
      }
    };
  }
}
