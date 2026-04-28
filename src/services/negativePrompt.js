const GENERIC_NEGATIVE_TERMS = [
  'low quality',
  'blurry',
  'distorted product',
  'extra objects',
  'bad anatomy',
  'watermark',
  'text artifacts',
  'cropped subject'
];

const CATEGORY_NEGATIVE_TERMS = {
  product: ['damaged packaging', 'misaligned label', 'deformed silhouette']
};

export function generateNegativePrompt(prompt) {
  const terms = new Set(GENERIC_NEGATIVE_TERMS);

  for (const value of CATEGORY_NEGATIVE_TERMS[prompt.subject?.category] ?? []) {
    terms.add(value);
  }

  for (const value of prompt.constraints?.must_avoid ?? []) {
    terms.add(value);
  }

  return [...terms].join(', ');
}
