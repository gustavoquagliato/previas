// Ordem das etapas sobre os pixels: auto, LUT, ajustes, vinheta, grão.
import { applyAuto } from './auto.js';
import { applyLut } from './lut.js';
import { applyAdjust, applyVignette, applyGrain } from './effects.js';

const VIGNETTE = { color: -10, bw: -18 };

export function defaultRecipe(bw = false) {
  return {
    bw,
    grain: bw,
    adjust: { exposure: 0, contrast: 0, temp: 0, tint: 0, highlights: 0, shadows: 0 },
    auto: { ev: 0, gains: [1, 1, 1] },
    crop: null,
    angle: 0,
  };
}

// step(nome, função) permite medir cada etapa.
export function renderPixels(image, recipe, luts, seed, step = (name, run) => run()) {
  const kind = recipe.bw ? 'bw' : 'color';
  step('auto', () => applyAuto(image, recipe.auto));
  step('lut', () => applyLut(image, luts[kind]));
  step('ajustes', () => applyAdjust(image, recipe.adjust));
  step('vinheta', () => applyVignette(image, VIGNETTE[kind]));
  if (recipe.grain) step('grão', () => applyGrain(image, 28, 30, seed));
  return image;
}
