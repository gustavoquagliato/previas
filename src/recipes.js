// Receita de cada foto.
import { defaultRecipe } from './core/pipeline.js';

export const recipeOf = (photo) => photo.recipe ?? { ...defaultRecipe(), auto: null };
