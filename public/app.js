const state = {
  canonicalJson: null,
  renderedPrompts: {},
  variantSelection: {
    lighting: null,
    mood: null
  }
};

function byId(id) {
  return document.getElementById(id);
}

function createNode(tag, options = {}) {
  const node = document.createElement(tag);
  if (options.className) node.className = options.className;
  if (options.text) node.textContent = options.text;
  if (options.type) node.type = options.type;
  if (options.value !== undefined) node.value = options.value;
  if (options.dataset) {
    for (const [key, value] of Object.entries(options.dataset)) {
      node.dataset[key] = String(value);
    }
  }
  return node;
}

function getSelectedModels() {
  return [...document.querySelectorAll('.checkbox-group input:checked')].map((input) => input.value);
}

function setModelCheckboxes(models) {
  const targetModels = Array.isArray(models) && models.length ? models : ['flux', 'sdxl', 'pony'];
  for (const input of document.querySelectorAll('.checkbox-group input')) {
    input.checked = targetModels.includes(input.value);
  }
}

function getDefaultVariantSelection() {
  return { lighting: null, mood: null };
}

export function getVariantOptions(canonicalJson, field, selectedIndex = null) {
  const base = canonicalJson?.[field]?.base;
  const variants = canonicalJson?.[field]?.variants ?? [];
  return [
    { label: `Base · ${base}`, index: null, active: selectedIndex === null },
    ...variants.map((value, index) => ({ label: `V${index + 1} · ${value}`, index, active: selectedIndex === index }))
  ];
}

export function createWorkbenchStateFromRecord(record) {
  return {
    sourceText: record.source_text,
    canonicalJson: record.canonical_json,
    renderedPrompts: record.rendered_prompts,
    selectedModels: record.generation_params?.selectedModels ?? Object.keys(record.rendered_prompts ?? {}),
    seed: record.generation_params?.seed ?? record.canonical_json?.metadata?.seed ?? 0,
    variantSelection: {
      ...getDefaultVariantSelection(),
      ...(record.generation_params?.variantSelection ?? {})
    },
    note: record.generation_params?.note ?? '',
    tags: record.tags ?? [],
    images: record.images ?? []
  };
}

export function createSaveRequest({ sourceText, canonicalJson, seed, note, selectedModels, variantSelection, imageValue, tagValue }) {
  return {
    sourceText,
    canonicalJson,
    generationParams: {
      seed,
      note,
      selectedModels,
      variantSelection
    },
    images: imageValue
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
      .map((path) => ({ path, model: 'reference' })),
    tags: tagValue
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
  };
}

export function formatRequestError(error) {
  return error instanceof Error ? error.message : '请求失败';
}

function setStatus(message, tone = 'idle') {
  byId('status-message').textContent = message;
  const pill = byId('status-pill');
  pill.textContent = tone === 'error' ? '失败' : tone === 'success' ? '已生成' : tone === 'saving' ? '保存中' : '处理中';
  pill.style.color = tone === 'error' ? 'var(--danger)' : tone === 'success' ? 'var(--accent-2)' : 'var(--accent)';
}

function parseJsonEditor() {
  const raw = byId('json-output').value.trim();
  if (!raw) {
    throw new Error('当前没有可渲染的 JSON。');
  }

  return JSON.parse(raw);
}

function renderVariantField(field, canonicalJson, selectedIndex) {
  const list = byId(`${field}-variants`);
  list.innerHTML = '';
  for (const option of getVariantOptions(canonicalJson, field, selectedIndex)) {
    const item = createNode('li');
    const button = createNode('button', {
      text: option.label,
      dataset: { action: 'select-variant', index: option.index === null ? 'base' : option.index }
    });
    button.className = option.active ? 'variant-button active' : 'variant-button';
    item.appendChild(button);
    list.appendChild(item);
  }
}

function renderVariants(canonicalJson, variantSelection) {
  renderVariantField('lighting', canonicalJson, variantSelection.lighting);
  renderVariantField('mood', canonicalJson, variantSelection.mood);
}

function appendPreformattedBlock(container, title, text) {
  const label = createNode('p', { text: title });
  const pre = createNode('pre', { text });
  container.append(label, pre);
}

function renderPromptCards(renderedPrompts) {
  const container = byId('prompt-results');
  container.innerHTML = '';

  for (const [model, payload] of Object.entries(renderedPrompts)) {
    const card = createNode('article', { className: 'prompt-card' });
    const heading = createNode('h3');
    heading.appendChild(createNode('span', { text: model.toUpperCase() }));
    card.appendChild(heading);
    appendPreformattedBlock(card, 'Positive Prompt', payload.positive);
    appendPreformattedBlock(card, 'Negative Prompt', payload.negative);
    container.appendChild(card);
  }
}

export function summarizeRecord(record) {
  return `${record.id} · v${record.version} · ${record.tags?.join(', ') || 'untagged'}`;
}

function renderLibraryList(records) {
  const container = byId('library-list');
  container.innerHTML = '';

  if (!records.length) {
    container.appendChild(createNode('p', { className: 'status-message', text: 'Prompt Library 为空，先生成并保存一条记录。' }));
    return;
  }

  for (const record of records) {
    const card = createNode('article', { className: 'library-card' });
    card.appendChild(createNode('h3', { text: record.source_text.slice(0, 48) }));

    const meta = createNode('div', { className: 'library-meta' });
    const models = Object.keys(record.rendered_prompts || {}).join(', ');
    meta.append(
      createNode('span', { text: summarizeRecord(record) }),
      createNode('span', { text: `Models: ${models}` }),
      createNode('span', { text: new Date(record.created_at).toLocaleString() })
    );
    card.appendChild(meta);
    card.appendChild(createNode('pre', { text: JSON.stringify(record.canonical_json, null, 2) }));

    const actions = createNode('div', { className: 'inline-actions' });
    actions.append(
      createNode('button', { text: '加载', dataset: { action: 'load', id: record.id } }),
      createNode('button', { text: '克隆', dataset: { action: 'clone', id: record.id } })
    );
    card.appendChild(actions);
    container.appendChild(card);
  }
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || '请求失败');
  }
  return payload;
}

function getCurrentGenerationPayload() {
  return {
    sourceText: byId('source-text').value.trim(),
    seed: Number(byId('seed-input').value || 0),
    selectedModels: getSelectedModels(),
    variantSelection: state.variantSelection
  };
}

function hydrateWorkbench(result, sourceText, generationParams = {}) {
  state.canonicalJson = result.canonicalJson;
  state.renderedPrompts = result.renderedPrompts;
  state.variantSelection = {
    ...getDefaultVariantSelection(),
    ...(generationParams.variantSelection ?? result.generationParams?.variantSelection ?? {})
  };

  byId('source-text').value = sourceText ?? result.canonicalJson.source_text;
  byId('seed-input').value = String(generationParams.seed ?? result.generationParams?.seed ?? result.canonicalJson.metadata.seed ?? 0);
  byId('json-output').value = JSON.stringify(result.canonicalJson, null, 2);
  setModelCheckboxes(generationParams.selectedModels ?? result.generationParams?.selectedModels ?? Object.keys(result.renderedPrompts));
  renderVariants(result.canonicalJson, state.variantSelection);
  renderPromptCards(result.renderedPrompts);
}

async function generatePackage() {
  setStatus('正在生成 Prompt Package...', 'working');
  state.variantSelection = getDefaultVariantSelection();
  const payload = getCurrentGenerationPayload();
  const result = await requestJson('/api/workflows/generate', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  hydrateWorkbench(result, payload.sourceText, payload);
  setStatus('已生成 Canonical JSON、Variants 与模型 Prompt。', 'success');
}

async function rerenderFromJson() {
  setStatus('正在根据当前 JSON 重新渲染...', 'working');
  const payload = {
    canonicalJson: parseJsonEditor(),
    ...getCurrentGenerationPayload()
  };
  const result = await requestJson('/api/prompts/render', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  hydrateWorkbench(result, payload.sourceText, payload);
  setStatus('已按当前 JSON 重新渲染。', 'success');
}

function getSavePayload() {
  return createSaveRequest({
    sourceText: byId('source-text').value.trim(),
    canonicalJson: parseJsonEditor(),
    seed: Number(byId('seed-input').value || 0),
    note: byId('parameter-note').value.trim(),
    selectedModels: getSelectedModels(),
    variantSelection: state.variantSelection,
    imageValue: byId('image-input').value,
    tagValue: byId('tag-input').value
  });
}

async function saveRecord() {
  setStatus('正在保存到 Prompt Library...', 'saving');
  const record = await requestJson('/api/library/save', {
    method: 'POST',
    body: JSON.stringify(getSavePayload())
  });
  const workbenchState = createWorkbenchStateFromRecord(record);
  hydrateWorkbench(
    { canonicalJson: workbenchState.canonicalJson, renderedPrompts: workbenchState.renderedPrompts, generationParams: record.generation_params },
    workbenchState.sourceText,
    record.generation_params
  );
  setStatus(`已保存记录 ${record.id}`, 'success');
  await refreshLibrary();
}

async function refreshLibrary() {
  const result = await requestJson('/api/library');
  renderLibraryList(result.records);
}

async function loadRecord(id) {
  const record = await requestJson(`/api/library/${id}`);
  const workbenchState = createWorkbenchStateFromRecord(record);
  hydrateWorkbench(
    { canonicalJson: workbenchState.canonicalJson, renderedPrompts: workbenchState.renderedPrompts, generationParams: record.generation_params },
    workbenchState.sourceText,
    record.generation_params
  );
  byId('tag-input').value = workbenchState.tags.join(', ');
  byId('image-input').value = workbenchState.images.map((image) => image.path).join(', ');
  byId('parameter-note').value = workbenchState.note;
  setStatus(`已加载记录 ${record.id}`, 'success');
}

async function cloneRecord(id) {
  await requestJson(`/api/library/${id}/clone`, {
    method: 'POST',
    body: JSON.stringify({})
  });
  setStatus('已克隆记录。', 'success');
  await refreshLibrary();
}

async function selectVariant(field, indexToken) {
  state.variantSelection = {
    ...state.variantSelection,
    [field]: indexToken === 'base' ? null : Number(indexToken)
  };
  await rerenderFromJson();
}

function bindVariantSelector(listId, field) {
  byId(listId).addEventListener('click', async (event) => {
    const target = event.target;
    if (target instanceof HTMLButtonElement && target.dataset.action === 'select-variant') {
      try {
        await selectVariant(field, target.dataset.index);
      } catch (error) {
        setStatus(formatRequestError(error), 'error');
      }
    }
  });
}

function bindEvents() {
  byId('generate-button').addEventListener('click', async () => {
    try {
      await generatePackage();
    } catch (error) {
      setStatus(formatRequestError(error), 'error');
    }
  });

  byId('rerender-button').addEventListener('click', async () => {
    try {
      await rerenderFromJson();
    } catch (error) {
      setStatus(formatRequestError(error), 'error');
    }
  });

  byId('save-button').addEventListener('click', async () => {
    try {
      await saveRecord();
    } catch (error) {
      setStatus(formatRequestError(error), 'error');
    }
  });

  byId('refresh-library-button').addEventListener('click', async () => {
    try {
      await refreshLibrary();
    } catch (error) {
      setStatus(formatRequestError(error), 'error');
    }
  });

  byId('library-list').addEventListener('click', async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
      return;
    }

    try {
      if (target.dataset.action === 'load') {
        await loadRecord(target.dataset.id);
      }

      if (target.dataset.action === 'clone') {
        await cloneRecord(target.dataset.id);
      }
    } catch (error) {
      setStatus(formatRequestError(error), 'error');
    }
  });

  bindVariantSelector('lighting-variants', 'lighting');
  bindVariantSelector('mood-variants', 'mood');
}

if (typeof document !== 'undefined') {
  bindEvents();
  refreshLibrary().catch(() => {
    setStatus('初始化 Prompt Library 失败。', 'error');
  });
}
