function hashSeed(input) {
  let hash = 2166136261;

  for (const char of String(input)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function createPrng(seedInput) {
  let state = hashSeed(seedInput) || 1;

  return function next() {
    state += 0x6D2B79F5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LIGHTING_POOL = [
  'high-key studio lighting',
  'side-lit dramatic lighting',
  'bright e-commerce catalog lighting',
  'soft daylight window lighting',
  'premium rim lighting',
  'clean overhead studio lighting'
];

const MOOD_POOL = [
  'minimal and premium',
  'energetic and modern',
  'calm and elegant',
  'clean and trustworthy',
  'fresh and optimistic',
  'bold and fashionable'
];

function pickVariants(base, pool, seed, fieldName) {
  const prng = createPrng(`${seed}:${fieldName}:${base}`);
  const candidates = pool.filter((item) => item !== base);
  const bag = [...candidates];
  const chosen = [];

  while (bag.length && chosen.length < 3) {
    const index = Math.floor(prng() * bag.length);
    const [value] = bag.splice(index, 1);
    if (!chosen.includes(value)) {
      chosen.push(value);
    }
  }

  while (chosen.length < 3) {
    chosen.push(`${base} variation ${chosen.length + 1}`);
  }

  return chosen;
}

export function applyVariants(prompt, seed = 0) {
  const nextPrompt = structuredClone(prompt);
  nextPrompt.lighting.variants = pickVariants(nextPrompt.lighting.base, LIGHTING_POOL, seed, 'lighting');
  nextPrompt.mood.variants = pickVariants(nextPrompt.mood.base, MOOD_POOL, seed, 'mood');
  return nextPrompt;
}
