// Receita de cada foto.
import { defaultRecipe } from './core/pipeline.js';

export const recipeOf = (photo) => photo.recipe ?? { ...defaultRecipe(), auto: null };

export const setBw = (recipe, bw) => ({ ...recipe, bw, grain: bw });

// Leva o visual; auto, recorte e giro são de cada foto.
export const copyRecipe = (from, to) => ({ ...to, bw: from.bw, grain: from.grain, adjust: { ...from.adjust } });
