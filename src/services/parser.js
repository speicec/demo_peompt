const PRODUCT_RULES = [
  { match: /(跑鞋|运动鞋|鞋子|鞋)/i, name: 'running shoes', attributes: ['lightweight'] },
  { match: /(连衣裙|裙子|dress)/i, name: 'dress', attributes: ['fashionable fabric'] },
  { match: /(包包|手袋|背包|bag)/i, name: 'bag', attributes: ['premium material'] },
  { match: /(耳机|headphone)/i, name: 'headphones', attributes: ['sleek industrial design'] },
  { match: /(护肤|面霜|精华|skincare)/i, name: 'skincare product', attributes: ['clean packaging'] },
  { match: /(手表|watch)/i, name: 'watch', attributes: ['polished metal finish'] },
  { match: /(香水|perfume)/i, name: 'perfume bottle', attributes: ['glass bottle'] }
];

const ATTRIBUTE_RULES = [
  [/白色|white/i, 'white'],
  [/黑色|black/i, 'black'],
  [/银色|silver/i, 'silver'],
  [/蓝色|blue/i, 'blue'],
  [/金色|gold/i, 'gold'],
  [/皮革|leather/i, 'leather'],
  [/金属|metal/i, 'metallic'],
  [/极简|minimal/i, 'minimal']
];

const STYLE_RULES = [
  [/高端|premium|高级/i, 'premium commercial photography'],
  [/极简|minimal/i, 'minimal commercial photography'],
  [/时尚|fashion/i, 'fashion editorial product photography'],
  [/科技|tech/i, 'sleek futuristic product photography'],
  [/清新|fresh/i, 'clean bright commercial photography']
];

const LOCATION_RULES = [
  [/工作室|studio|棚拍/i, 'studio'],
  [/户外|outdoor/i, 'outdoor'],
  [/桌面|desktop|tabletop/i, 'tabletop'],
  [/家居|home/i, 'home interior']
];

const BACKGROUND_RULES = [
  [/纯色|纯白|白底/i, 'clean solid background'],
  [/渐变|gradient/i, 'clean gradient'],
  [/自然场景|lifestyle/i, 'lifestyle environment'],
  [/透明/i, 'transparent-style isolated background']
];

const SHOT_RULES = [
  [/特写|close-up/i, 'close-up'],
  [/主图|hero/i, 'hero shot'],
  [/平铺|flat lay/i, 'flat lay'],
  [/半身|medium shot/i, 'medium shot']
];

const ANGLE_RULES = [
  [/俯拍|top-down/i, 'top-down'],
  [/侧面|side/i, 'side angle'],
  [/正面|front/i, 'front angle'],
  [/45度|three-quarter/i, 'three-quarter']
];

const LIGHTING_RULES = [
  [/柔光|soft light/i, 'soft diffused studio lighting'],
  [/高亮|明亮|bright/i, 'bright e-commerce catalog lighting'],
  [/戏剧|dramatic/i, 'dramatic side lighting'],
  [/自然光|daylight/i, 'natural daylight lighting']
];

const MOOD_RULES = [
  [/高级|premium/i, 'premium and trustworthy'],
  [/活力|energetic/i, 'energetic and modern'],
  [/优雅|elegant/i, 'calm and elegant'],
  [/清爽|clean|清新/i, 'clean and refreshing']
];

const COLOR_RULES = [
  [/白色|white/i, 'white'],
  [/黑色|black/i, 'black'],
  [/蓝色|blue/i, 'blue'],
  [/银色|silver/i, 'silver'],
  [/金色|gold/i, 'gold'],
  [/粉色|pink/i, 'pink']
];

function firstMatch(text, rules, fallback) {
  for (const [pattern, value] of rules) {
    if (pattern.test(text)) {
      return value;
    }
  }

  return fallback;
}

function collectMatches(text, rules) {
  const matches = [];

  for (const [pattern, value] of rules) {
    if (pattern.test(text) && !matches.includes(value)) {
      matches.push(value);
    }
  }

  return matches;
}

function detectProduct(text) {
  for (const rule of PRODUCT_RULES) {
    if (rule.match.test(text)) {
      return rule;
    }
  }

  return null;
}

function stripCodeFence(rawText) {
  return rawText.replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
}

function buildLlmPrompt(sourceText) {
  return [
    'You convert e-commerce image prompt descriptions into compact structured JSON.',
    'Return JSON only. No markdown. No explanation.',
    'Output keys: source_text, language, subject, scene, composition, style, lighting, mood, constraints.',
    'subject must include category, name, attributes.',
    'scene must include location, background, props.',
    'composition must include shot_type, angle, framing.',
    'style must include visual_style, color_palette.',
    'lighting must include base.',
    'mood must include base.',
    'constraints must include must_include and must_avoid arrays.',
    'If the input is too vague, return the best structured guess but keep fields conservative and generic.',
    `Input: ${sourceText}`
  ].join('\n');
}

export class PromptInputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PromptInputError';
  }
}

function assertPromptSpecificity(text) {
  if (text.length < 6) {
    throw new PromptInputError('输入太短，请至少描述商品、场景或风格中的两项。');
  }

  const product = detectProduct(text);
  const descriptorScore = [
    product?.name,
    firstMatch(text, STYLE_RULES, ''),
    firstMatch(text, LOCATION_RULES, ''),
    firstMatch(text, LIGHTING_RULES, ''),
    firstMatch(text, MOOD_RULES, '')
  ].filter(Boolean).length;

  if (!product && descriptorScore < 2) {
    throw new PromptInputError('描述还不够具体，请补充商品主体、场景、风格、光线中的至少两项。');
  }
}

export function parseNaturalLanguageToPromptHeuristic(sourceText) {
  const text = String(sourceText ?? '').trim();
  assertPromptSpecificity(text);

  const product = detectProduct(text);
  const matchedDescriptors = [
    ...collectMatches(text, ATTRIBUTE_RULES),
    ...collectMatches(text, COLOR_RULES)
  ];

  return {
    source_text: text,
    language: /[\u4e00-\u9fff]/.test(text) ? 'zh-CN' : 'en',
    subject: {
      category: 'product',
      name: product?.name ?? 'generic product',
      attributes: [...new Set([...(product?.attributes ?? []), ...matchedDescriptors])]
    },
    scene: {
      location: firstMatch(text, LOCATION_RULES, 'studio'),
      background: firstMatch(text, BACKGROUND_RULES, 'clean gradient'),
      props: []
    },
    composition: {
      shot_type: firstMatch(text, SHOT_RULES, 'hero shot'),
      angle: firstMatch(text, ANGLE_RULES, 'three-quarter'),
      framing: /居中|center/i.test(text) ? 'centered' : 'balanced'
    },
    style: {
      visual_style: firstMatch(text, STYLE_RULES, 'premium commercial photography'),
      color_palette: collectMatches(text, COLOR_RULES)
    },
    lighting: {
      base: firstMatch(text, LIGHTING_RULES, 'soft diffused studio lighting')
    },
    mood: {
      base: firstMatch(text, MOOD_RULES, 'clean and trustworthy')
    },
    constraints: {
      must_include: /必须|must include/i.test(text) ? [text] : [],
      must_avoid: /不要|避免|no /i.test(text) ? [text] : []
    }
  };
}

export async function parseNaturalLanguageToPromptWithLlm(sourceText, llmConfig) {
  const text = String(sourceText ?? '').trim();
  assertPromptSpecificity(text);

  const response = await fetch(`${llmConfig.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${llmConfig.apiKey}`
    },
    body: JSON.stringify({
      model: llmConfig.model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You are a structured prompt compiler.' },
        { role: 'user', content: buildLlmPrompt(text) }
      ]
    })
  });

  if (!response.ok) {
    throw new PromptInputError(`LLM 请求失败: ${response.status}`);
  }

  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  if (!content) {
    throw new PromptInputError('LLM 未返回可用内容。');
  }

  try {
    return JSON.parse(stripCodeFence(content));
  } catch {
    throw new PromptInputError('LLM 返回的不是有效 JSON。');
  }
}
