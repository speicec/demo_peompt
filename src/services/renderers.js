import { SUPPORTED_MODELS } from '../domain/schema.js';

function joinSegments(segments) {
  return segments.filter(Boolean).join(', ');
}

export function applyVariantSelection(prompt, variantSelection = {}) {
  const nextPrompt = structuredClone(prompt);

  for (const field of ['lighting', 'mood']) {
    const index = Number(variantSelection?.[field]);
    if (Number.isInteger(index) && index >= 0 && index < (nextPrompt[field]?.variants?.length ?? 0)) {
      nextPrompt[field].base = nextPrompt[field].variants[index];
    }
  }

  return nextPrompt;
}

function createSharedSegments(prompt) {
  return {
    subject: [prompt.subject.name, ...prompt.subject.attributes].filter(Boolean).join(', '),
    scene: [prompt.scene.location, prompt.scene.background, ...prompt.scene.props].filter(Boolean).join(', '),
    composition: [prompt.composition.shot_type, prompt.composition.angle, prompt.composition.framing].filter(Boolean).join(', '),
    style: [prompt.style.visual_style, ...prompt.style.color_palette].filter(Boolean).join(', '),
    quality: [...prompt.quality.details].filter(Boolean).join(', '),
    lighting: prompt.lighting.base,
    mood: prompt.mood.base,
    include: prompt.constraints.must_include.join(', ')
  };
}

export function renderForFlux(prompt) {
  const shared = createSharedSegments(prompt);
  return {
    positive: joinSegments([
      shared.subject,
      shared.scene,
      shared.composition,
      shared.style,
      shared.lighting,
      shared.mood,
      shared.quality,
      shared.include
    ]),
    negative: prompt.negative_prompt
  };
}

export function renderForSDXL(prompt) {
  const shared = createSharedSegments(prompt);
  return {
    positive: joinSegments([
      `commercial product photo of ${shared.subject}`,
      `scene: ${shared.scene}`,
      `composition: ${shared.composition}`,
      `style: ${shared.style}`,
      `lighting: ${shared.lighting}`,
      `mood: ${shared.mood}`,
      `quality: ${shared.quality}`,
      shared.include ? `must include: ${shared.include}` : ''
    ]),
    negative: prompt.negative_prompt
  };
}

export function renderForPony(prompt) {
  const shared = createSharedSegments(prompt);
  return {
    positive: joinSegments([
      `score_9, score_8_up`,
      shared.subject,
      `commercial shoot`,
      shared.style,
      shared.scene,
      shared.lighting,
      shared.mood,
      shared.composition,
      shared.quality,
      shared.include
    ]),
    negative: prompt.negative_prompt
  };
}

export function renderModelPrompts(prompt, selectedModels = SUPPORTED_MODELS, options = {}) {
  const renderers = {
    flux: renderForFlux,
    sdxl: renderForSDXL,
    pony: renderForPony
  };
  const effectivePrompt = applyVariantSelection(prompt, options.variantSelection);

  return selectedModels.reduce((accumulator, model) => {
    if (!renderers[model]) {
      throw new Error(`Unsupported model: ${model}`);
    }

    accumulator[model] = renderers[model](effectivePrompt);
    return accumulator;
  }, {});
}
