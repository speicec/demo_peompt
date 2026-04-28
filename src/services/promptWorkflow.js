import { normalizeCanonicalPrompt, validateCanonicalPrompt, SUPPORTED_MODELS } from '../domain/schema.js';
import { PromptInputError, parseNaturalLanguageToPromptHeuristic, parseNaturalLanguageToPromptWithLlm } from './parser.js';
import { generateNegativePrompt } from './negativePrompt.js';
import { applyVariants } from './variantGenerator.js';
import { renderModelPrompts } from './renderers.js';
import { getLlmConfig, isOpenAiCompatibleConfigured } from './env.js';

export { PromptInputError } from './parser.js';

function ensureSelectedModels(models) {
  if (!Array.isArray(models) || models.length === 0) {
    return [...SUPPORTED_MODELS];
  }

  const selectedModels = models.filter((model) => SUPPORTED_MODELS.includes(model));
  return selectedModels.length ? selectedModels : [...SUPPORTED_MODELS];
}

function ensureEnrichedPrompt(normalized) {
  const promptWithNegative = {
    ...normalized,
    negative_prompt: normalized.negative_prompt || generateNegativePrompt(normalized)
  };

  if (promptWithNegative.lighting.variants.length === 3 && promptWithNegative.mood.variants.length === 3) {
    return promptWithNegative;
  }

  return applyVariants(promptWithNegative, promptWithNegative.metadata.seed);
}

async function parseSourceText(sourceText) {
  const llmConfig = getLlmConfig();
  if (isOpenAiCompatibleConfigured()) {
    try {
      return await parseNaturalLanguageToPromptWithLlm(sourceText, llmConfig);
    } catch (error) {
      if (error instanceof PromptInputError) {
        return parseNaturalLanguageToPromptHeuristic(sourceText);
      }
      throw error;
    }
  }

  return parseNaturalLanguageToPromptHeuristic(sourceText);
}

export async function buildPromptFromText({ sourceText, selectedModels, seed = 0, now = new Date().toISOString(), variantSelection }) {
  const parsed = await parseSourceText(sourceText);
  return buildPromptFromCanonicalJson({ canonicalJson: parsed, sourceText, selectedModels, seed, now, variantSelection });
}

export function buildPromptFromCanonicalJson({ canonicalJson, sourceText, selectedModels, seed = 0, now = new Date().toISOString(), variantSelection }) {
  const normalized = normalizeCanonicalPrompt(canonicalJson, { sourceText, seed, now });
  const enriched = ensureEnrichedPrompt(normalized);

  const validation = validateCanonicalPrompt(enriched);
  if (!validation.valid) {
    throw new PromptInputError(`JSON 校验失败: ${validation.errors.join('; ')}`);
  }

  const chosenModels = ensureSelectedModels(selectedModels);
  return {
    canonicalJson: enriched,
    renderedPrompts: renderModelPrompts(enriched, chosenModels, { variantSelection }),
    generationParams: {
      seed: enriched.metadata.seed,
      selectedModels: chosenModels,
      variantSelection: {
        lighting: Number.isInteger(Number(variantSelection?.lighting)) ? Number(variantSelection.lighting) : null,
        mood: Number.isInteger(Number(variantSelection?.mood)) ? Number(variantSelection.mood) : null
      }
    }
  };
}

