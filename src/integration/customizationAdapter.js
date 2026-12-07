import { SKIN_TONE_PALETTE } from '../characters/customization/skinPalette.js';
import { HAIR_COLOR_PALETTE } from '../characters/customization/hairPalette.js';
import {
  HAIR_CATEGORIES_BY_GENDER,
  HAIR_STYLE_OPTIONS,
  getHairStylesForGender
} from '../characters/customization/hairStyles.js';

/**
 * Facade exposed by TalatonaVilaNobre and GameHUD for real-time CAIRO 3D
 * character switching (Kairo / Maya), skin tones, hair styles, and hair colors.
 */
export class CustomizationAdapter {
  constructor({
    characterManager,
    rigAdapter,
    animationAdapter,
    controller,
    cameraAdapter
  }) {
    this.characterManager = characterManager;
    this.rigAdapter = rigAdapter;
    this.animationAdapter = animationAdapter;
    this.controller = controller ?? null;
    this.cameraAdapter = cameraAdapter ?? null;
  }

  getCatalog() {
    return {
      genders: [
        { id: 'male', label: 'Kairo (Masculino)', heightMeters: 1.78 },
        { id: 'female', label: 'Maya (Feminino)', heightMeters: 1.69 }
      ],
      skinTones: SKIN_TONE_PALETTE,
      hairColors: HAIR_COLOR_PALETTE,
      hairCategoriesByGender: HAIR_CATEGORIES_BY_GENDER,
      hairStyles: HAIR_STYLE_OPTIONS,
      getHairStylesForGender
    };
  }

  getState() {
    return {
      ...this.characterManager.state,
      hairStyle: this.characterManager.getActiveHairStyle(),
      name: this.characterManager.activeRig?.name ?? 'Kairo',
      triangles: this.characterManager.activeRig?.getTriangleCount() ?? 0
    };
  }

  setGender(gender) {
    const nextRig = this.characterManager.setGender(gender);
    this.rigAdapter.setRig(nextRig);
    this.animationAdapter.setRig(nextRig);
    const spec = this.characterManager.getCameraSpec();
    this.controller?.setCapsuleHeight?.(spec.capsuleHeight);
    this.cameraAdapter?.syncCamera?.();
    this.rigAdapter.updateSkinning();
    return this.getState();
  }

  setSkinTone(toneId) {
    this.characterManager.setSkinTone(toneId);
    this.rigAdapter.syncRigParts();
    return this.getState();
  }

  setHairColor(colorId) {
    this.characterManager.setHairColor(colorId);
    this.rigAdapter.syncRigParts();
    return this.getState();
  }

  setHairStyle(styleId) {
    this.characterManager.setHairStyle(styleId);
    this.rigAdapter.syncRigParts();
    return this.getState();
  }

  onChange(fn) {
    return this.characterManager.onChange(fn);
  }
}
