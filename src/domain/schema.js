import path from 'node:path';

export const SUPPORTED_MODELS = ['flux', 'sdxl', 'pony'];

const DEFAULT_VARIANTS = {
  lighting: {
    base: 'soft diffused studio lighting',
    variants: []
  },
  mood: {
    base: 'clean and trustworthy',
    variants: []
  }
};

export function createEmptyCanonicalPrompt({ sourceText = '', seed = 0, now = new Date().toISOString() } = {}) {
  return {
    source_text: sourceText,
    language: 'zh-CN',
    task_type: 'ecommerce_image',
    subject: {
      category: 'product',
      name: '',
      attributes: []
    },
    scene: {
      location: 'studio',
      background: 'clean gradient',
      props: []
    },
    composition: {
      shot_type: 'hero shot',
      angle: 'three-quarter',
      framing: 'centered'
    },
    style: {
      visual_style: 'premium commercial photography',
      color_palette: []
    },
    lighting: structuredClone(DEFAULT_VARIANTS.lighting),
    mood: structuredClone(DEFAULT_VARIANTS.mood),
    quality: {
      details: ['sharp focus', 'high detail', 'commercial quality']
    },
    constraints: {
      must_include: [],
      must_avoid: []
    },
    negative_prompt: '',
    adapter_overrides: {
      flux: {},
      sdxl: {},
      pony: {}
    },
    metadata: {
      seed,
      created_at: now,
      version: 'v1'
    }
  };
}

function ensureString(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function ensureArray(value) {
  return Array.isArray(value)
    ? value.map((item) => ensureString(item)).filter(Boolean)
    : [];
}

function ensureObject(value, fallback) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : fallback;
}

export function normalizeCanonicalPrompt(input, { sourceText = '', seed = 0, now = new Date().toISOString() } = {}) {
  const base = createEmptyCanonicalPrompt({ sourceText, seed, now });
  const raw = ensureObject(input, {});

  const normalized = {
    ...base,
    source_text: ensureString(raw.source_text, ensureString(sourceText)),
    language: ensureString(raw.language, base.language),
    task_type: ensureString(raw.task_type, base.task_type),
    subject: {
      category: ensureString(raw.subject?.category, base.subject.category),
      name: ensureString(raw.subject?.name, 'generic product'),
      attributes: ensureArray(raw.subject?.attributes)
    },
    scene: {
      location: ensureString(raw.scene?.location, base.scene.location),
      background: ensureString(raw.scene?.background, base.scene.background),
      props: ensureArray(raw.scene?.props)
    },
    composition: {
      shot_type: ensureString(raw.composition?.shot_type, base.composition.shot_type),
      angle: ensureString(raw.composition?.angle, base.composition.angle),
      framing: ensureString(raw.composition?.framing, base.composition.framing)
    },
    style: {
      visual_style: ensureString(raw.style?.visual_style, base.style.visual_style),
      color_palette: ensureArray(raw.style?.color_palette)
    },
    lighting: {
      base: ensureString(raw.lighting?.base, base.lighting.base),
      variants: ensureArray(raw.lighting?.variants)
    },
    mood: {
      base: ensureString(raw.mood?.base, base.mood.base),
      variants: ensureArray(raw.mood?.variants)
    },
    quality: {
      details: ensureArray(raw.quality?.details).length ? ensureArray(raw.quality?.details) : base.quality.details
    },
    constraints: {
      must_include: ensureArray(raw.constraints?.must_include),
      must_avoid: ensureArray(raw.constraints?.must_avoid)
    },
    negative_prompt: ensureString(raw.negative_prompt),
    adapter_overrides: {
      flux: ensureObject(raw.adapter_overrides?.flux, {}),
      sdxl: ensureObject(raw.adapter_overrides?.sdxl, {}),
      pony: ensureObject(raw.adapter_overrides?.pony, {})
    },
    metadata: {
      seed: Number.isFinite(Number(raw.metadata?.seed)) ? Number(raw.metadata.seed) : seed,
      created_at: ensureString(raw.metadata?.created_at, now),
      version: ensureString(raw.metadata?.version, base.metadata.version)
    }
  };

  return normalized;
}

export function validateCanonicalPrompt(prompt) {
  const errors = [];

  if (!ensureString(prompt?.source_text)) {
    errors.push('source_text is required');
  }

  if (!ensureString(prompt?.subject?.name)) {
    errors.push('subject.name is required');
  }

  if (!SUPPORTED_MODELS.every((model) => prompt?.adapter_overrides && prompt.adapter_overrides[model] && typeof prompt.adapter_overrides[model] === 'object')) {
    errors.push('adapter_overrides must include flux, sdxl, and pony objects');
  }

  for (const field of ['lighting', 'mood']) {
    if (!ensureString(prompt?.[field]?.base)) {
      errors.push(`${field}.base is required`);
    }

    if (!Array.isArray(prompt?.[field]?.variants)) {
      errors.push(`${field}.variants must be an array`);
    }
  }

  if (!Array.isArray(prompt?.quality?.details) || prompt.quality.details.length === 0) {
    errors.push('quality.details must contain at least one value');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

export function resolveProjectPath(...segments) {
  return path.join(process.cwd(), ...segments);
}

