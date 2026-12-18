/* Estúdio de Prompts — contrato de backup JSON (validação estrita, sem tocar no banco). */
(function (g) {
  'use strict';
  const SCHEMA = 'estudio-prompts-backup';
  const VERSION = 1;
  const MAX_BYTES = 12 * 1024 * 1024;
  const RECIPE_NAME_MAX = 50; // mesmo limite do formulário (index.html maxlength) e de submitRecipe

  const isStr = (v) => typeof v === 'string';
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const str = (v, d) => (isStr(v) ? v : d || '');
  const strArr = (v) => (Array.isArray(v) ? v.filter(isStr) : []);

  const AI_IDS = ['universal', 'gpt', 'gemini', 'claude', 'midjourney', 'flux', 'kling'];
  const AI_BY_MEDIA = {
    image: ['universal', 'gpt', 'gemini', 'claude', 'midjourney', 'flux'],
    video: ['universal', 'gpt', 'gemini', 'kling', 'midjourney', 'claude']
  };
  const LENGTHS = ['short', 'medium', 'full'];
  const LANGS = ['pt', 'en'];
  const STYLIZE = ['default', '50', '250', '600'];
  const CHAOS = ['0', '15', '40'];

  /* Etiquetas: até 6, sem "#", sem duplicatas, minúsculas. */
  function normalizeTags(v) {
    const out = [];
    (Array.isArray(v) ? v : []).forEach((t) => {
      if (!isStr(t)) return;
      const c = t.replace(/^#+/, '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 24);
      if (c && !out.includes(c) && out.length < 6) out.push(c);
    });
    return out;
  }

  function normalizeParams(p) {
    const ref = isObj(p.reference) ? p.reference : {};
    const vid = isObj(p.video) ? p.video : {};
    const mj = isObj(p.mj) ? p.mj : {};
    return {
      targetAI: AI_IDS.includes(p.targetAI) ? p.targetAI : 'universal',
      promptLength: LENGTHS.includes(p.promptLength) ? p.promptLength : 'full',
      promptLang: LANGS.includes(p.promptLang) ? p.promptLang : 'pt',
      mj: {
        raw: mj.raw === true,
        stylize: STYLIZE.includes(mj.stylize) ? mj.stylize : 'default',
        chaos: CHAOS.includes(mj.chaos) ? mj.chaos : '0'
      },
      tags: normalizeTags(p.tags),
      preset: isStr(p.preset) ? p.preset : null,
      aspectRatio: isStr(p.aspectRatio) ? p.aspectRatio : '1:1',
      variationsCount: [1, 2, 4].includes(p.variationsCount) ? p.variationsCount : 1,
      style: str(p.style, 'livre'),
      framing: str(p.framing, 'auto'),
      lighting: str(p.lighting, 'auto'),
      mood: str(p.mood, 'auto'),
      palette: str(p.palette, 'livre'),
      customColors: str(p.customColors),
      overlayText: str(p.overlayText),
      avoidText: str(p.avoidText),
      avoidChips: strArr(p.avoidChips),
      reference: { hasImage: false, fileName: str(ref.fileName), checks: strArr(ref.checks), note: str(ref.note) },
      video: {
        duration: str(vid.duration, '6s'),
        camera: str(vid.camera, 'tracking'),
        pace: str(vid.pace, 'natural'),
        audio: str(vid.audio, 'none')
      }
    };
  }

  /* Retorna {ok:true, record} ou {ok:false, error}. */
  function validateRecord(item, i) {
    const where = 'Item ' + (i + 1) + ': ';
    if (!isObj(item)) return { ok: false, error: where + 'não é um registro válido.' };
    if (!isStr(item.id) || !item.id.trim()) return { ok: false, error: where + 'falta o identificador (id).' };
    if (item.mediaType !== 'image' && item.mediaType !== 'video') return { ok: false, error: where + 'tipo de mídia inválido (use "image" ou "video").' };
    if (!isStr(item.createdAt) || Number.isNaN(Date.parse(item.createdAt))) return { ok: false, error: where + 'data de criação inválida.' };
    if (typeof item.favorite !== 'boolean') return { ok: false, error: where + 'o campo "favorite" precisa ser verdadeiro ou falso.' };
    if (!isObj(item.params)) return { ok: false, error: where + 'faltam os parâmetros da ficha (params).' };
    if (!Array.isArray(item.variations) || item.variations.length < 1 || item.variations.length > 4) {
      return { ok: false, error: where + 'precisa de 1 a 4 variações.' };
    }
    for (let k = 0; k < item.variations.length; k++) {
      const v = item.variations[k];
      if (!isObj(v) || !isStr(v.text) || !v.text.trim()) return { ok: false, error: where + 'a variação ' + (k + 1) + ' não tem texto.' };
    }
    const variations = item.variations.map((v, k) => {
      const text = v.text;
      return {
        index: k + 1,
        label: str(v.label, 'Variação ' + (k + 1)),
        text,
        words: text.trim().split(/\s+/).length,
        chars: text.length
      };
    });
    const params = normalizeParams(item.params);
    if (!AI_BY_MEDIA[item.mediaType].includes(params.targetAI)) params.targetAI = 'universal';
    return {
      ok: true,
      record: {
        id: item.id.trim(),
        createdAt: new Date(item.createdAt).toISOString(),
        mediaType: item.mediaType,
        favorite: item.favorite,
        fav: item.favorite ? 1 : 0,
        briefingOriginal: str(item.briefingOriginal),
        briefingUsado: str(item.briefingUsado),
        params,
        negativePrompt: str(item.negativePrompt),
        variations
      }
    };
  }

  /* Receita: {id, name, createdAt, state} (state = ajustes sem o texto do briefing). */
  function validateRecipe(item, i) {
    const where = 'Receita ' + (i + 1) + ': ';
    if (!isObj(item)) return { ok: false, error: where + 'não é um registro válido.' };
    if (!isStr(item.id) || !item.id.trim()) return { ok: false, error: where + 'falta o identificador (id).' };
    if (!isStr(item.name) || !item.name.trim()) return { ok: false, error: where + 'falta o nome.' };
    if (!isObj(item.state)) return { ok: false, error: where + 'faltam os ajustes (state).' };
    const media = item.state.media === 'video' ? 'video' : 'image';
    const params = normalizeParams(item.state);
    if (!AI_BY_MEDIA[media].includes(params.targetAI)) params.targetAI = 'universal';
    const created = isStr(item.createdAt) && !Number.isNaN(Date.parse(item.createdAt)) ? new Date(item.createdAt).toISOString() : new Date().toISOString();
    params.media = media;
    params.tab = str(item.state.tab);
    return { ok: true, recipe: { id: item.id.trim(), name: item.name.trim().slice(0, RECIPE_NAME_MAX), createdAt: created, state: params } };
  }

  function validate(text) {
    if (!isStr(text) || !text.trim()) return { ok: false, error: 'O arquivo está vazio.' };
    if (text.length > MAX_BYTES) return { ok: false, error: 'O arquivo é grande demais para um backup do estúdio.' };
    let data;
    try { data = JSON.parse(text); } catch (e) { return { ok: false, error: 'O arquivo não é um JSON válido.' }; }
    if (!isObj(data)) return { ok: false, error: 'O conteúdo do arquivo não é um backup do estúdio.' };
    if (data.schema !== SCHEMA) return { ok: false, error: 'Este arquivo não é um backup do Estúdio de Prompts.' };
    if (data.version !== VERSION) return { ok: false, error: 'Versão de backup não suportada (' + String(data.version) + ').' };
    if (!Array.isArray(data.prompts)) return { ok: false, error: 'O backup não contém a lista de prompts.' };
    const seen = {};
    const records = [];
    for (let i = 0; i < data.prompts.length; i++) {
      const r = validateRecord(data.prompts[i], i);
      if (!r.ok) return r;
      if (seen[r.record.id]) return { ok: false, error: 'Item ' + (i + 1) + ': identificador repetido no arquivo.' };
      seen[r.record.id] = 1;
      records.push(r.record);
    }
    const recipes = [];
    if (data.recipes !== undefined) {
      if (!Array.isArray(data.recipes)) return { ok: false, error: 'A lista de receitas do backup é inválida.' };
      const seenR = {};
      for (let i = 0; i < data.recipes.length; i++) {
        const r = validateRecipe(data.recipes[i], i);
        if (!r.ok) return r;
        if (seenR[r.recipe.id]) return { ok: false, error: 'Receita ' + (i + 1) + ': identificador repetido no arquivo.' };
        seenR[r.recipe.id] = 1;
        recipes.push(r.recipe);
      }
    }
    return { ok: true, records, recipes };
  }

  function build(records, recipes) {
    const out = {
      schema: SCHEMA,
      version: VERSION,
      exportedAt: new Date().toISOString(),
      prompts: records.map((r) => {
        const c = Object.assign({}, r);
        delete c.fav;
        delete c._notices;
        return c;
      })
    };
    if (Array.isArray(recipes) && recipes.length) out.recipes = recipes.map((x) => ({ id: x.id, name: x.name, createdAt: x.createdAt, state: x.state }));
    return out;
  }

  const api = { SCHEMA, VERSION, validate, build, normalizeParams, normalizeTags, AI_BY_MEDIA, RECIPE_NAME_MAX };
  g.StudioBackup = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
