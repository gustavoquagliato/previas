// Ordem das etapas sobre os pixels: auto e LUT, ajustes, vinheta, grão.
import { applyLut } from './lut.js';
import { applySoft } from './soft.js';
import { mixLut } from './mix.js';
import { applyAdjust, applyVignette, applyGrain, gainTables } from './effects.js';

const VIGNETTE = { color: -10, bw: -18 };

// Versão do visual padrão: ao mudar cor, auto ou realces, suba o número.
export const LOOK = 2;

export function defaultRecipe(bw = false) {
  return {
    v: LOOK,
    bw,
    grain: bw,
    adjust: { exposure: 0, contrast: 0, temp: 0, tint: 0, highlights: -80, shadows: 0 },
    soft: 12,
    mix: { red: { sat: -10, lum: -4 }, orange: { sat: -13, lum: 8 }, yellow: { sat: 0, lum: 20 } },
    auto: { ev: 0, gains: [1, 1, 1] },
    crop: null,
    angle: 0,
  };
}

// step(nome, função) permite medir cada etapa.
export function renderPixels(image, recipe, luts, seed, step = (name, run) => run()) {
  const kind = recipe.bw ? 'bw' : 'color';
  // A correção automática entra nas tabelas de entrada da LUT: uma passada só.
  const { ev, gains } = recipe.auto;
  step('lut', () => applyLut(image, recipe.bw ? luts.bw : mixLut(luts.color, recipe.mix), gainTables(gains.map((g) => g * 2 ** ev))));
  step('ajustes', () => applyAdjust(image, recipe.adjust));
  step('suave', () => applySoft(image, recipe.soft));
  step('vinheta', () => applyVignette(image, VIGNETTE[kind]));
  if (recipe.grain) step('grão', () => applyGrain(image, 28, 30, seed));
  return image;
}
