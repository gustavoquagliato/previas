// Receita de cada foto.
import { defaultRecipe, LOOK } from './core/pipeline.js';

export function recipeOf({ recipe }) {
  if (!recipe) return { ...defaultRecipe(), auto: null };
  if (recipe.v === LOOK) return recipe;
  // Visual antigo: mede de novo e sobe o realce que ainda era o padrão.
  const { highlights } = recipe.adjust;
  const next = highlights === -60 ? defaultRecipe().adjust.highlights : highlights;
  return { ...recipe, v: LOOK, auto: null, adjust: { ...recipe.adjust, highlights: next } };
}

export const needsPreview = (photo) => !photo.preview || photo.recipe?.v !== LOOK;

export const setBw = (recipe, bw) => ({ ...recipe, bw, grain: bw });

// Leva o visual; auto, recorte e giro são de cada foto.
export const copyRecipe = (from, to) => ({ ...to, bw: from.bw, grain: from.grain, adjust: { ...from.adjust } });

// A outra versão da mesma foto (colorida ↔ PB), para "Manter as duas".
export function twinOf({ key, work, thumb, model, source }, recipe) {
  const bw = !recipe.bw;
  return { key: `${key.replace(/\|(pb|cor)$/, '')}|${bw ? 'pb' : 'cor'}`, work, thumb, model, source, recipe: setBw(recipe, bw) };
}
