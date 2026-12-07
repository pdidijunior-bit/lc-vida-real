import { Math3D } from '../../../core/Math3D.js';

export class ScaleGridOverlay {
  constructor(engine, materials) {
    this.engine = engine;
    this.m = materials;
    this.g = engine.geometry;
    this.visible = false;
    this.objects = [];
  }

  _spawn(pos, scale, material) {
    const obj = this.engine.addObject({
      geometry: this.g.cube(),
      model: Math3D.compose(pos, [0, 0, 0], scale),
      material,
      chunk: 'world_diag',
      lod: 'primary'
    });
    this.objects.push(obj);
  }

  show(lots = [], facilities = []) {
    if (this.visible) return;
    this.visible = true;

    // 100m reference ground grid across core urban area
    for (let x = -1500; x <= 1500; x += 100) {
      this._spawn([x, 0.24, 0], [0.16, 0.02, 560], this.m.ledBlue);
    }
    for (let z = -560; z <= 560; z += 100) {
      this._spawn([0, 0.24, z], [1500, 0.02, 0.16], this.m.ledBlue);
    }

    // Height calibration poles (10m, 20m, 30m) at central avenue intersection
    for (const [hx, col] of [[-260, this.m.ledGreen], [-254, this.m.ledWarm], [-248, this.m.ledRed]]) {
      const h = hx === -260 ? 10 : hx === -254 ? 20 : 30;
      this._spawn([hx, h / 2, -295], [0.35, h / 2, 0.35], col);
    }

    // Sample lot & facility boundary markers
    for (let i = 0; i < Math.min(lots.length, 20); i++) {
      const l = lots[i];
      this._spawn([l.cx, 0.30, l.minZ], [l.width / 2, 0.04, 0.12], this.m.yellow);
      this._spawn([l.cx, 0.30, l.maxZ], [l.width / 2, 0.04, 0.12], this.m.yellow);
    }
    for (const f of facilities) {
      const b = f.parcelBounds;
      const cx = (b.minX + b.maxX) / 2;
      const cz = (b.minZ + b.maxZ) / 2;
      this._spawn([cx, f.dimensions.height + 0.4, cz], [0.3, 0.3, 0.3], this.m.ledRed);
    }
  }

  hide() {
    if (!this.visible) return;
    for (const obj of this.objects) {
      this.engine.removeObject(obj);
    }
    this.objects.length = 0;
    this.visible = false;
  }

  toggle(lots = [], facilities = []) {
    if (this.visible) this.hide();
    else this.show(lots, facilities);
    return this.visible;
  }
}
