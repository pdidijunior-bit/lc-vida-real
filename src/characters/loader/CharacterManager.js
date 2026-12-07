import { createSharedTextureAtlas } from '../textures/characterTextures.js';
import { createMaleCharacterRig } from '../male/maleAnatomyMesh.js';
import { createFemaleCharacterRig } from '../female/femaleAnatomyMesh.js';
import { getHairStylesForGender } from '../customization/hairStyles.js';
import { HAIR_COLOR_PALETTE } from '../customization/hairPalette.js';
import { SKIN_TONE_PALETTE } from '../customization/skinPalette.js';

export const DEFAULT_CUSTOMIZATION = {
  gender: 'male',
  skinTone: 'castanho_medio',
  hairColor: 'preto_natural',
  maleHairStyle: 'afro',
  femaleHairStyle: 'boxBraidsMediasF'
};

/**
 * Coordinates the active CAIRO 3D character rig (Male Kairo / Female Maya),
 * shares procedural WebGL CanvasTextures across gender switches, and manages customization state.
 */
export class CharacterManager {
  constructor(gl = null, initial = {}) {
    this.gl = gl;
    this.atlas = createSharedTextureAtlas(gl);
    this.state = { ...DEFAULT_CUSTOMIZATION, ...initial };
    this.rigs = new Map();
    this.activeRig = null;
    this.listeners = new Set();

    this.setGender(this.state.gender);
  }

  getActiveHairStyle() {
    return this.state.gender === 'female' ? this.state.femaleHairStyle : this.state.maleHairStyle;
  }

  getOrCreateRig(gender) {
    if (this.rigs.has(gender)) return this.rigs.get(gender);
    const hairStyle = gender === 'female' ? this.state.femaleHairStyle : this.state.maleHairStyle;
    const rig = gender === 'female'
      ? createFemaleCharacterRig(hairStyle, this.state.hairColor, this.state.skinTone, this.atlas)
      : createMaleCharacterRig(hairStyle, this.state.hairColor, this.state.skinTone, this.atlas);
    this.rigs.set(gender, rig);
    return rig;
  }

  setGender(gender) {
    const nextGender = gender === 'female' ? 'female' : 'male';
    this.state.gender = nextGender;
    const rig = this.getOrCreateRig(nextGender);
    rig.setSkinTone(this.state.skinTone);
    rig.setHairColor(this.state.hairColor);
    rig.setHairStyle(this.getActiveHairStyle());
    this.activeRig = rig;
    this._emit();
    return rig;
  }

  setSkinTone(toneId) {
    if (!SKIN_TONE_PALETTE.some((t) => t.id === toneId)) return;
    this.state.skinTone = toneId;
    if (this.activeRig) this.activeRig.setSkinTone(toneId);
    this._emit();
  }

  setHairColor(colorId) {
    if (!HAIR_COLOR_PALETTE.some((c) => c.id === colorId)) return;
    this.state.hairColor = colorId;
    if (this.activeRig) this.activeRig.setHairColor(colorId);
    this._emit();
  }

  setHairStyle(styleId) {
    const allowed = getHairStylesForGender(this.state.gender);
    if (!allowed.some((s) => s.id === styleId)) return 0;
    if (this.state.gender === 'female') {
      this.state.femaleHairStyle = styleId;
    } else {
      this.state.maleHairStyle = styleId;
    }
    const buildMs = this.activeRig ? this.activeRig.setHairStyle(styleId) : 0;
    this._emit();
    return buildMs;
  }

  getCameraSpec() {
    const isFemale = this.state.gender === 'female';
    return {
      eyeHeight1P: isFemale ? 1.584 : 1.66,
      pivotHeight3P: isFemale ? 1.44 : 1.52,
      capsuleHeight: isFemale ? 1.69 : 1.78
    };
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit() {
    const snapshot = {
      ...this.state,
      hairStyle: this.getActiveHairStyle(),
      name: this.activeRig?.name ?? 'Kairo',
      triangles: this.activeRig?.getTriangleCount() ?? 0
    };
    for (const fn of this.listeners) fn(snapshot);
  }

  dispose() {
    for (const rig of this.rigs.values()) rig.dispose();
    this.rigs.clear();
    this.atlas.dispose();
  }
}
