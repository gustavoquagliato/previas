// Receita de cada foto.
import { defaultRecipe } from './core/pipeline.js';

export const recipeOf = (photo) => photo.recipe ?? { ...defaultRecipe(), auto: null };

export const setBw = (recipe, bw) => ({ ...recipe, bw, grain: bw });

// Leva o visual; auto, recorte e giro são de cada foto.
export const copyRecipe = (from, to) => ({ ...to, bw: from.bw, grain: from.grain, adjust: { ...from.adjust } });

// A outra versão da mesma foto (colorida ↔ PB), para "Manter as duas".
export function twinOf({ key, work, thumb, model, source }, recipe) {
  const bw = !recipe.bw;
  return { key: `${key.replace(/\|(pb|cor)$/, '')}|${bw ? 'pb' : 'cor'}`, work, thumb, model, source, recipe: setBw(recipe, bw) };
}
