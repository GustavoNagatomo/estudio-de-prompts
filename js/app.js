/* Estúdio de Prompts — interface, estado, biblioteca e backup (JavaScript puro, offline). */
(function () {
  'use strict';
  const D = window.StudioData, E = window.StudioEngine, DB = window.StudioDB, B = window.StudioBackup;

  /* ---------- utilitários de DOM ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  function el(tag, attrs) {
    const n = document.createElement(tag);
    const a = attrs || {};
    Object.keys(a).forEach((k) => {
      const v = a[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    });
    for (let i = 2; i < arguments.length; i++) {
      const c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      n.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return n;
  }
  const svgEl = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

  /* ---------- estado ---------- */
  const VIDEO_CHIP_IDS = D.avoidChips.video.map((c) => c.id);
  function freshState(media) {
    return {
      media, targetAI: 'universal', promptLength: 'full', promptLang: 'pt', mj: { raw: false, stylize: 'default', chaos: '0' }, tags: [], preset: null, aspect: media === 'video' ? '9:16' : '1:1', variations: 1,
      style: 'livre', framing: 'auto', lighting: 'auto', mood: 'auto', palette: 'livre',
      customColors: '', overlayText: '', avoidText: '', avoidChips: [],
      reference: { fileName: '', checks: [], note: '' },
      video: { duration: '6s', camera: 'tracking', pace: 'natural', audio: 'none' }
    };
  }
  let S = freshState('image');
  let briefingOriginal = '';
  let improvedText = null;
  let textState = null;     // cópia da ficha no momento em que o texto foi composto
  let currentNotices = [];  // avisos só da tela (não vão para o banco nem para o backup)
  const copyState = () => JSON.parse(JSON.stringify(S));
  let current = null;       // registro do resultado atual
  let library = [];
  const libFilter = { q: '', media: 'all', ai: 'all', tag: null, fav: false };
  let refUrl = null;
  let installEvent = null;
  let recipes = [];
  let viewAI = null;        // IA em que o resultado atual está sendo visualizado (null = a salva)
  let viewFor = null;

  const ALL_STYLES = [D.livreStyle].concat(...D.styleGroups.map((g) => g.items));
  const styleLabel = (id) => (ALL_STYLES.find((s) => s.id === id) || D.livreStyle).label;
  const AI_LIST = D.targetAIs;
  const aiList = (media) => D.targetAIsByMedia[media === 'video' ? 'video' : 'image'];
  const aiOf = (id, media) => (media ? aiList(media).find((a) => a.id === id) : null) || AI_LIST.find((a) => a.id === id) || AI_LIST[0];
  const lengthLabel = (id) => (D.promptLengths.find((l) => l.id === id) || D.promptLengths[2]).label;
  const THEME_KEY = 'estudio-prompts-theme';
  const THEME_COLORS = { dark: '#1C1815', light: '#F4EDE0' };
  const aspectOf = (id) => D.aspects.find((a) => a.id === id) || D.aspects[0];
  const presetOf = (media, id) => (D.presets[media === 'video' ? 'video' : 'image'].find((p) => p.id === id) || null);
  const mediaLabel = (m) => (m === 'video' ? 'Vídeo' : 'Imagem');
  const fold = E.fold;

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  /* ---------- toast / mensagens ---------- */
  let toastTimer = null;
  function toast(msg, isErr) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.toggle('err', !!isErr);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  function briefingError(msg) {
    const p = $('#briefingError');
    if (msg) { p.textContent = msg; p.hidden = false; } else { p.hidden = true; p.textContent = ''; }
  }
  const setStatus = (msg) => { $('#improveStatus').textContent = msg || ''; };

  /* ---------- diálogos próprios ---------- */
  function modal(opts) {
    return new Promise((resolve) => {
      const dlg = $('#dlgConfirm');
      $('#dlgConfirmTitle').textContent = opts.title;
      $('#dlgConfirmText').textContent = opts.text;
      const box = $('#dlgConfirmActions');
      box.textContent = '';
      let done = false;
      const finish = (v) => { if (done) return; done = true; if (dlg.open) dlg.close(); resolve(v); };
      opts.actions.forEach((a) => {
        box.append(el('button', { type: 'button', class: a.cls, text: a.label, onclick: () => finish(a.value) }));
      });
      dlg.onclose = () => finish(null);
      dlg.onclick = (e) => { if (e.target === dlg) finish(null); };
      dlg.showModal();
      const first = box.querySelector('button');
      if (first) first.focus();
    });
  }

  /* ---------- cópia ---------- */
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) { /* cai no fallback */ }
    try {
      const ta = el('textarea', { 'aria-hidden': 'true', readonly: true, style: 'position:fixed;left:-9999px;top:0;opacity:0' });
      ta.value = text;
      document.body.append(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  async function copyWithFeedback(btn, text, okLabel) {
    const orig = btn.dataset.label || btn.textContent;
    btn.dataset.label = orig;
    const ok = await copyText(text);
    btn.textContent = ok ? (okLabel || 'Copiado!') : 'Não foi possível copiar';
    toast(ok ? 'Copiado para a área de transferência.' : 'Não foi possível copiar. Selecione o texto e copie manualmente.', !ok);
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.textContent = orig; }, 2000);
  }

  /* ---------- construção dos controles ---------- */
  function radioPill(name, id, content, extraClass, onChange) {
    const input = el('input', { type: 'radio', name, value: id });
    input.addEventListener('change', () => { if (input.checked) onChange(id); });
    return el('label', { class: 'pill' + (extraClass ? ' ' + extraClass : '') }, input, el('span', {}, ...[].concat(content)));
  }
  const setRadio = (name, val) => $$('input[name="' + name + '"]').forEach((i) => { i.checked = i.value === val; });

  function fillSelect(sel, opts, getLabel, onChange) {
    sel.textContent = '';
    opts.forEach((o) => sel.append(el('option', { value: o.id, text: getLabel(o) })));
    sel.addEventListener('change', () => onChange(sel.value));
  }

  function swatches(colors) {
    return el('span', { class: 'swatches', 'aria-hidden': 'true' }, ...colors.map((c) => el('i', { class: 'sw', style: 'background:' + c })));
  }

  function buildStatic() {
    // formato
    const aspects = $('#aspects');
    D.aspects.forEach((a) => {
      const dims = { '1:1': 'width:22px;height:22px', '9:16': 'width:16px;height:28px', '16:9': 'width:30px;height:17px' }[a.id];
      const input = el('input', { type: 'radio', name: 'aspect', value: a.id });
      input.addEventListener('change', () => { if (input.checked) setAspect(a.id); });
      aspects.append(el('label', { class: 'aspect' }, input,
        el('span', {}, el('b', { class: 'ico-box', 'aria-hidden': 'true' }, el('i', { class: 'ico', style: dims })), a.label, el('small', { text: a.short }))));
    });
    // variações
    const vars = $('#variations');
    [1, 2, 4].forEach((n) => vars.append(radioPill('variations', String(n), String(n), 'num-pill', (v) => { S.variations = Number(v); onFormChange(); })));
    // direção de cena
    fillSelect($('#selFraming'), D.framing, (o) => o.label, (v) => { S.framing = v; onFormChange(); });
    fillSelect($('#selLighting'), D.lighting, (o) => o.label, (v) => { S.lighting = v; onFormChange(); });
    fillSelect($('#selMood'), D.mood, (o) => o.label, (v) => { S.mood = v; onFormChange(); });
    // vídeo
    const dur = $('#vidDuration');
    D.video.durations.forEach((o) => dur.append(radioPill('vidDuration', o.id, o.label, 'num-pill', (v) => { S.video.duration = v; onFormChange(); })));
    const pace = $('#vidPace');
    D.video.paces.forEach((o) => pace.append(radioPill('vidPace', o.id, o.label, '', (v) => { S.video.pace = v; onFormChange(); })));
    fillSelect($('#vidCamera'), D.video.cameras, (o) => o.label, (v) => { S.video.camera = v; onFormChange(); });
    fillSelect($('#vidAudio'), D.video.audios, (o) => o.label, (v) => { S.video.audio = v; onFormChange(); });
    // estilos
    const styles = $('#styles');
    styles.append(el('div', { class: 'style-group', 'data-group': 'livre', role: 'group', 'aria-label': 'Estilo livre' },
      el('div', { class: 'chips' }, radioPill('style', 'livre', 'Livre — o estúdio escolhe', '', (v) => { S.style = v; onFormChange(); }))));
    D.styleGroups.forEach((g) => {
      const wrap = el('div', { class: 'chips' });
      g.items.forEach((s) => wrap.append(radioPill('style', s.id, s.label, '', (v) => { S.style = v; openStyleTab(groupOfStyle(v)); onFormChange(); })));
      styles.append(el('div', { class: 'style-group', 'data-group': g.id, role: 'group', 'aria-label': g.label },
        el('div', { class: 'group-label', text: g.label }), wrap));
    });
    // abas de família de estilo
    $$('#styleTabs .tab').forEach((t) => t.addEventListener('click', () => openStyleTab(t.dataset.group)));
    // IA de destino: montada em buildMediaDependent (depende da mídia)
    // tamanho e idioma
    $$('input[name="promptLength"]').forEach((i) => i.addEventListener('change', () => { if (i.checked) { S.promptLength = i.value; onFormChange(); } }));
    $$('input[name="promptLang"]').forEach((i) => i.addEventListener('change', () => { if (i.checked) { S.promptLang = i.value; onFormChange(); } }));
    // filtro de IA da biblioteca
    const libAI = $('#libAI');
    D.targetAIs.forEach((a) => libAI.append(el('option', { value: a.id, text: a.label })));
    // paletas
    const pals = $('#palettes');
    D.palettes.forEach((p) => pals.append(radioPill('palette', p.id, [swatches(p.sw), p.label], '', (v) => { S.palette = v; onFormChange(); })));
    // referência
    const checks = $('#refChecks');
    [['personagem', 'Manter personagem'], ['pose', 'Manter pose'], ['paleta', 'Manter paleta'], ['cenario', 'Trocar cenário']].forEach(([id, label]) => {
      checks.append(el('button', {
        type: 'button', class: 'chip', 'aria-pressed': 'false', 'data-id': id, text: label,
        onclick: (e) => {
          const i = S.reference.checks.indexOf(id);
          if (i >= 0) S.reference.checks.splice(i, 1); else S.reference.checks.push(id);
          e.currentTarget.setAttribute('aria-pressed', String(S.reference.checks.includes(id)));
          onFormChange();
        }
      }));
    });
  }

  /* ---------- abas de estilo ---------- */
  function groupOfStyle(id) {
    const g = D.styleGroups.find((x) => x.items.some((s) => s.id === id));
    return g ? g.id : null;
  }
  function openStyleTab(gid) {
    if (!gid) return;
    $$('#styleTabs .tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.group === gid)));
    $('#styles').dataset.tab = gid;
  }
  function updateTabMarks() {
    const g = groupOfStyle(S.style);
    $$('#styleTabs .tab').forEach((t) => t.classList.toggle('has-selected', t.dataset.group === g));
    $('#styleCurrent').textContent = S.style === 'livre' ? '' : styleLabel(S.style);
  }

  function buildMediaDependent() {
    const m = S.media;
    const list = aiList(m);
    if (!list.some((a) => a.id === S.targetAI)) S.targetAI = 'universal';
    const box = $('#aiTargets');
    box.textContent = '';
    list.forEach((a) => {
      const input = el('input', { type: 'radio', name: 'targetAI', value: a.id });
      input.addEventListener('change', () => { if (input.checked) setTargetAI(a.id); });
      box.append(el('label', { class: 'ai-opt' }, input, el('span', {}, el('b', { text: a.label }))));
    });
    setRadio('targetAI', S.targetAI);
    $('#aiHint').textContent = aiOf(S.targetAI, m).hint;
    $('#heroTitle').textContent = m === 'video' ? 'Que vídeo você quer criar?' : 'Que imagem você quer criar?';
    $('#briefing').placeholder = m === 'video'
      ? 'Ex.: câmera acompanhando uma pessoa caminhando sob chuva leve à noite em rua iluminada...'
      : 'Ex.: uma criança brincando com um cachorro em um parque no verão...';
    $('#overlayMedia').textContent = m === 'video' ? 'do vídeo' : 'da imagem';
    $('#videoControls').hidden = m !== 'video';
    // ideias
    const ideas = $('#ideas');
    ideas.textContent = '';
    D.ideas[m].forEach((i) => ideas.append(el('button', { type: 'button', class: 'chip', text: i.label, onclick: () => applyIdea(i) })));
    // presets
    const presets = $('#presets');
    presets.textContent = '';
    D.presets[m].forEach((p) => presets.append(el('button', {
      type: 'button', class: 'card-btn', 'aria-pressed': 'false', 'data-id': p.id, onclick: () => togglePreset(p.id)
    }, p.label, el('small', { text: p.dim }))));
    // evitar
    const avoid = $('#avoidChips');
    avoid.textContent = '';
    D.avoidChips.common.concat(m === 'video' ? D.avoidChips.video : []).forEach((c) => {
      avoid.append(el('button', {
        type: 'button', class: 'chip', 'aria-pressed': 'false', 'data-id': c.id, text: c.label,
        onclick: () => {
          const i = S.avoidChips.indexOf(c.id);
          if (i >= 0) S.avoidChips.splice(i, 1); else S.avoidChips.push(c.id);
          onFormChange();
        }
      }));
    });
  }

  /* ---------- sincronização estado -> controles ---------- */
  function syncControls() {
    setRadio('media', S.media);
    setRadio('targetAI', S.targetAI);
    setRadio('promptLength', S.promptLength);
    setRadio('promptLang', S.promptLang);
    $('#mjRaw').checked = !!S.mj.raw;
    $('#mjStylize').value = S.mj.stylize;
    $('#mjChaos').value = S.mj.chaos;
    $('#tagsInput').value = S.tags.join(', ');
    openStyleTab(groupOfStyle(S.style));
    setRadio('aspect', S.aspect);
    setRadio('variations', String(S.variations));
    setRadio('style', S.style);
    setRadio('palette', S.palette);
    setRadio('vidDuration', S.video.duration);
    setRadio('vidPace', S.video.pace);
    $('#selFraming').value = S.framing;
    $('#selLighting').value = S.lighting;
    $('#selMood').value = S.mood;
    $('#vidCamera').value = S.video.camera;
    $('#vidAudio').value = S.video.audio;
    $('#customColors').value = S.customColors;
    $('#overlayText').value = S.overlayText;
    $('#avoidText').value = S.avoidText;
    $('#refNote').value = S.reference.note;
    $$('#refChecks .chip').forEach((b) => b.setAttribute('aria-pressed', String(S.reference.checks.includes(b.dataset.id))));
    renderRef();
    derived();
    updateUndo();
  }

  function derived() {
    // presets
    $$('#presets .card-btn').forEach((b) => b.setAttribute('aria-pressed', String(S.preset === b.dataset.id)));
    // texto na mídia x «sem texto»
    const hasOverlay = S.overlayText.trim() !== '';
    if (hasOverlay) S.avoidChips = S.avoidChips.filter((id) => id !== 'sem-texto');
    $$('#avoidChips .chip').forEach((b) => {
      const on = S.avoidChips.includes(b.dataset.id);
      b.setAttribute('aria-pressed', String(on));
      const lock = b.dataset.id === 'sem-texto' && hasOverlay;
      b.disabled = lock;
    });
    const note = $('#avoidNote');
    note.hidden = !hasOverlay;
    note.textContent = hasOverlay ? '«sem texto» foi desativado porque você pediu um texto dentro da mídia.' : '';
    // cores específicas x paleta
    const custom = S.customColors.trim() !== '';
    $('#palettes').style.opacity = custom ? '0.55' : '';
    const pal = D.palettes.find((p) => p.id === S.palette);
    $('#paletteNote').textContent = custom
      ? 'Cores específicas ativas: a paleta «' + (pal ? pal.label : 'Livre') + '» fica em segundo plano.'
      : 'Quando preenchido, prevalece sobre a paleta escolhida.';
    // IA de destino, abas e contador dos ajustes avançados
    $('#aiHint').textContent = aiOf(S.targetAI, S.media).hint;
    $('#mjOptions').hidden = !(S.media === 'image' && S.targetAI === 'midjourney');
    $('#langNote').hidden = S.promptLang !== 'en';
    updateTabMarks();
    const r = S.reference;
    const advN = [
      S.framing !== 'auto', S.lighting !== 'auto', S.mood !== 'auto',
      S.customColors.trim() !== '', S.overlayText.trim() !== '',
      S.avoidText.trim() !== '' || S.avoidChips.length > 0,
      S.tags.length > 0,
      !!(r.fileName || refUrl || r.checks.length > 0 || r.note.trim())
    ].filter(Boolean).length;
    const adv = $('#advCount');
    adv.dataset.count = String(advN);
    adv.textContent = advN === 0 ? 'nenhum ativo' : advN === 1 ? '1 ativo' : advN + ' ativos';
    // resumo
    const a = aspectOf(S.aspect);
    const parts = [mediaLabel(S.media), aiOf(S.targetAI, S.media).label, a.label + ' ' + a.short];
    const pr = presetOf(S.media, S.preset);
    if (pr) parts.push(pr.label);
    parts.push(S.style === 'livre' ? 'Livre' : styleLabel(S.style));
    parts.push(S.variations + (S.variations === 1 ? ' variação' : ' variações'));
    if (S.promptLength !== 'full') parts.push(lengthLabel(S.promptLength));
    if (S.promptLang === 'en') parts.push('Inglês');
    $('#summary').textContent = parts.join(' · ');
    // estado vazio do resultado acompanha o resumo
    const es = $('#emptySummary');
    if (es) es.textContent = parts.join(' · ');
  }

  /* ---------- handlers de ficha ---------- */
  let draftTimer = null;
  function persist() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(saveDraft, 400);
  }
  async function saveDraft() {
    try {
      await DB.putDraft({
        state: JSON.parse(JSON.stringify(S)),
        briefing: $('#briefing').value,
        briefingOriginal,
        improvedText,
        textState,
        currentId: current ? current.id : null
      });
    } catch (e) { /* rascunho é opcional */ }
  }
  function onFormChange() { derived(); persist(); }

  function setAspect(id) {
    S.aspect = id;
    const pr = presetOf(S.media, S.preset);
    if (pr && pr.aspect !== id) S.preset = null;
    onFormChange();
  }
  function togglePreset(id) {
    if (S.preset === id) { S.preset = null; } else {
      S.preset = id;
      S.aspect = presetOf(S.media, id).aspect;
      setRadio('aspect', S.aspect);
    }
    onFormChange();
  }

  function setMedia(m) {
    if (S.media === m) return;
    const ta = $('#briefing');
    if (improvedText !== null && ta.value === improvedText) {
      ta.value = briefingOriginal;
      improvedText = null;
      textState = null;
      updateUndo();
      setStatus('Melhoria desfeita ao trocar de mídia. Melhore de novo para adaptar.');
    }
    S.media = m;
    S.preset = null;
    S.aspect = m === 'video' ? '9:16' : '1:1';
    S.avoidChips = S.avoidChips.filter((id) => m === 'video' || !VIDEO_CHIP_IDS.includes(id));
    buildMediaDependent();
    syncControls();
    renderResult();
    persist();
  }

  async function setTargetAI(id) {
    const prevAI = S.targetAI;
    S.targetAI = id;
    setRadio('targetAI', id);
    const ta = $('#briefing');
    if (improvedText !== null && briefingOriginal) {
      if (ta.value === improvedText) {
        // texto melhorado sem edição: recompõe no formato da nova IA
        const out = E.compose(S, briefingOriginal, { count: 1 });
        improvedText = out.variations[0].text;
        textState = copyState();
        ta.value = improvedText;
        setStatus('Prompt recomposto no formato ' + aiOf(id, S.media).label + '.');
      } else {
        const ch = await modal({
          title: 'Trocar a IA de destino?',
          text: 'Você editou o texto melhorado. «Recompor» refaz o prompt no formato ' + aiOf(id, S.media).label + ' a partir da sua ideia original (as edições se perdem). «Manter meu texto» não muda o texto.',
          actions: [
            { label: 'Manter meu texto', value: 'keep', cls: 'btn-outline' },
            { label: 'Recompor', value: 'recompose', cls: 'btn-primary' }
          ]
        });
        if (ch === 'recompose') {
          const out = E.compose(S, briefingOriginal, { count: 1 });
          improvedText = out.variations[0].text;
          textState = copyState();
          ta.value = improvedText;
          setStatus('Prompt recomposto no formato ' + aiOf(id, S.media).label + '.');
        } else {
          // «Manter meu texto»: a IA volta para a do texto, sem selo incoerente e sem novo aviso ao gerar
          let keepAI = textState && textState.targetAI ? textState.targetAI : prevAI;
          if (!aiList(S.media).some((a) => a.id === keepAI)) keepAI = prevAI;
          S.targetAI = keepAI;
          setRadio('targetAI', keepAI);
          setStatus('Texto mantido no formato ' + aiOf(keepAI, S.media).label + '. Para converter, troque de IA de novo e escolha «Recompor». A comparação do Passo 3 só existe para ideias originais.');
        }
      }
    }
    onFormChange();
  }

  /* ---------- tema noturno ---------- */
  function applyTheme(dark, save) {
    const root = document.documentElement;
    if (dark) root.dataset.theme = 'dark'; else root.removeAttribute('data-theme');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? THEME_COLORS.dark : THEME_COLORS.light);
    const b = $('#btnTheme');
    if (b) b.setAttribute('aria-pressed', String(!!dark));
    if (save) { try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (e) { /* sem armazenamento */ } }
  }

  /* ---------- limpar tudo ---------- */
  async function clearAll() {
    const ta = $('#briefing');
    const dirty = ta.value.trim() !== '' || JSON.stringify(S) !== JSON.stringify(freshState(S.media)) || !!refUrl;
    if (dirty) {
      const ch = await modal({
        title: 'Começar do zero?',
        text: 'Isso limpa a ideia, as etiquetas, a referência e volta os ajustes ao padrão. O que já foi salvo na biblioteca e as receitas não mudam.',
        actions: [
          { label: 'Cancelar', value: 'no', cls: 'btn-ghost' },
          { label: 'Limpar tudo', value: 'yes', cls: 'btn-danger' }
        ]
      });
      if (ch !== 'yes') return;
    }
    ta.value = '';
    briefingOriginal = '';
    improvedText = null;
    textState = null;
    if (refUrl) { URL.revokeObjectURL(refUrl); refUrl = null; }
    S = freshState(S.media);
    $('#tagsInput').value = '';
    setStatus('');
    briefingError('');
    buildMediaDependent();
    syncControls();
    persist();
    ta.focus();
    toast('Tudo limpo. Pode começar uma nova ideia.');
  }

  /* ---------- receitas ---------- */
  async function loadRecipes() {
    try { recipes = (await DB.getAllRecipes()).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)); } catch (e) { recipes = []; }
  }
  function renderRecipes() {
    const list = $('#recipeList');
    list.textContent = '';
    recipes.forEach((rc) => {
      list.append(el('div', { class: 'recipe', role: 'listitem' },
        el('button', { type: 'button', class: 'recipe-apply', text: rc.name, title: 'Aplicar esta receita', onclick: () => applyRecipe(rc) }),
        el('button', { type: 'button', class: 'recipe-del', 'aria-label': 'Excluir receita ' + rc.name, text: '×', onclick: () => deleteRecipe(rc) })));
    });
    $('#recipeEmpty').hidden = recipes.length > 0;
  }
  function recipeState() {
    const p = paramsFromState(S);
    p.reference = { hasImage: false, fileName: '', checks: S.reference.checks.slice(), note: S.reference.note };
    p.media = S.media;
    p.tab = $('#styles').dataset.tab || 'foto';
    return p;
  }
  function openRecipeDialog() {
    const dlg = $('#dlgRecipe');
    $('#recipeName').value = '';
    dlg.showModal();
    $('#recipeName').focus();
  }
  async function submitRecipe(e) {
    e.preventDefault();
    const name = $('#recipeName').value.trim().slice(0, B.RECIPE_NAME_MAX);
    if (!name) { $('#recipeName').focus(); return; }
    const rec = { id: uid(), name, createdAt: new Date().toISOString(), state: recipeState() };
    try { await DB.putRecipe(rec); } catch (err) { toast('Não foi possível salvar a receita.', true); return; }
    $('#dlgRecipe').close();
    await loadRecipes();
    renderRecipes();
    toast('Receita «' + name + '» salva.');
  }
  function applyRecipe(rc) {
    const st = rc.state || {};
    const media = st.media === 'video' ? 'video' : 'image';
    const ta = $('#briefing');
    let msg = 'Receita «' + rc.name + '» aplicada. Sua ideia continua igual.';
    if (improvedText !== null) {
      if (ta.value === improvedText && S.media !== media) {
        // a melhoria só vale para a mídia em que foi composta
        ta.value = briefingOriginal;
        improvedText = null;
        textState = null;
        updateUndo();
        msg = 'Receita «' + rc.name + '» aplicada. A mídia mudou, então a melhoria voltou para a ideia original; melhore de novo para adaptar.';
      } else if (ta.value === improvedText) {
        msg = 'Receita «' + rc.name + '» aplicada. O texto melhorado foi mantido; ao gerar, o estúdio o recompõe com os novos ajustes.';
      } else {
        msg = 'Receita «' + rc.name + '» aplicada. Seu texto editado foi mantido; ao gerar, o estúdio pergunta como tratá-lo.';
      }
    }
    const oldRef = S.reference.fileName;
    S = stateFromRecord({ mediaType: media, params: st });
    if (refUrl && oldRef) S.reference.fileName = oldRef;
    buildMediaDependent();
    syncControls();
    if (S.style === 'livre' && st.tab) openStyleTab(st.tab);
    renderResult();
    persist();
    setStatus(msg);
    toast('Receita aplicada.');
  }
  async function deleteRecipe(rc) {
    const ch = await modal({
      title: 'Excluir esta receita?',
      text: 'A receita «' + rc.name + '» será removida. Os prompts já salvos não mudam.',
      actions: [
        { label: 'Cancelar', value: 'no', cls: 'btn-ghost' },
        { label: 'Excluir', value: 'yes', cls: 'btn-danger' }
      ]
    });
    if (ch !== 'yes') return;
    try { await DB.delRecipe(rc.id); } catch (e) { toast('Não foi possível excluir a receita.', true); return; }
    await loadRecipes();
    renderRecipes();
    toast('Receita excluída.');
  }

  /* ---------- briefing: ideias, melhoria e desfazer ---------- */
  function applyIdea(idea) {
    const ta = $('#briefing');
    ta.value = idea.text;
    briefingOriginal = '';
    improvedText = null;
    textState = null;
    setStatus('');
    briefingError('');
    updateUndo();
    ta.focus();
    toast('Ideia carregada. Edite à vontade.');
    persist();
  }
  function updateUndo() { $('#btnUndo').hidden = improvedText === null; }

  async function resolveSource() {
    const val = $('#briefing').value;
    if (improvedText !== null && val === improvedText) return { src: briefingOriginal, pre: false, used: val };
    if (!E.isComposed(val)) return { src: val.trim(), pre: false, used: val };
    const changed = textState && JSON.stringify(textState) !== JSON.stringify(S);
    if (!changed) return { src: val.trim(), pre: true, used: val };
    const canRe = improvedText !== null && !!briefingOriginal;
    if (canRe) {
      // edição só no começo ou no fim: recompõe com a ficha atual e preserva o acréscimo
      if (val.startsWith(improvedText)) return { src: briefingOriginal, pre: false, used: val, extraPost: val.slice(improvedText.length).trim() };
      if (val.endsWith(improvedText)) return { src: briefingOriginal, pre: false, used: val, extraPre: val.slice(0, val.length - improvedText.length).trim() };
    }
    const actions = [{ label: 'Cancelar', value: 'no', cls: 'btn-ghost' }, { label: 'Manter meu texto', value: 'keep', cls: 'btn-outline' }];
    if (canRe) actions.push({ label: 'Recompor com a ficha atual', value: 'recompose', cls: 'btn-primary' });
    const ch = await modal({
      title: 'A ficha mudou depois do texto',
      text: 'Você alterou a ficha depois de melhorar ou editar este texto. ' + (canRe
        ? '«Recompor» refaz o prompt a partir da sua ideia original com a ficha atual (edições feitas no meio do texto se perdem). «Manter meu texto» usa o texto como está.'
        : '«Manter meu texto» usa o texto como está, com a ficha de quando ele foi composto.'),
      actions
    });
    if (ch === 'recompose') return { src: briefingOriginal, pre: false, used: val };
    if (ch === 'keep') return { src: val.trim(), pre: true, used: val, keep: true };
    return null;
  }
  function composeFor(r) {
    // ao manter o texto, só o número de variações segue a ficha atual
    const P = r.keep && textState ? Object.assign({}, textState, { variations: S.variations }) : S;
    const out = E.compose(P, r.src, { pre: r.pre });
    if (r.extraPre || r.extraPost) {
      out.variations = out.variations.map((v) => {
        const t = [r.extraPre, v.text, r.extraPost].filter(Boolean).join(' ');
        return Object.assign({}, v, { text: t }, E.recount(t));
      });
    }
    if (r.keep) out.notices = out.notices.concat('A ficha foi alterada depois que o texto foi composto. O texto foi mantido como está, com a ficha usada na composição.');
    out.P = P;
    return out;
  }

  function improve() {
    const ta = $('#briefing');
    if (!ta.value.trim()) {
      briefingError('Escreva ou escolha uma ideia antes de melhorar o prompt.');
      ta.focus();
      return;
    }
    briefingError('');
    const unedited = improvedText !== null && ta.value === improvedText;
    let src;
    if (unedited) src = briefingOriginal;
    else if (E.isComposed(ta.value)) {
      setStatus('Este texto já está melhorado. Use «Desfazer melhoria» para recomeçar do original.');
      return;
    } else { briefingOriginal = ta.value; src = ta.value; }
    const out = E.compose(S, src, { count: 1 });
    improvedText = out.variations[0].text;
    textState = copyState();
    ta.value = improvedText;
    setStatus('Prompt melhorado localmente. Novos cliques recompõem a partir do original.');
    updateUndo();
    persist();
  }

  function undoImprove() {
    if (improvedText === null) return;
    $('#briefing').value = briefingOriginal;
    improvedText = null;
    textState = null;
    setStatus('Texto original restaurado.');
    updateUndo();
    $('#briefing').focus();
    persist();
  }

  /* ---------- referência visual (somente na tela) ---------- */
  function renderRef() {
    const has = !!(S.reference.fileName || refUrl);
    $('#refPanel').hidden = !has;
    $('#btnRef').textContent = has ? 'Trocar referência' : 'Anexar referência';
    if (!has) return;
    $('#refName').textContent = S.reference.fileName || 'Referência';
    const th = $('#refThumb');
    th.textContent = '';
    if (refUrl) th.append(el('img', { src: refUrl, alt: 'Prévia local da imagem de referência' }));
    else th.append(el('span', { text: 'A imagem de apoio não está mais na tela. Reanexe se quiser vê-la.' }));
  }
  function setRefFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast('Escolha um arquivo de imagem.', true); return; }
    if (refUrl) URL.revokeObjectURL(refUrl);
    refUrl = URL.createObjectURL(file);
    S.reference.fileName = file.name;
    renderRef();
    onFormChange();
  }
  function removeRef() {
    if (refUrl) URL.revokeObjectURL(refUrl);
    refUrl = null;
    S.reference = { fileName: '', checks: [], note: '' };
    $('#refNote').value = '';
    $$('#refChecks .chip').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    renderRef();
    onFormChange();
    $('#btnRef').focus();
  }

  /* ---------- geração ---------- */
  function paramsFromState(P) {
    P = P || S;
    return {
      targetAI: P.targetAI || 'universal', preset: P.preset, aspectRatio: P.aspect, variationsCount: P.variations, style: P.style,
      framing: P.framing, lighting: P.lighting, mood: P.mood, palette: P.palette,
      customColors: P.customColors, overlayText: P.overlayText, avoidText: P.avoidText, avoidChips: P.avoidChips.slice(),
      reference: { hasImage: !!refUrl, fileName: P.reference.fileName, checks: P.reference.checks.slice(), note: P.reference.note },
      video: Object.assign({}, P.video),
      promptLength: P.promptLength || 'full', promptLang: P.promptLang || 'pt',
      mj: Object.assign({ raw: false, stylize: 'default', chaos: '0' }, P.mj), tags: (P.tags || []).slice()
    };
  }
  function stateFromRecord(rec) {
    const p = B.normalizeParams(rec.params || {});
    const st = freshState(rec.mediaType);
    st.targetAI = aiList(rec.mediaType).some((a) => a.id === p.targetAI) ? p.targetAI : 'universal';
    st.promptLength = p.promptLength;
    st.promptLang = p.promptLang;
    st.mj = Object.assign({}, p.mj);
    st.tags = p.tags.slice();
    st.preset = presetOf(rec.mediaType, p.preset) ? p.preset : null;
    st.aspect = aspectOf(p.aspectRatio).id;
    st.variations = p.variationsCount;
    st.style = ALL_STYLES.some((s) => s.id === p.style) ? p.style : 'livre';
    st.framing = D.framing.some((o) => o.id === p.framing) ? p.framing : 'auto';
    st.lighting = D.lighting.some((o) => o.id === p.lighting) ? p.lighting : 'auto';
    st.mood = D.mood.some((o) => o.id === p.mood) ? p.mood : 'auto';
    st.palette = D.palettes.some((o) => o.id === p.palette) ? p.palette : 'livre';
    st.customColors = p.customColors;
    st.overlayText = p.overlayText;
    st.avoidText = p.avoidText;
    const validChips = D.avoidChips.common.concat(rec.mediaType === 'video' ? D.avoidChips.video : []).map((c) => c.id);
    st.avoidChips = p.avoidChips.filter((id) => validChips.includes(id));
    st.reference = { fileName: p.reference.fileName, checks: p.reference.checks.slice(), note: p.reference.note };
    st.video = {
      duration: D.video.durations.some((o) => o.id === p.video.duration) ? p.video.duration : '6s',
      camera: D.video.cameras.some((o) => o.id === p.video.camera) ? p.video.camera : 'tracking',
      pace: D.video.paces.some((o) => o.id === p.video.pace) ? p.video.pace : 'natural',
      audio: D.video.audios.some((o) => o.id === p.video.audio) ? p.video.audio : 'none'
    };
    return st;
  }

  function needBriefing() {
    if ($('#briefing').value.trim()) { briefingError(''); return true; }
    briefingError('Escreva ou escolha uma ideia no briefing antes de gerar o prompt.');
    $('#briefing').scrollIntoView({ block: 'center' });
    $('#briefing').focus();
    return false;
  }

  async function generate(overrideTexts) {
    if (!needBriefing()) return;
    flushPending();
    const r = await resolveSource();
    if (!r) return;
    const out = composeFor(r);
    const variations = out.variations.map((v, i) => {
      const t = overrideTexts && typeof overrideTexts[i] === 'string' && overrideTexts[i].trim() ? overrideTexts[i].trim() : v.text;
      return Object.assign({}, v, { text: t }, E.recount(t));
    });
    const rec = {
      id: uid(), createdAt: new Date().toISOString(), mediaType: out.P.media, favorite: false, fav: 0,
      briefingOriginal: r.src, briefingUsado: r.used, params: paramsFromState(out.params || out.P),
      negativePrompt: out.negative, variations
    };
    current = rec;
    viewAI = null;
    currentNotices = out.notices || [];
    try { await DB.put(rec); } catch (e) { toast('Não foi possível salvar na biblioteca deste navegador.', true); }
    await loadLibrary();
    renderResult();
    renderLibrary();
    persist();
    const h = $('#h-result');
    h.scrollIntoView({ block: 'start' });
    h.focus({ preventScroll: true });
    toast(variations.length === 1 ? 'Prompt gerado e salvo na biblioteca.' : variations.length + ' variações geradas e salvas.');
  }

  /* ---------- Ver prompt final ---------- */
  async function openFinal() {
    if (!needBriefing()) return;
    const r = await resolveSource();
    if (!r) return;
    const out = composeFor(r);
    const body = $('#dlgFinalBody');
    body.textContent = '';
    const tas = [];
    out.variations.forEach((v) => {
      const ta = el('textarea', { 'aria-label': 'Prompt da variação ' + v.index });
      ta.value = v.text;
      tas.push(ta);
      const counter = el('span', { class: 'counter', text: v.words + ' palavras · ' + v.chars + ' caracteres' });
      ta.addEventListener('input', () => { const c = E.recount(ta.value); counter.textContent = c.words + ' palavras · ' + c.chars + ' caracteres'; });
      const copyBtn = el('button', { type: 'button', class: 'btn-outline', text: 'Copiar prompt', onclick: () => copyWithFeedback(copyBtn, ta.value) });
      body.append(el('div', { class: 'dlg-variant' },
        el('h3', { text: 'Variação ' + v.index + ' · ' + v.label }), ta,
        el('div', { class: 'vfoot' }, counter, copyBtn)));
    });
    if (out.negative) {
      body.append(el('div', { class: 'neg' + (out.P.targetAI === 'flux' ? ' neg-flux' : '') }, el('h4', { text: 'Prompt negativo (Evitar)' }), el('p', { text: out.negative })));
    }
    if (out.notices.length) body.append(el('div', { class: 'notices' }, ...out.notices.map((n) => el('p', { class: 'notice', text: n }))));
    const dlg = $('#dlgFinal');
    $('#dlgFinalApply').onclick = () => { const texts = tas.map((t) => t.value); dlg.close(); generate(texts); };
    $('#dlgFinalClose').onclick = () => dlg.close();
    dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
    dlg.showModal();
    tas[0].focus();
  }

  /* ---------- Seção 03: resultado ---------- */
  function badgesFor(rec) {
    const p = rec.params;
    const list = [mediaLabel(rec.mediaType), p.aspectRatio, p.style === 'livre' ? 'Estilo livre' : styleLabel(p.style)];
    // o tamanho fica entre os quatro primeiros selos (a biblioteca mostra só quatro)
    list.push(lengthLabel(p.promptLength || 'full'));
    const pr = presetOf(rec.mediaType, p.preset);
    if (pr) list.push(pr.label);
    if (rec.mediaType === 'video') list.push(p.video.duration);
    if (p.customColors) list.push('Cores específicas');
    else if (p.palette && p.palette !== 'livre') { const pal = D.palettes.find((x) => x.id === p.palette); if (pal) list.push('Paleta ' + pal.label.toLowerCase()); }
    if (p.overlayText) list.push('Com texto');
    return list;
  }

  const aiBadge = (rec) => el('span', { class: 'badge ai', 'data-kind': 'ai', text: aiOf(rec.params.targetAI, rec.mediaType).label });

  // Gravação adiada ligada ao REGISTRO editado (não ao "current" de depois).
  let recSaveTimer = null;
  let pendingRec = null;
  function saveCurrentSoon(rec) {
    pendingRec = rec;
    clearTimeout(recSaveTimer);
    recSaveTimer = setTimeout(flushPending, 500);
  }
  function flushPending() {
    clearTimeout(recSaveTimer);
    const rec = pendingRec;
    pendingRec = null;
    if (!rec) return Promise.resolve();
    // DB.put copia o registro já nesta chamada, antes de qualquer troca de visualização
    return DB.put(rec).then(loadLibrary).then(() => renderLibrary()).catch(() => {});
  }

  function autosize(ta) {
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight + 2, 540) + 'px';
  }

  /* Versão do resultado atual em outra IA (só visualização até salvar). */
  function viewRecord(rec) {
    if (!viewAI) return rec;
    const st = stateFromRecord(rec);
    st.targetAI = viewAI;
    st.variations = rec.variations.length;
    const out = E.compose(st, rec.briefingOriginal, { count: rec.variations.length });
    return Object.assign({}, rec, {
      params: Object.assign({}, rec.params, { targetAI: viewAI }),
      negativePrompt: out.negative,
      variations: out.variations.map((v) => ({ index: v.index, label: v.label, text: v.text, words: v.words, chars: v.chars }))
    });
  }

  async function saveViewVersion(shown) {
    flushPending();
    const rec = {
      id: uid(), createdAt: new Date().toISOString(), mediaType: shown.mediaType, favorite: false, fav: 0,
      briefingOriginal: shown.briefingOriginal, briefingUsado: shown.briefingUsado,
      params: JSON.parse(JSON.stringify(shown.params)), negativePrompt: shown.negativePrompt,
      variations: shown.variations.map((v) => Object.assign({}, v, E.recount(v.text)))
    };
    try { await DB.put(rec); } catch (e) { toast('Não foi possível salvar na biblioteca deste navegador.', true); return; }
    current = rec;
    viewAI = null;
    currentNotices = [];
    await loadLibrary();
    renderResult();
    renderLibrary();
    persist();
    toast('Versão em ' + aiOf(rec.params.targetAI, rec.mediaType).label + ' salva como novo prompt na biblioteca.');
  }

  async function saveTags(rec, list) {
    rec.params.tags = list;
    try { await DB.put(rec); } catch (e) { toast('Não foi possível salvar as etiquetas.', true); return; }
    await loadLibrary();
    renderLibrary();
    renderResult();
    toast(list.length ? 'Etiquetas salvas.' : 'Etiquetas removidas.');
  }

  function tagsBlock(rec) {
    const tags = (rec.params.tags || []).slice();
    const box = el('div', { class: 'result-tags' });
    tags.forEach((t) => box.append(el('span', { class: 'badge tag', text: t })));
    const edit = el('button', { type: 'button', class: 'btn-ghost small tag-edit', text: 'Editar etiquetas' });
    box.append(edit);
    edit.addEventListener('click', () => {
      const input = el('input', { type: 'text', maxlength: '120', value: tags.join(', '), 'aria-label': 'Etiquetas separadas por vírgula (até 6)', autocomplete: 'off' });
      const form = el('form', { class: 'tag-edit-form' }, input, el('button', { type: 'submit', class: 'btn-outline small', text: 'Salvar' }));
      form.addEventListener('submit', (e) => { e.preventDefault(); saveTags(rec, B.normalizeTags(input.value.split(','))); });
      edit.replaceWith(form);
      input.focus();
    });
    return box;
  }

  function renderResult() {
    const area = $('#resultArea');
    area.textContent = '';
    if (!current) {
      viewAI = null;
      area.append(el('div', { class: 'empty-state' },
        svgEl('<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9h8M8 13h5"/></svg>'),
        el('strong', { text: 'Seu próximo prompt aparece aqui' }),
        el('span', { class: 'mono', id: 'emptySummary' }),
        el('span', { class: 'hint', text: 'Preencha o briefing, ajuste a ficha e toque em «Gerar prompt».' })));
      derived();
      return;
    }
    if (viewFor !== current.id) { viewAI = null; viewFor = current.id; }
    const saved = current;
    const origAI = saved.params.targetAI;
    // barra "Ver em": só quando a ideia original pode ser recomposta em outra IA
    const canView = !!(saved.briefingOriginal && saved.briefingOriginal.trim()) && !E.isComposed(saved.briefingOriginal);
    if (!canView) viewAI = null;
    const rec = viewRecord(saved);
    if (canView) {
      const bar = el('div', { class: 'result-ai-bar', role: 'group', 'aria-label': 'Ver este prompt em outra IA' }, el('span', { class: 'rab-label', text: 'Ver em' }));
      aiList(saved.mediaType).forEach((a) => {
        const on = (viewAI || origAI) === a.id;
        bar.append(el('button', {
          type: 'button', class: 'chip' + (a.id === origAI ? ' is-original' : ''), 'aria-pressed': String(on), text: a.label,
          onclick: () => { flushPending(); viewAI = a.id === origAI ? null : a.id; renderResult(); }
        }));
      });
      area.append(bar);
      if (viewAI) {
        area.append(el('div', { class: 'result-compare-bar', role: 'status' },
          el('span', { class: 'rcb-text', text: 'Visualizando em ' + aiOf(viewAI, saved.mediaType).label + ' (salvo em ' + aiOf(origAI, saved.mediaType).label + ')' }),
          el('button', { type: 'button', class: 'btn-primary small rcb-save', text: 'Salvar esta versão na biblioteca', onclick: () => saveViewVersion(rec) }),
          el('button', { type: 'button', class: 'btn-outline small rcb-back', text: 'Voltar para ' + aiOf(origAI, saved.mediaType).label, onclick: () => { flushPending(); viewAI = null; renderResult(); } })));
      }
    }
    const grid = el('div', { class: 'results' + (rec.variations.length > 1 ? ' multi' : '') });
    rec.variations.forEach((v, i) => {
      const counter = el('span', { class: 'counter', text: v.words + ' palavras · ' + v.chars + ' caracteres' });
      const ta = el('textarea', { class: 'vtext', 'aria-label': 'Prompt da variação ' + v.index });
      ta.value = v.text;
      ta.addEventListener('input', () => {
        v.text = ta.value;
        Object.assign(v, E.recount(ta.value));
        counter.textContent = v.words + ' palavras · ' + v.chars + ' caracteres';
        autosize(ta);
        if (rec === saved) saveCurrentSoon(saved); // comparação (cópia) nunca grava no registro original
      });
      const copy = el('button', { type: 'button', class: 'btn-primary', text: 'Copiar prompt', onclick: () => copyWithFeedback(copy, ta.value) });
      const fav = el('button', { type: 'button', class: 'btn-outline fav-btn', 'aria-pressed': String(saved.favorite), onclick: () => toggleFavorite(saved.id), text: saved.favorite ? '★ Favoritado' : '☆ Favoritar' });
      const back = el('button', { type: 'button', class: 'btn-ghost', text: 'Voltar para ficha', onclick: () => { const h = $('#h-ficha'); h.scrollIntoView({ block: 'start' }); h.focus({ preventScroll: true }); } });
      const card = el('article', { class: 'vcard', 'aria-label': 'Variação ' + v.index },
        el('div', { class: 'vhead' },
          el('span', { class: 'vtag', text: 'Variação ' + v.index + ' · ' + v.label }),
          el('div', { class: 'badges' }, aiBadge(rec), ...badgesFor(rec).map((b) => el('span', { class: 'badge', text: b })))),
        ta);
      if (i === 0) card.append(tagsBlock(saved));
      if (rec.negativePrompt) {
        const negBtn = el('button', { type: 'button', class: 'btn-outline', text: 'Copiar negativo', onclick: () => copyWithFeedback(negBtn, rec.negativePrompt) });
        card.append(el('div', { class: 'neg' + (rec.params.targetAI === 'flux' ? ' neg-flux' : '') }, el('h4', { text: 'Prompt negativo (Evitar)' }), el('p', { text: rec.negativePrompt }), negBtn));
      }
      card.append(el('div', { class: 'vfoot' }, counter, copy, fav, back));
      grid.append(card);
    });
    area.append(grid);
    $$('.vtext', area).forEach(autosize);
    const notices = !viewAI ? currentNotices : [];
    if (notices.length) area.append(el('div', { class: 'notices' }, ...notices.map((n) => el('p', { class: 'notice', text: n }))));
  }

  async function toggleFavorite(id) {
    flushPending();
    let rec = (current && current.id === id ? current : null) || library.find((r) => r.id === id);
    if (!rec) return;
    rec.favorite = !rec.favorite;
    if (current && current.id === id && current !== rec) current.favorite = rec.favorite;
    try { await DB.put(rec); } catch (e) { toast('Não foi possível salvar o favorito.', true); }
    if (current && current.id === id) { current.favorite = rec.favorite; $$('#resultArea .fav-btn').forEach((b) => { b.setAttribute('aria-pressed', String(rec.favorite)); b.textContent = rec.favorite ? '★ Favoritado' : '☆ Favoritar'; }); }
    await loadLibrary();
    renderLibrary('fav:' + id);
    toast(rec.favorite ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.');
  }

  /* ---------- biblioteca ---------- */
  async function loadLibrary() {
    try { library = (await DB.getAll()).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)); } catch (e) { library = []; }
    library.forEach((r) => { delete r._notices; });
  }
  function formatDate(iso) {
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function filteredLibrary() {
    const q = fold(libFilter.q.trim());
    return library.filter((r) => {
      if (libFilter.media !== 'all' && r.mediaType !== libFilter.media) return false;
      if (libFilter.fav && !r.favorite) return false;
      if (libFilter.ai !== 'all' && r.params.targetAI !== libFilter.ai) return false;
      if (libFilter.tag && !(r.params.tags || []).includes(libFilter.tag)) return false;
      if (!q) return true;
      const hay = fold([r.briefingOriginal, r.briefingUsado, styleLabel(r.params.style), aiOf(r.params.targetAI, r.mediaType).label, mediaLabel(r.mediaType), r.negativePrompt].concat(r.params.tags || []).concat(r.variations.map((v) => v.text)).join(' \n '));
      return q.split(/\s+/).every((w) => hay.includes(w));
    });
  }

  function renderLibrary(focusKey) {
    const keep = focusKey || (document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.focus : null);
    const list = $('#libList');
    list.textContent = '';
    const items = filteredLibrary();
    const filtered = libFilter.q.trim() || libFilter.media !== 'all' || libFilter.fav || libFilter.ai !== 'all' || libFilter.tag;
    renderTagBar();
    $('#libCount').textContent = '· ' + (filtered ? items.length + ' de ' + library.length : library.length);
    const empty = $('#libEmpty');
    empty.hidden = items.length > 0;
    empty.textContent = library.length === 0
      ? 'Nenhum prompt salvo ainda. Gere um prompt na ficha e ele aparece aqui.'
      : 'Nenhum prompt encontrado com esses filtros.';
    items.forEach((rec) => list.append(libCard(rec)));
    if (keep) { const t = list.querySelector('[data-focus="' + keep + '"]'); if (t) t.focus(); }
  }

  function renderTagBar() {
    const bar = $('#libTagBar');
    const all = [];
    library.forEach((r) => (r.params.tags || []).forEach((t) => { if (!all.includes(t)) all.push(t); }));
    all.sort();
    if (libFilter.tag && !all.includes(libFilter.tag)) libFilter.tag = null;
    $$('.tag-chip', bar).forEach((n) => n.remove());
    all.forEach((t) => bar.append(el('button', {
      type: 'button', class: 'chip tag-chip', 'aria-pressed': String(libFilter.tag === t), text: t,
      onclick: () => { libFilter.tag = libFilter.tag === t ? null : t; renderLibrary(); }
    })));
    bar.hidden = all.length === 0;
  }

  async function duplicateRecord(rec) {
    flushPending();
    // se o registro é o resultado em edição, copia o texto mais recente (em memória)
    const src = current && current.id === rec.id ? current : rec;
    const copy = JSON.parse(JSON.stringify(src));
    delete copy._notices;
    copy.id = uid();
    copy.createdAt = new Date().toISOString();
    copy.favorite = false;
    copy.fav = 0;
    try { await DB.put(copy); } catch (e) { toast('Não foi possível duplicar.', true); return; }
    // a cópia vira o registro ativo: ficha, resultado, rascunho e destaque
    current = copy;
    viewAI = null;
    viewFor = copy.id;
    await loadLibrary();
    loadIntoForm(copy, { silent: true });
    renderLibrary();
    const card = $('#libList').querySelector('[data-rec="' + copy.id + '"]');
    if (card) card.scrollIntoView({ block: 'nearest' });
    toast('Prompt duplicado. A cópia está ativa na ficha e no resultado; o original não muda.');
  }

  function libCard(rec) {
    let sel = 0;
    const prev = el('p', { class: 'lprev', text: rec.variations[0].text });
    const parts = [];
    const brief = (rec.briefingOriginal || rec.briefingUsado || '').trim();
    const select = rec.variations.length > 1
      ? el('label', { class: 'lsel' }, 'Variação',
        (() => {
          const s = el('select', { 'aria-label': 'Escolher variação do prompt salvo' });
          rec.variations.forEach((v, i) => s.append(el('option', { value: String(i), text: 'Variação ' + v.index + ' · ' + v.label })));
          s.addEventListener('change', () => { sel = Number(s.value); prev.textContent = rec.variations[sel].text; });
          return s;
        })())
      : null;
    const copy = el('button', { type: 'button', class: 'btn-outline', text: 'Copiar', 'data-focus': 'copy:' + rec.id, onclick: () => copyWithFeedback(copy, rec.variations[sel].text) });
    const fav = el('button', { type: 'button', class: 'btn-ghost', 'aria-pressed': String(rec.favorite), 'data-focus': 'fav:' + rec.id, text: rec.favorite ? '★ Favorito' : '☆ Favoritar', onclick: () => toggleFavorite(rec.id) });
    const load = el('button', { type: 'button', class: 'btn-ghost', text: 'Recarregar na ficha', 'data-focus': 'load:' + rec.id, onclick: () => loadIntoForm(rec) });
    const dup = el('button', { type: 'button', class: 'btn-ghost', text: 'Duplicar', 'data-focus': 'dup:' + rec.id, onclick: () => duplicateRecord(rec) });
    const del = el('button', { type: 'button', class: 'btn-ghost', text: 'Excluir', 'data-focus': 'del:' + rec.id, onclick: () => confirmDelete(rec, del) });
    parts.push(el('div', { class: 'lmeta' },
      el('span', { class: 'ldate', text: formatDate(rec.createdAt) }),
      aiBadge(rec),
      ...badgesFor(rec).slice(0, 4).map((b) => el('span', { class: 'badge', text: b })),
      ...(rec.params.tags || []).map((t) => el('span', { class: 'badge tag', text: t })),
      el('span', { class: 'badge', text: rec.variations.length + (rec.variations.length === 1 ? ' variação' : ' variações') })));
    parts.push(el('p', { class: 'lbrief', text: brief || 'Sem título' }));
    if (select) parts.push(select);
    parts.push(prev);
    parts.push(el('div', { class: 'lactions' }, copy, fav, load, dup, del));
    const isCur = !!(current && current.id === rec.id);
    return el('article', { class: 'lcard' + (isCur ? ' is-current' : ''), 'data-rec': rec.id, 'aria-label': 'Prompt salvo em ' + formatDate(rec.createdAt) + (isCur ? ' (ativo)' : '') }, ...parts);
  }

  async function confirmDelete(rec) {
    const r = await modal({
      title: 'Excluir este prompt?',
      text: 'O prompt sai da biblioteca deste navegador e não dá para recuperá-lo, a menos que você tenha um backup.',
      actions: [
        { label: 'Cancelar', value: 'no', cls: 'btn-ghost' },
        { label: 'Excluir', value: 'yes', cls: 'btn-danger' }
      ]
    });
    if (r !== 'yes') return;
    try { await DB.del(rec.id); } catch (e) { toast('Não foi possível excluir.', true); return; }
    if (current && current.id === rec.id) { current = null; renderResult(); persist(); }
    await loadLibrary();
    renderLibrary();
    toast('Prompt excluído.');
  }

  function loadIntoForm(rec, opts) {
    S = stateFromRecord(rec);
    if (refUrl) { URL.revokeObjectURL(refUrl); refUrl = null; }
    const ta = $('#briefing');
    ta.value = rec.briefingUsado || rec.briefingOriginal || '';
    if (rec.briefingOriginal && rec.briefingUsado && rec.briefingOriginal !== rec.briefingUsado) {
      briefingOriginal = rec.briefingOriginal;
      improvedText = rec.briefingUsado;
      setStatus('Prompt carregado. Você pode desfazer a melhoria para ver o original.');
    } else { briefingOriginal = ''; improvedText = null; setStatus(''); }
    textState = copyState();
    currentNotices = [];
    updateUndo();
    briefingError('');
    buildMediaDependent();
    syncControls();
    renderResult();
    persist();
    if (opts && opts.silent) return;
    const h = $('#h-ficha');
    h.scrollIntoView({ block: 'start' });
    h.focus({ preventScroll: true });
    toast(S.reference.fileName ? 'Prompt carregado. Reanexe a imagem de apoio se quiser vê-la.' : 'Prompt carregado na ficha.');
  }

  /* ---------- backup ---------- */
  function exportBackup() {
    if (!library.length && !recipes.length) { toast('Ainda não há prompts nem receitas para exportar.', true); return; }
    const json = JSON.stringify(B.build(library, recipes), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    const a = el('a', { href: url, download: 'estudio-prompts-backup-' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '.json' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('Backup exportado (' + library.length + (library.length === 1 ? ' prompt' : ' prompts') + (recipes.length ? ' e ' + recipes.length + (recipes.length === 1 ? ' receita' : ' receitas') : '') + ').');
  }

  async function importBackup(file) {
    if (!file) return;
    let text;
    try { text = await file.text(); } catch (e) { toast('Não foi possível ler o arquivo.', true); return; }
    const res = B.validate(text);
    if (!res.ok) {
      await modal({
        title: 'Não foi possível importar',
        text: res.error + ' Nenhum dado foi alterado.',
        actions: [{ label: 'Entendi', value: 'ok', cls: 'btn-primary' }]
      });
      return;
    }
    const n = res.records.length;
    const nr = res.recipes.length;
    const plural = (k, a, b) => k + (k === 1 ? a : b);
    const choice = await modal({
      title: 'Importar backup?',
      text: 'O arquivo tem ' + plural(n, ' prompt', ' prompts') + (nr ? ' e ' + plural(nr, ' receita', ' receitas') : '') + '. «Mesclar» mantém o que você já tem e acrescenta (ou atualiza) os do arquivo. «Substituir tudo» apaga a biblioteca atual antes de importar.',
      actions: [
        { label: 'Cancelar', value: 'no', cls: 'btn-ghost' },
        { label: 'Mesclar', value: 'merge', cls: 'btn-outline' },
        { label: 'Substituir tudo', value: 'replace', cls: 'btn-danger' }
      ]
    });
    if (choice !== 'merge' && choice !== 'replace') return;
    try {
      await DB.importRecords(res.records, choice);
      if (nr) await DB.importRecipes(res.recipes, choice);
    } catch (e) { toast('Falha ao gravar o backup. Nada foi alterado.', true); return; }
    if (choice === 'replace' && current && !res.records.some((r) => r.id === current.id)) { current = null; renderResult(); }
    await loadLibrary();
    if (current) {
      const fresh = library.find((r) => r.id === current.id);
      if (fresh) { current = fresh; renderResult(); }
    }
    if (nr) { await loadRecipes(); renderRecipes(); }
    renderLibrary();
    persist();
    toast('Backup importado: ' + plural(n, ' prompt', ' prompts') + (nr ? ' e ' + plural(nr, ' receita', ' receitas') : '') + '.');
  }

  /* ---------- eventos globais ---------- */
  function bind() {
    $$('input[name="media"]').forEach((i) => i.addEventListener('change', () => { if (i.checked) setMedia(i.value); }));
    $('#briefing').addEventListener('input', () => {
      briefingError('');
      const v = $('#briefing').value;
      if (improvedText !== null && v !== improvedText) {
        const derived = v.includes(improvedText.slice(0, 50)) || v.includes(improvedText.slice(-50));
        if (derived) setStatus('Texto melhorado editado à mão.');
        else { improvedText = null; textState = null; briefingOriginal = ''; setStatus(''); updateUndo(); }
      }
      persist();
    });
    $('#btnTheme').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme !== 'dark', true));
    $('#mjRaw').addEventListener('change', (e) => { S.mj.raw = e.target.checked; onFormChange(); });
    $('#mjStylize').addEventListener('change', (e) => { S.mj.stylize = e.target.value; onFormChange(); });
    $('#mjChaos').addEventListener('change', (e) => { S.mj.chaos = e.target.value; onFormChange(); });
    $('#tagsInput').addEventListener('input', (e) => { S.tags = B.normalizeTags(e.target.value.split(',')); onFormChange(); });
    $('#tagsInput').addEventListener('blur', (e) => { e.target.value = S.tags.join(', '); });
    $('#btnClear').addEventListener('click', clearAll);
    $('#btnSaveRecipe').addEventListener('click', openRecipeDialog);
    $('#dlgRecipeForm').addEventListener('submit', submitRecipe);
    $('#dlgRecipeCancel').addEventListener('click', () => $('#dlgRecipe').close());
    $('#dlgRecipe').addEventListener('click', (e) => { if (e.target === $('#dlgRecipe')) $('#dlgRecipe').close(); });
    $('#libAI').addEventListener('change', (e) => { libFilter.ai = e.target.value; renderLibrary(); });
    $('#btnImprove').addEventListener('click', improve);
    $('#btnUndo').addEventListener('click', undoImprove);
    $('#btnRef').addEventListener('click', () => $('#refFile').click());
    $('#refFile').addEventListener('change', (e) => { setRefFile(e.target.files[0]); e.target.value = ''; });
    $('#btnRefRemove').addEventListener('click', removeRef);
    $('#refNote').addEventListener('input', (e) => { S.reference.note = e.target.value; onFormChange(); });
    $('#customColors').addEventListener('input', (e) => { S.customColors = e.target.value; onFormChange(); });
    $('#overlayText').addEventListener('input', (e) => { S.overlayText = e.target.value; onFormChange(); });
    $('#avoidText').addEventListener('input', (e) => { S.avoidText = e.target.value; onFormChange(); });
    $('#btnGenerate').addEventListener('click', () => generate());
    $('#btnPreview').addEventListener('click', openFinal);
    $('#btnExport').addEventListener('click', exportBackup);
    $('#btnImport').addEventListener('click', () => $('#importFile').click());
    $('#importFile').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; importBackup(f); });
    $('#libSearch').addEventListener('input', (e) => { libFilter.q = e.target.value; renderLibrary(); });
    $$('input[name="libmedia"]').forEach((i) => i.addEventListener('change', () => { if (i.checked) { libFilter.media = i.value; renderLibrary(); } }));
    $('#libFav').addEventListener('change', (e) => { libFilter.fav = e.target.checked; renderLibrary(); });
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; $('#btnInstall').hidden = false; });
    $('#btnInstall').addEventListener('click', async () => {
      if (!installEvent) return;
      installEvent.prompt();
      await installEvent.userChoice.catch(() => {});
      installEvent = null;
      $('#btnInstall').hidden = true;
    });
    window.addEventListener('appinstalled', () => { $('#btnInstall').hidden = true; });
    window.addEventListener('pagehide', () => { saveDraft(); });
    bindSteps();
  }

  /* ---------- indicador de passo ativo ---------- */
  function bindSteps() {
    const steps = $$('.step[data-step]');
    const secs = ['#sec-briefing', '#sec-ficha', '#sec-result'].map((q) => $(q));
    const mark = (n) => steps.forEach((s) => s.classList.toggle('is-active', s.dataset.step === String(n)));
    mark(1);
    steps.forEach((s) => s.addEventListener('click', () => mark(s.dataset.step)));
    if (!('IntersectionObserver' in window)) return;
    const vis = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => vis.set(e.target, e.isIntersecting ? e.intersectionRatio : 0));
      let best = 0, bestV = 0;
      secs.forEach((sec, i) => { const v = vis.get(sec) || 0; if (v > bestV) { bestV = v; best = i + 1; } });
      if (best) mark(best);
    }, { threshold: [0, 0.15, 0.4, 0.7] });
    secs.forEach((sec) => sec && io.observe(sec));
  }

  /* ---------- inicialização ---------- */
  async function init() {
    applyTheme(document.documentElement.dataset.theme === 'dark', false);
    buildStatic();
    buildMediaDependent();
    bind();
    let draft = null;
    try { draft = await DB.getDraft(); } catch (e) { draft = null; }
    await loadLibrary();
    await loadRecipes();
    renderRecipes();
    if (DB.isMemory()) {
      const n = $('#storageNote');
      n.hidden = false;
      n.textContent = 'Este navegador bloqueou o armazenamento local: os prompts valem só até fechar a página. Use «Exportar JSON» para guardar.';
    }
    if (draft && draft.state && (draft.state.media === 'image' || draft.state.media === 'video')) {
      S = stateFromRecord({ mediaType: draft.state.media, params: toParams(draft.state) });
      $('#briefing').value = typeof draft.briefing === 'string' ? draft.briefing : '';
      briefingOriginal = typeof draft.briefingOriginal === 'string' ? draft.briefingOriginal : '';
      improvedText = typeof draft.improvedText === 'string' ? draft.improvedText : null;
      textState = draft.textState && typeof draft.textState === 'object' ? draft.textState : (improvedText !== null ? copyState() : null);
      if (draft.currentId) current = library.find((r) => r.id === draft.currentId) || null;
      buildMediaDependent();
    }
    syncControls();
    renderResult();
    renderLibrary();
    updateUndo();
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }
  function toParams(s) {
    return {
      targetAI: s.targetAI, preset: s.preset, aspectRatio: s.aspect, variationsCount: s.variations, style: s.style, framing: s.framing,
      lighting: s.lighting, mood: s.mood, palette: s.palette, customColors: s.customColors, overlayText: s.overlayText,
      avoidText: s.avoidText, avoidChips: s.avoidChips, reference: s.reference, video: s.video,
      promptLength: s.promptLength, promptLang: s.promptLang, mj: s.mj, tags: s.tags
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
