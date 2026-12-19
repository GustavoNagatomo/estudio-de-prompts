/* Estúdio de Prompts — motor 100% offline de melhoria e composição (PT-BR e inglês), 3 tamanhos e 7 formatos de IA. */
(function (g) {
  'use strict';
  const D = g.StudioData;
  const DEN = D.en;

  /* ---------- idioma e tamanho da composição em curso ---------- */
  let EN = false; // true = saída em inglês
  const T = (pt, en) => (EN ? en : pt);
  const LEVELS = { short: 1, medium: 2, full: 3 };

  /* ---------- utilitários ---------- */
  const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const list = (arr) => (arr.length <= 1 ? (arr[0] || '') : arr.slice(0, -1).join(', ') + (EN ? ' and ' : ' e ') + arr[arr.length - 1]);
  const uniq = (arr) => arr.filter((x, i) => arr.indexOf(x) === i);
  const byId = (arr, id) => arr.find((x) => x.id === id);
  const countWords = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const lcFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  const styleIndex = {};
  D.styleGroups.forEach((gr) => gr.items.forEach((s) => { styleIndex[s.id] = s; }));

  // estilo interno (não aparece na lista da interface): peça gráfica inferida por cartaz, convite, panfleto…
  styleIndex['design-grafico'] = {
    id: 'design-grafico', label: 'Design gráfico',
    tecnica: 'design gráfico de uma peça visual com hierarquia clara e composição equilibrada',
    tv: 'animação gráfica de uma peça visual com hierarquia clara e composição equilibrada',
    acab: 'tipografia legível, grid organizado, cores chapadas e bom contraste'
  };
  styleIndex['design-grafico-st'] = Object.assign({}, styleIndex['design-grafico'], { id: 'design-grafico-st', acab: 'grid organizado, cores chapadas e bom contraste' });
  DEN.styles['design-grafico-st'] = {
    tecnica: 'a graphic design piece with a clear hierarchy and balanced composition',
    tv: 'a motion-graphics piece with a clear hierarchy and balanced composition',
    acab: 'an organized grid, flat colors and good contrast'
  };
  DEN.styles['design-grafico'] = {
    tecnica: 'a graphic design piece with a clear hierarchy and balanced composition',
    tv: 'a motion-graphics piece with a clear hierarchy and balanced composition',
    acab: 'legible typography, an organized grid, flat colors and good contrast'
  };

  const PROFILES = [
    { id: 'equilibrada', label: 'Equilibrada' },
    { id: 'detalhe', label: 'Detalhe e proximidade' },
    { id: 'ampla', label: 'Ampla e atmosférica' },
    { id: 'editorial', label: 'Editorial e contraste' }
  ];

  /* ---------- 0. idioma do briefing ---------- */
  const EN_FN = /\b(?:the|an|of|with|in|on|at|and|for|by|to|is|are|into|from|under|over|near|through|while|his|her|their|its|playing|walking|holding|wearing|showing|sleeping|running|jumping|flying|create|make|generate|please|my|this|that)\b/g;
  const EN_CONTENT = /\b(?:dog|cat|child|kid|girl|boy|man|woman|city|street|park|beach|night|rain|snow|sunset|forest|mountain|mountains|house|car|coffee|bird|horse|flowers?|tree|sky|river|lake|people|person)\b/g;
  const PT_FN = /\b(?:um|uma|uns|umas|de|do|da|dos|das|com|em|no|na|nos|nas|para|pra|que|os|as|ao|sem|sobre|e|ou|por|pelo|pela|num|numa|mais|muito)\b/g;
  const EN_CMD = /^(?:please\b|(?:can|could|would|will) you\b|i(?:'d| would)? (?:like|want|need)\b|(?:create|make|generate|produce|draw|design|render|illustrate|show|build|give)\b)/;

  function looksEnglish(text) {
    const f = fold(String(text || '')).replace(/[’]/g, "'");
    if (EN_CMD.test(f.trim())) return true;
    const en = (f.match(EN_FN) || []).length;
    const pt = (f.match(PT_FN) || []).length;
    if (en > pt) return true;
    return en === 0 && pt === 0 && (f.match(EN_CONTENT) || []).length > 0;
  }

  /* ---------- 1. limpeza de comandos ---------- */
  const ADJ = '(?:linda|lindo|bonita|bonito|incrivel|realista|criativa|criativo|curto|curta|breve|rapido|rapida|simples|detalhada|detalhado|profissional|artistica|artistico|fofa|fofo|epica|epico|cinematografica|cinematografico|ultra ?realista|hiper ?realista|colorida|colorido|minimalista|moderna|moderno|alegre|divertida|divertido)';
  const NOUN = '(?:imagem|imagens|fotos?|fotografias?|ilustracao|ilustracoes|desenhos?|videos?|cenas?|clipes?|animacao|animacoes|renders?)';
  const VERBS = '(?:faca|faz|fazer|crie|cria|criar|gere|gera|gerar|produza|produzir|desenhe|desenhar|monte|montar|elabore|elaborar|ilustre|renderize|mostre|quero|preciso de|precisava de|gostaria de|queria|me de|me da)';
  const CONNECT = '(?:\\s*:\\s*|\\s+(?:de|do|da|dos|das|sobre|mostrando|com|que mostre|que mostra|em que|onde|na qual|no qual)\\s+)';
  const VERB_RE = new RegExp('^(?:por favor[ ,]+)?(?:eu )?(?:(?:voce )?(?:pode|poderia|consegue) )?(?:me )?(?:' + VERBS + '(?: que voce (?:faca|crie|gere))?\\s+)+');
  const NOUN_RE = new RegExp('^(?:(?:uma?|umas|uns|o|a|os|as)\\s+)?(?:(?:bem|muito)\\s+)?(?:' + ADJ + '\\s+)*' + NOUN + '(?:\\s+(?:(?:bem|muito)\\s+)?' + ADJ + ')*(?:\\s+(?:de|com|por)\\s+(\\d+)\\s*(?:segundos?|segs?|s)\\b)?' + CONNECT);

  // comandos em inglês: «Create an image of…», «Make a 6-second video of…»
  const EN_ADJ = '(?:beautiful|nice|cute|lovely|stunning|realistic|creative|short|brief|quick|simple|detailed|professional|artistic|epic|cinematic|ultra-?realistic|hyper-?realistic|colorful|minimalist|modern|cheerful|fun|funny|high-quality|high quality|amazing|cool|small|little)';
  const EN_NOUN = '(?:images?|pictures?|photos?|photographs?|illustrations?|drawings?|videos?|clips?|scenes?|animations?|renders?|renderings?|paintings?)';
  const EN_VERB_RE = /^(?:please[ ,]+)?(?:(?:can|could|would|will) you(?: please)?\s+)?(?:(?:i(?:'d| would)? (?:like|want|need)(?: you)?(?: to)?|give me|show me)\s+)?(?:(?:create|make|generate|produce|draw|design|render|illustrate|show|build|compose|craft|do)\s+(?:for me\s+|me\s+)?)*/;
  const EN_NOUN_RE = new RegExp('^(?:(?:an?|the|some|one)\\s+)?(?:(\\d+)[- ](?:seconds?|secs?|s)(?:[- ]long)?\\s+)?(?:' + EN_ADJ + '\\s+)*' + EN_NOUN + '(?:\\s+(?:of|with|about)\\s+(\\d+)\\s*(?:seconds?|secs?|s)\\b)?(?:\\s*:\\s*|\\s+(?:of|about|showing|depicting|featuring|with|that shows|that features|where|in which|portraying|capturing)\\s+)');

  const NAMES = new Set(['maria', 'joao', 'ana', 'pedro', 'jose', 'lucas', 'julia', 'paulo', 'carlos', 'mariana', 'gabriel', 'rafael', 'luiz', 'luis', 'lara', 'bruno', 'camila', 'fernanda', 'beatriz', 'felipe', 'rex', 'thor', 'luna', 'bob', 'mickey', 'pikachu', 'john', 'mary', 'tom', 'emma', 'max', 'paris', 'london', 'tokyo']);
  const DETERMINERS = new Set(['um', 'uma', 'uns', 'umas', 'o', 'a', 'os', 'as', 'dois', 'duas', 'tres', 'quatro', 'varios', 'varias', 'alguns', 'algumas', 'muitos', 'muitas', 'diversos', 'diversas', 'meu', 'minha', 'seu', 'sua', 'este', 'esta', 'esse', 'essa', 'aquele', 'aquela', 'cada', 'outro', 'outra']);
  const GENDER = {
    m: ['logo', 'logotipo', 'filhote', 'gato', 'cachorro', 'cao', 'retrato', 'produto', 'frasco', 'carro', 'dragao', 'homem', 'menino', 'cavalo', 'passaro', 'leao', 'lobo', 'urso', 'coelho', 'robo', 'castelo', 'barco', 'tenis', 'relogio', 'celular', 'bolo', 'prato', 'cafe', 'sobrevoo', 'icone', 'simbolo', 'emblema', 'mascote', 'jardim', 'parque', 'campo', 'lago', 'mercado', 'predio', 'rosto', 'bebe', 'casal', 'idoso', 'jovem', 'velho'],
    f: ['gata', 'cachorra', 'menina', 'mulher', 'senhora', 'paisagem', 'maquete', 'capa', 'foto', 'praia', 'montanha', 'cidade', 'rua', 'casa', 'garrafa', 'bolsa', 'xicara', 'floresta', 'raposa', 'borboleta', 'mochila', 'crianca', 'pessoa', 'vista', 'cena', 'sala', 'cozinha', 'ilustracao', 'arvore', 'flor', 'nave', 'bicicleta', 'moto', 'idosa', 'jovem']
  };

  function lowerFirst(t) {
    const m = t.match(/^([A-ZÁÀÂÃÉÊÍÓÔÕÚÇ][a-záàâãéêíóôõúç]+)(.*)$/);
    if (!m) return t;
    const w = m[1], rest = m[2];
    if (NAMES.has(fold(w))) return t;
    if (/^\s+(?:e|&)\s+[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ]/.test(rest) || /^\s+[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ][a-záàâãéêíóôõúç]/.test(rest)) return t;
    return w.charAt(0).toLowerCase() + w.slice(1) + rest;
  }
  const lowerFirstEn = (t) => (/^(?:A|An|The|Some|One|Two|Three|Four|Several|Many|My|His|Her|Their)\b/.test(t) ? lcFirst(t) : lowerFirst(t));

  function addArticle(t) {
    const first = fold(t.split(/\s+/)[0].replace(/[.,;:!?]+$/, ''));
    if (DETERMINERS.has(first)) return t;
    const inM = GENDER.m.includes(first), inF = GENDER.f.includes(first);
    if (inM && !inF) return 'um ' + t;
    if (inF && !inM) return 'uma ' + t;
    return t;
  }

  // variante sem o trecho de duração: em imagem, «N segundos» fica no texto
  const NOUN_IMG_RE = new RegExp(NOUN_RE.source.replace('(?:\\s+(?:de|com|por)\\s+(\\d+)\\s*(?:segundos?|segs?|s)\\b)?', ''));

  function parseCommandPT(raw, media) {
    let t = String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
    let f = fold(t);
    let duration = null;
    const strip = (re) => {
      const m = f.match(re);
      if (m && m[0].length < t.length) { t = t.slice(m[0].length); f = f.slice(m[0].length); return m; }
      return null;
    };
    if (strip(VERB_RE)) {
      t = t.replace(/^(?:para|pra) mim\s+/i, '');
      f = fold(t);
    }
    const nm = strip(media === 'image' ? NOUN_IMG_RE : NOUN_RE);
    if (nm && nm[1]) duration = parseInt(nm[1], 10);
    t = t.replace(/[\s.!?;:,…]+$/, '').trim();
    if (!t) t = String(raw || '').trim();
    t = addArticle(lowerFirst(t));
    return { core: t, duration };
  }

  function parseCommandEN(raw, media) {
    let t = String(raw || '').normalize('NFC').replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
    let f = fold(t);
    let duration = null;
    const strip = (re) => {
      const m = f.match(re);
      if (m && m[0].length && m[0].length < t.length) { t = t.slice(m[0].length); f = f.slice(m[0].length); return m; }
      return null;
    };
    strip(EN_VERB_RE);
    const nm = strip(EN_NOUN_RE);
    if (nm && media !== 'image') {
      const n = nm[1] || nm[2];
      if (n) duration = parseInt(n, 10);
    }
    t = t.replace(/[\s.!?;:,…]+$/, '').trim();
    if (!t) t = String(raw || '').trim();
    return { core: lowerFirstEn(t), duration };
  }

  function parseCommand(raw, media) {
    return looksEnglish(raw) ? parseCommandEN(raw, media) : parseCommandPT(raw, media);
  }
  const cleanCommand = (raw, media) => parseCommand(raw, media).core;

  function durationId(n) {
    if (n <= 5) return '4s';
    if (n <= 7) return '6s';
    if (n <= 9) return '8s';
    return '10s+';
  }

  /* ---------- 1b. briefing em inglês: pistas para o detector de contexto ---------- */
  const EN_NEG = [
    [/\b(?:without|no)\s+(?:any\s+)?(?:people|humans?|persons?|crowds?|characters?)\b/g, 'sem pessoas'],
    [/\b(?:without|no)\s+(?:any\s+)?(?:animals?|pets?)\b/g, 'sem animais'],
        [/\b(?:without|no)\s+(?:any\s+)?(?:text|letters|words|captions?|writing)\b/g, 'sem texto'],
    [/\b(?:without|no)\s+(?:any\s+)?(?:candles?|torch(?:es)?|lanterns?|campfire|fireplace)\b/g, 'sem vela']
  ];
  const EN_HINTS = [
    [/\b(?:night|nighttime|midnight|moonlit|moon)\b/, 'noite'],
    [/\b(?:dawn|sunrise|daybreak)\b/, 'amanhecer'],
    [/\b(?:sunset|dusk|golden hour|late afternoon|evening)\b/, 'por do sol'],
    [/\b(?:morning|noon|midday|sunny|daytime)\b/, 'de dia'],
    [/\b(?:rain|rainy|raining|storm|drizzle|wet)\b/, 'chuva'],
    [/\b(?:snow|snowy|snowing|blizzard)\b/, 'neve'],
    [/\b(?:fog|foggy|mist|misty|haze)\b/, 'neblina'],
    [/\b(?:cloudy|overcast)\b/, 'nublado'],
    [/\bsummer\b/, 'verao'], [/\bwinter\b/, 'inverno'], [/\bautumn|in the fall\b/, 'outono'], [/\bspring\b/, 'primavera'],
    [/\bpark\b/, 'parque'], [/\bgarden\b/, 'jardim'], [/\b(?:forest|woods)\b/, 'floresta'], [/\bbeach\b/, 'praia'],
    [/\b(?:mountains?|peaks?)\b/, 'montanha'], [/\blake\b/, 'lago'], [/\briver\b/, 'rio'], [/\bdesert\b/, 'deserto'],
    [/\b(?:ocean|sea)\b/, 'mar'], [/\b(?:field|meadow|countryside|farm)\b/, 'campo'], [/\bvalley\b/, 'vale'], [/\bwaterfall\b/, 'cachoeira'],
    [/\b(?:landscape|scenery|horizon)\b/, 'paisagem'], [/\bsky\b/, 'ceu'],
    [/\b(?:street|city|urban|avenue|sidewalk|cobblestone|downtown|skyline)\b/, 'rua cidade urbano'],
    [/\b(?:market|building|buildings)\b/, 'mercado predio'],
    [/\b(?:studio|plain background|white background|seamless)\b/, 'estudio'],
    [/\b(?:room|living room|cafe|coffee shop|kitchen|bedroom|office|shop|store|restaurant|library|gym|bakery|lab|indoors?)\b/, 'sala'],
    [/\b(?:drone|aerial|flyover|bird's-eye|from above)\b/, 'drone'],
    [/\b(?:sleep|sleeping|asleep|napping|resting)\b/, 'dormindo'],
    [/\b(?:child|children|kid|kids|boy|girl|baby|toddler)\b/, 'crianca'],
    [/\b(?:dog|dogs|puppy|puppies)\b/, 'cachorro'], [/\b(?:cat|cats|kitten)\b/, 'gato'], [/\bbirds?\b/, 'passaro'], [/\bhorses?\b/, 'cavalo'],
    [/\b(?:rabbit|bunny)\b/, 'coelho'], [/\bfox\b/, 'raposa'], [/\blion\b/, 'leao'], [/\bwolf\b/, 'lobo'], [/\bbears?\b/, 'urso'],
    [/\bfish\b/, 'peixe'], [/\bbutterfl(?:y|ies)\b/, 'borboleta'], [/\bpenguins?\b/, 'pinguim'], [/\banimals?\b/, 'animal'],
    [/\bdachshund\b/, 'salsicha'], [/\bretriever\b/, 'golden'],
    [/\b(?:person|people|man|men|woman|women|barista|chef|athlete|doctor|teacher|family|dancer|artist|cyclist|astronaut|grandma|grandpa|musician|singer|soldier|warrior|princess|king|queen|monk|fisherman|farmer|waiter|cook|student|traveler|tourist|bride|groom|wizard|surfer|player|mother|father|friends?|firefighter|pilot|portrait|selfie|face)\b/, 'pessoa'],
    [/\b(?:logo|icon|brand|symbol|emblem|mascot)\b/, 'logo'],
    [/\b(?:product|bottle|perfume|packaging|cosmetics?|box|backpack|bag)\b/, 'produto'],
    [/\b(?:sneakers?|shoes?|jacket|t-shirt|dress)\b/, 'produto tenis'],
    [/\b(?:watch|phone|smartphone|laptop|headphones|tablet)\b/, 'produto relogio'],
    [/\b(?:lipstick)\b/, 'produto batom'],
    [/\b(?:food|coffee|espresso|dish|cake|pizza|burger|ice cream|fruit|dessert|drink|latte|cup|milk|bread|salad|sandwich|snack|chocolate)\b/, 'comida'],
    [/\b(?:technology|tech|cyber|cybersecurity|digital|data|shield|robot|futuristic|hacker|code|artificial intelligence)\b/, 'tecnologia'],
    [/\b(?:red|blue|green|yellow|orange|purple|pink|brown|gray|grey|silver|violet|turquoise|beige|amber|caramel|black|white)\b/, 'azul'],
    [/\b(?:black and white|monochrome|b&w)\b/, 'preto e branco'],
    [/\b(?:clay|claymation|plasticine)\b/, 'massinha'], [/\b(?:paper ?craft|paper cut|cut paper|origami|made of paper)\b/, 'papercraft'],
    [/\bpixel\b/, 'pixel'], [/\b(?:anime|manga)\b/, 'anime'], [/\bfelt\b/, 'feltro'], [/\blow[- ]?poly\b/, 'low poly'],
    [/\bisometric\b/, 'isometric'], [/\bwatercolou?r\b/, 'aquarela'], [/\bcomic\b/, 'quadrinho'], [/\bgraffiti\b/, 'grafite'],
    [/\bcyberpunk\b/, 'cyberpunk'], [/\b(?:chibi|kawaii)\b/, 'chibi'], [/\bcartoon\b/, 'cartoon'], [/\bsticker\b/, 'sticker'],
    [/\bsurreal\w*\b/, 'surreal'], [/\b(?:oil painting|acrylic|painting)\b/, 'pintura'], [/\b(?:3d|3-d|rendered)\b/, '3d'],
    [/\b(?:flat|vector)\b/, 'flat'], [/\b(?:illustration|drawing)\b/, 'ilustracao'], [/\b(?:retro|vintage|analog)\b/, 'retro'],
    [/\b(?:photorealistic|hyper-?realistic)\b/, 'fotorrealista'], [/\b(?:cinematic|film|movie)\b/, 'cinema'],
    // fontes de luz e peças gráficas (v3.1)
    [/\bovens?\b/, 'forno'], [/\bcandles?\b/, 'vela'], [/\b(?:campfire|bonfire)\b/, 'fogueira'], [/\bfireplace\b/, 'lareira'],
    [/\blanterns?\b/, 'lampiao'], [/\b(?:lamp|table lamp|bedside lamp)\b/, 'abajur'], [/\blighthouse\b/, 'farol'], [/\btorch(?:es)?\b/, 'tocha'],
    [/\bchandelier\b/, 'lustre'], [/\bembers?\b/, 'brasa'],
    [/\b(?:poster|flyer|leaflet|brochure|billboard)s?\b/, 'cartaz'], [/\binvitations?\b/, 'convite'], [/\bbanners?\b/, 'banner'],
    [/\b(?:chess|checkers|chessboard)\b/, 'xadrez'], [/\b(?:photo|photograph|photography)\b/, 'foto'],
    [/\b(?:glued|stuck|taped|pinned|hanging) on the wall\b|\bon the wall\b/, 'na parede']
  ];
  function enHints(text) {
    let s = fold(text).replace(/[’]/g, "'");
    const out = [];
    EN_NEG.forEach(([re, tok]) => { s = s.replace(re, () => { out.push(tok); return ' '; }); });
    EN_HINTS.forEach(([re, tok]) => { if (re.test(s)) out.push(tok); });
    return out.join(' ');
  }
  const withHints = (text) => (looksEnglish(text) ? text + ' ' + enHints(text) : text);

  /* ---------- 2. pistas de contexto ---------- */
  // trechos negados ("sem pessoas", "nenhum carro", "não há ninguém") não contam como presença
  const NEG_RE = /\b(?:sem|nenhum[ao]?s?|nao (?:ha|tem|existe|aparece|aparecem)|vazi[oa]s? de|livre de|ausencia de|nada de|evit\w+)\s+(?:(?:de|da|do|dos|das|um|uma|qualquer|nenhum[ao]?s?)\s+)*[\w'-]+(?:(?:\s*,\s*|\s+)(?:nem|ou)\s+(?:(?:de|da|do|um|uma)\s+)?[\w'-]+)*/g;

  /* ----- assunto principal: o «núcleo» do pedido (v3.1) -----
     Só o núcleo comanda textura, descrição, enquadramento, paleta e clima; elementos
     secundários (xícara num cartaz, caixa ao lado de uma bicicleta) ficam só no texto da ideia. */
  const PREP_SPLIT = /\s+(?:em|no|na|nos|nas|num|numa|de|do|da|dos|das|com|sobre|sob|para|ao|por|pelo|pela|usando|segurando|vestindo|in|on|at|of|with|for|wearing|holding|against|beside|near|under|over|next to|leaning|from)\s+/;
  const GENERIC_LEAD = /^(?:uma?\s+|uns\s+|umas\s+)?(?:foto|fotos|fotografia|imagem|imagens|desenho|ilustracao|cena|vista|video|pintura|render|picture|photo|image|drawing|illustration|scene)\s+(?:de|do|da|dos|das|of)\s+/;
  const CONTAINER_RE = /\b(?:caixas?|cestas?|cestos?|potes?|tigelas?|bandejas?|sacos?|sacolas?|pacotes?|vasos?|jarras?|buques?|ramos?|pilhas?|montes?|conjuntos?|grupos?|colecoes|colecao|pares?|fileiras?|porcoes|porcao|fatias?|pedacos?|copos?|tacas?|xicaras?|canecas?|panelas?|travessas?|box|boxes|basket|baskets|bowl|bowls|pile|stack|bunch|bouquet|plate|jar|pot)\b/;
  const R_COMIDA = /\b(comida|cafe|espresso|prato|bolo|pizza|hamburguer|sorvete|fruta\w*|sobremesa|bebida|latte|xicara|doce\w*|leite|pao|salada|sanduiche|lanche|chocolate)\b/;
  const R_COMIDA_EN = /\b(?:fruits?|coffee|espresso|food|cake|pizza|burger|dessert|drink|latte|bread|salad|sandwich|chocolate)\b/;
  const R_PRODUTO = /\b(produto\w*|frasco\w*|embalagem|embalagens|perfume\w*|garrafa\w*|tenis|sapato\w*|relogio\w*|celular|smartphone|notebook|fone\w*|bolsa\w*|cosmetic\w*|batom|caixa|lata|mochila\w*|camiseta\w*|jaqueta\w*|tablet)\b/;
  const R_FIGURA = /\b(princesa|rei|rainha|monge|soldado\w*|guerreir\w*|noiv[oa]\w*|bruxo|mago)\b/;
  const R_PESSOA = /\b(pessoa\w*|homem|homens|mulher\w*|barista|jovens?|idos[oa]\w*|casal|garot[oa]s?|rapaz|moca|chef|atleta|medic[oa]|professor\w*|familia\w*|dancarin\w*|artista|motociclista|ciclista|senhora\w*|senhor\w*|astronauta\w*|vov[oa]|avo|avos|bailarin\w*|cantor\w*|musico\w*|pescador\w*|fazendeir\w*|garcom|cozinheir\w*|vendedor\w*|estudante\w*|aluno\w*|viajante\w*|turista\w*|surfista\w*|jogador\w*|mae|pai|irmao|irma|amigos?|amigas?|policial|bombeiro\w*|pilot[oa]\w*|padeir[oa]\w*|escritor\w*|leitor\w*|pintor\w*|agricultor\w*|carteir[oa]\w*|enfermeir[oa]\w*|dentista\w*|advogad[oa]\w*|engenheir[oa]\w*|cientista\w*|arquitet[oa]\w*|motorista\w*|marinheiro\w*|ferreiro\w*|costureir[oa]\w*|barbeiro\w*|jardineiro\w*)\b/;
  const R_ANIMAL = /\b(cachorr\w*|cao|caes|cadela|filhotes?|gat[oa]s?|passaro\w*|cavalo\w*|animal|animais|coelho\w*|raposa|leao|lobo|urso\w*|golden|salsicha|peixe\w*|borboleta\w*|pinguim\w*)\b/;
  const R_CRIANCA = /\b(crianc\w*|menin[oa]s?|bebe\w*)\b/;
  const R_LOGO = /\b(logo\w*|icone\w*|marca|simbolo|identidade visual|emblema|mascote)\b/;
  const R_TEC = /\b(ciberseguranc\w*|tecnolog\w*|digital|dados|escudo digital|robo\w*|futurist\w*|hacker|codigo|inteligencia artificial)\b/;
  const R_PAIS = /\b(paisagem|montanh\w*|vale|floresta|praia|lago|cachoeira|horizonte|deserto|campo|serra|picos?|sobrevoo)\b/;
  const R_CIDADE = /\b(cidade|rua|ruas|predio\w*|arquitetura|casa|vila|maquete|skyline|avenida)\b/;
  // objetos concretos que podem ser o assunto de um pedido
  const R_OBJ = /\b(cabins?|cottages?|houses?|huts?|tents?|benches|bench|louca|porcelana|tatuagem|tatuagens|tattoo|estante\w*|quadro\w*|caneca\w*|copo|copos|armario\w*|prateleira\w*|mala|malas|chapeu\w*|vitrine\w*|fachada\w*|mapa\w*|toalha\w*|guarda-sol|shelf|bookshelf|mugs?|suitcase|wardrobe|hats?|bicycles?|bikes?|cars?|boats?|ships?|chairs?|sofas?|beds?|bedrooms?|bicicleta\w*|moto|motos|carro\w*|barco\w*|navio\w*|aviao|avioes|trem|trens|nave\w*|castelo\w*|ponte\w*|cadeira\w*|sofa\w*|cama|camas|janela\w*|porta|portas|livro\w*|guitarra\w*|violao|piano|violino|bola|bolas|balao|baloes|bandeira\w*|guarda-chuva\w*|tabuleiro\w*|estatua\w*|bonec[oa]\w*|brinquedo\w*|escultura\w*|moinho\w*|farol|tenda\w*|barraca\w*|trator\w*|patinete|skate|helicoptero\w*|foguete\w*|quarto\w*|cozinha|escritorio|banheiro|mesa|mesas|lampada\w*|abajur|vela|velas|tijolo\w*|escada\w*|cabana\w*|torre|torres|templo\w*|igreja\w*)\b/;
  const R_PECA = /\b(cartaz|cartazes|poster\w*|convite\w*|panfleto\w*|flyer\w*|banner\w*|folheto\w*|cardapio\w*|certificado\w*|ingresso\w*|cartao de (?:visita|aniversario|natal)|save the date|brochure|leaflet|invitation\w*|billboard|cartaocomemorativo)\b/;
  // peça fotografada (cartaz colado no muro, «foto de um cartaz») continua sendo foto
  const R_PECA_FOTO = /\b(?:foto|fotos|fotografia|fotografica|fotorreal\w*|photo|photograph\w*|colad[oa]s?|pendurad[oa]s?|afixad[oa]s?|preso|presa|fixad[oa]s?|grudad[oa]s?|pregad[oa]s?|stuck|glued|hanging|taped|pinned|nailed)\b|\b(?:na|no|nas|nos|numa|num|em uma|em um|sobre a|sobre o|pela|pelo) (?:parede|muro|poste|vitrine|porta|janela|rua|ruas|banca|mural|quadro)\b|\bon (?:the|a) (?:wall|street|pole|door)\b|\bin (?:the|a) window\b/;
  const R_JOGO = /\b(xadrez|damas|baralho|tabuleiro|truco|poker|cartas|chess|checkers)\b/;
  const R_JOGO_PECA = /\b(rei|rainha|dama|valete|bispo|cavalo|cavalos|peao|peoes|torre|torres|coringa|king|queen|knight|bishop|pawn|rook)\b/g;
  // «rosa chocolate», «tom de café», «cor de bebê»: nome de cor, não comida nem criança
  const COLOR_HEAD = '(?:cor|cores|tom|tons|tonalidade|tonalidades|vermelh\\w+|azul|azuis|verde\\w*|amarel\\w+|laranja\\w*|roxo\\w*|rosa|preto\\w*|branco\\w*|cinza\\w*|marrom|dourad\\w+|prateado\\w*|violeta|turquesa|bege)';
  const COLOR_NOUN_RE = new RegExp('\\b(' + COLOR_HEAD + ')(\\s+(?:(?:de|do|da)\\s+)?)(chocolate|cafe|leite|bebe|creme|caramelo|mel|pao|doce|baunilha|morango|cereja|uva|vinho|menta|limao|abobora|ferrugem)\\b', 'g');
  // fontes de luz citadas no pedido
  const FONTES = [
    ['forno', /\bfornos?\b/], ['vela', /\bvelas?\b/], ['fogueira', /\bfogueir\w+\b/], ['lareira', /\blareir\w+\b/],
    ['lampiao', /\b(?:lampia\w+|lamparin\w+)\b/], ['lanterna', /\blanterna\w*\b/], ['tocha', /\btocha\w*\b/],
    ['abajur', /\b(?:abajur\w*|luminaria\w*)\b/], ['lustre', /\b(?:lustre\w*|candelabro\w*)\b/],
    ['farol', /\b(?:farol|farois|faroes)\b/], ['brasa', /\b(?:brasas?|braseiro\w*)\b/]
  ];
  const VELA_BARCO = /\b(barco\w*|veleiro\w*|iate\w*|navegar|navegando|regata\w*|catamara\w*|velej\w*|navio\w*|saveiro\w*)\b/;
  const FAROL_VEICULO = /\b(carro\w*|moto|motos|caminhao|caminhoes|bicicleta\w*|onibus|automovel|veiculo\w*|trem|trens)\b/;

  // ----- rodada R1 da v3.1 -----
  // aparelho de micro-ondas não é forno de luz nem praia («micro-ondas» casava com «ondas»)
  const MICRO_RE = /\b(?:forno\s+(?:de\s+)?)?micro\s*-?\s*ondas?\b|\bmicrowave(?:\s+oven)?\b/g;
  const CARTAO_RE = /\b(?:cartao|cartoes)\s+(?:de|do|da|para)\s+(?=natal|aniversario|pascoa|agradecimento|boas festas|felicitacoes|ano novo|dia das? (?:maes?|pais?|namorados)|parabens|casamento|obrigado)|\b(?:christmas|birthday|greeting|thank you|easter|holiday|wedding|valentine'?s?|new year)\s+cards?\b/g;
  const detClean = (s) => s.replace(MICRO_RE, ' eletrodomestico ').replace(CARTAO_RE, (m) => ' cartaocomemorativo ' + (/\bcards?\b/.test(m) ? m.replace(/\s*cards?$/, '') : '') + ' ');
  // conteúdo de um objeto (estampa, desenho, mapa, quadro, livro sobre…) não define cena, textura nem clima
  const CE = '(?=\\s+(?:em|no|na|nos|nas|num|numa|sobre|sob|para|ao|por|pelo|pela|com|e|in|on|at|with|for|and)\\s|\\s*[,.;:]|\\s*$)';
  const CX = '(?:uma?\\s+|an?\\s+|the\\s+|o\\s+|a\\s+|os\\s+|as\\s+)?[a-z0-9-]+(?:\\s+(?!(?:em|no|na|nos|nas|num|numa|sobre|sob|para|ao|por|pelo|pela|com|e|in|on|at|with|for|and)\\s)[a-z0-9-]+){0,3}?' + CE;
  const CONTENT_RES = [
    new RegExp('\\b(?:com|tendo|having|with|featuring|exibindo|mostrando|estampad[oa]s?\\s+com)\\s+(?:uma?\\s+|an?\\s+)?(desenhos?|estampas?|mapas?|fotos?|fotografias?|imagens?|pinturas?|ilustracoes|ilustracao|gravuras?|quadros?|adesivos?|bordados?|prints?|tatuagem|tatuagens|silhuetas?|padroes|padrao|logos?|drawings?|patterns?|pictures?|maps?|photos?|images?|paintings?|illustrations?|stickers?|embroider(?:y|ies)|tattoos?|portraits?|graphics?|designs?)\\s+(?:de|do|da|dos|das|of)\\s+' + CX, 'g'),
    new RegExp('\\b(quadros?|molduras?|porta-retratos?|mapas?|maps?|framed pictures?|picture frames?|framed prints?)(?:\\s+(?:antig[oa]s?|velh[oa]s?|grande|pequen[oa]|colorid[oa]|rustic[oa]|old|vintage|ancient|large|small|antique))?\\s+(?:de|do|da|dos|das|of)\\s+' + CX, 'g'),
    new RegExp('\\b(livros?|revistas?|documentarios?|filmes?|aulas?|cursos?|manuais?|guias?|books?|magazines?|documentar(?:y|ies)|movies?|films?|guides?)\\s+(?:sobre|about)\\s+' + CX, 'g'),
    new RegExp('\\b(cadeiras?|toalhas?|guarda-sois?|sombrinhas?|bolas?|barracas?|mochilas?|chinelos?|sandalias?|chairs?|towels?|umbrellas?)\\s+(?:de|do|da|of)\\s+(?:praia|campo|montanha|piscina|cidade|camping|beach|mountain|pool)\\b', 'g')
  ];
  // «X estampado/desenhado/bordado/pintado», «tatuagem de X»: conteúdo do objeto; prato decorado não é comida
  const CONTENT_POST = /\b(?:com|with)\s+(?:uma?\s+|an?\s+)?(?:[a-z0-9-]+\s+){1,3}?(?:estampad|desenhad|bordad|pintad|gravad|tatuad|printed|embroidered|drawn|painted|stamped)[oa]?s?\b/g;
  const TATU_RE = new RegExp('\\b(tatuagem|tatuagens|tattoos?)\\s+(?:de|do|da|dos|das|of)\\s+' + CX, 'g');
  const LOUCA_RE = /\b(?:pratos?|tigelas?|travessas?|pires|plates?|bowls?|dishes)\s+(?:com|with)\s+(?:uma?\s+|an?\s+)?(?:desenhos?|estampas?|pinturas?|ilustracoes|ilustracao|drawings?|patterns?|prints?|designs?|paintings?)(?:\s+(?:de|do|da|dos|das|of)\s+(?:uma?\s+|an?\s+|the\s+|o\s+|a\s+)?[a-z0-9-]+(?:\s+(?!(?:em|no|na|nos|nas|num|numa|sobre|sob|para|ao|por|pelo|pela|com|e|in|on|at|with|for|and)\s)[a-z0-9-]+){0,2}?(?=\s+(?:em|no|na|nos|nas|num|numa|sobre|sob|para|ao|por|pelo|pela|com|e|in|on|at|with|for|and)\s|\s*[,.;:]|\s*$))?\b/g;
  const stripContent = (s) => {
    let o = s.replace(LOUCA_RE, ' louca decorada ').replace(TATU_RE, (m, a) => a).replace(CONTENT_POST, ' ');
    CONTENT_RES.forEach((re, i) => { o = o.replace(re, (m, a) => (i === 0 ? ' com ' + a : a)); });
    return o;
  };
  // fonte de luz apagada, desligada ou vazia não ilumina; cada fonte é avaliada em separado
  const FONTE_ALIAS = {
    forno: 'fornos?|ovens?', vela: 'velas?|candles?', fogueira: 'fogueir\\w+|campfires?|bonfires?', lareira: 'lareir\\w+|fireplaces?',
    lampiao: 'lampia\\w+|lamparin\\w+|lanterns?', lanterna: 'lanterna\\w*|lanterns?|flashlights?', tocha: 'tocha\\w*|torch(?:es)?',
    abajur: 'abajur\\w*|luminaria\\w*|lamps?|lampshades?', lustre: 'lustre\\w*|candelabro\\w*|chandeliers?', farol: 'farol|farois|faroes|lighthouses?|headlights?',
    brasa: 'brasas?|braseiro\\w*|embers?'
  };
  const FONTE_ALL = Object.keys(FONTE_ALIAS).map((k) => FONTE_ALIAS[k]).join('|');
  const UNLIT = 'apagad[oa]s?|desligad[oa]s?|extint[oa]s?|queimad[oa]s?|fri[oa]s?|vazi[oa]s?|quebrad[oa]s?|unlit|off|extinguished|nao acesa?s?|nao esta acesa?|sem acender|sem pilha|sem energia|sem luz|turned off|switched off|shut off|burnt out|burned out|blown out|cold|empty|dead|sem fogo|sem chama|sem chamas|desativad[oa]s?|inativ[oa]s?|inoperante|(?:acabou|acabaram|acabam) de se apagar|se apagou|se apagaram|se apagar|not lit|not burning|not on|without (?:a )?(?:fire|flames?)|out of (?:fuel|battery)|deactivated|inactive|disabled|switched-off|turned-off';
  const MID = '(?:,?\\s+(?!(?:e|uma?|com|and|a|an|the|ou|mas|but|with|que|em|no|na)\\b|(?:' + FONTE_ALL + ')\\b)[a-z-]+){0,3}';
  const fonteApagada = (id, raw) => {
    const A = FONTE_ALIAS[id];
    if (!A) return false;
    const after = new RegExp('\\b(?:' + A + ')\\b' + MID + '(?:\\s+(?:que|that|which))?,?\\s+(?:ainda\\s+|ja\\s+|is\\s+|are\\s+|was\\s+|has been\\s+|have been\\s+|esta\\s+|estao\\s+|foi\\s+|ficou\\s+)?(?:' + UNLIT + ')\\b');
    const before = new RegExp('\\b(?:unlit|extinguished|apagad[oa]s?|desligad[oa]s?|nenhum[a]?|cold|dead|empty|broken|quebrad[oa]s?|burnt[- ]out|burned[- ]out|desativad[oa]s?|inativ[oa]s?|deactivated|inactive|disabled)\\s+(?:[a-z-]+\\s+)?(?:' + A + ')\\b');
    return after.test(raw) || before.test(raw);
  };
  // tema da peça gráfica: clima e luz acompanham o tema, nunca o contradizem
  const TEMAS = [
    ['terror', /\b(terror|horror|assombrad\w*|sombri[oa]s?|macabr\w*|halloween|suspense|assustador\w*|fantasma\w*|sinistr\w*|creepy|scary|spooky|haunted|thriller|noir)\b/],
    ['natal', /\b(natal|natalin\w*|christmas|papai noel|xmas)\b/],
    ['junina', /\b(festa junina|sao joao|arraial|quadrilha|junina|junino)\b/],
    ['infantil', /\b(infantil|infantis|kids?|children|para crianc\w+)\b/],
    ['luxo', /\b(luxo|luxuos\w*|premium|elegante\w*|sofisticad\w*|joalheria|gala|luxury|elegant)\b/]
  ];
  // frases entre aspas: duplas, curvas, «», e simples (sem confundir com apóstrofo de «d'água» e «D'Arc»)
  function quoteSpans(s) {
    const spans = [];
    const dre = /"([^"\n]{1,120})"|\u201c([^\u201d\n]{1,120})\u201d|\u00ab([^\u00bb\n]{1,120})\u00bb/g;
    let m;
    while ((m = dre.exec(s))) spans.push({ start: m.index, end: m.index + m[0].length, text: (m[1] || m[2] || m[3] || '').trim(), single: false });
    const sre = /(^|[\s(\[:,])(['\u2018])([^\n]{1,120}?\S)['\u2019](?=$|[\s.,;:!?)\]])/g;
    while ((m = sre.exec(s))) {
      const start = m.index + m[1].length, end = m.index + m[0].length;
      if (spans.some((x) => start < x.end && end > x.start)) continue;
      spans.push({ start, end, text: m[3].trim(), single: true });
      sre.lastIndex = end - 1;
    }
    return spans.filter((x) => x.text).sort((a, b) => a.start - b.start);
  }

  function detectContext(text0, core) {
    let t0 = fold(text0);
    if (R_JOGO.test(t0)) t0 = t0.replace(R_JOGO_PECA, ' ');
    t0 = stripContent(detClean(t0));
    const text = withHints(t0);
    const f0 = fold(text);
    const negs = [];
    let f = f0.replace(NEG_RE, (m) => { negs.push(m); return ' '; });
    const nt = negs.join(' ');
    const ctx = {};
    // nomes de cor que parecem comida/criança («rosa chocolate») e peças de jogo («rei de xadrez»)
    let corNome = false;
    f = f.replace(COLOR_NOUN_RE, (m, a, b) => { corNome = true; return a + ' '; });
    const jogo = R_JOGO.test(f);
    if (jogo) f = f.replace(R_JOGO_PECA, ' ');
    // núcleo: texto sem negações, sem «foto de», até a primeira preposição; recipientes («caixa de frutas») levam o conteúdo
    const enHeadHints = (s) => (looksEnglish(core || text0) ? s + ' ' + enHints(s) : s);
    let hsrc = stripContent(detClean(fold(core || text))).replace(NEG_RE, ' ').replace(COLOR_NOUN_RE, (m, a) => a + ' ').replace(GENERIC_LEAD, '');
    if (jogo) hsrc = hsrc.replace(R_JOGO_PECA, ' ');
    let head = hsrc.split(PREP_SPLIT)[0];
    let contents = '';
    if (CONTAINER_RE.test(head)) {
      const rest = hsrc.slice(head.length);
      const m = /^\s+(?:de|do|da|dos|das|of)\s+(.+?)(?=\s+(?:em|no|na|nos|nas|num|numa|de|do|da|dos|das|com|sobre|sob|para|ao|por|pelo|pela|in|on|at|of|with|for)\s+|$)/.exec(rest);
      if (m) contents = m[1];
    }
    head = enHeadHints(head);
    contents = contents ? enHeadHints(contents) : '';
    const contCat = !!contents && (R_COMIDA.test(contents) || R_COMIDA_EN.test(contents) || R_PESSOA.test(contents) || R_ANIMAL.test(contents) || /\b(?:flor\w*|planta\w*|folha\w*|livro\w*|brinquedo\w*)\b/.test(contents));
    const headFull = head + ' ' + contents;
    // quando o conteúdo tem categoria própria, o recipiente não vira «produto»
    const headProd = contCat ? headFull.replace(CONTAINER_RE, ' ') : headFull;
    const t = (re) => re.test(f);
    const hz = (re) => re.test(headFull);
    const pecaHit = hz(R_PECA);
    ctx.peca = pecaHit && !R_PECA_FOTO.test(f);
    ctx.pecaFoto = pecaHit && !ctx.peca;
    const headKnown = hz(R_COMIDA) || R_COMIDA_EN.test(headFull) || R_PRODUTO.test(headProd) || hz(R_PESSOA) || hz(R_FIGURA)
      || hz(R_ANIMAL) || hz(R_CRIANCA) || hz(R_LOGO) || hz(R_TEC) || hz(R_PAIS) || hz(R_CIDADE) || hz(R_OBJ) || hz(/\b(retrato|selfie|rosto|headshot)\b/);
    ctx.headKnown = headKnown;
    ctx.paisagemNucleo = !headKnown || hz(R_PAIS) || hz(/\b(vista|panorama|cenario|paisagem)\b/);
    ctx.noite = t(/\b(noite|noturn\w*|madrugada|luar|lua cheia)\b/);
    ctx.amanhecer = t(/\b(amanhecer|nascer do sol|aurora|alvorada)\b/);
    ctx.tarde = t(/\b(fim de tarde|por do sol|entardecer|hora dourada|crepusculo)\b/);
    ctx.dia = t(/\b(meio[- ]dia|manha|de dia|ensolarad\w+)\b/);
    ctx.periodo = ctx.noite ? 'noite' : ctx.amanhecer ? 'amanhecer' : ctx.tarde ? 'tarde' : ctx.dia ? 'dia' : null;
    ctx.chuva = t(/\b(chuva|chuvos\w*|chovendo|molhad\w+|tempestade|garoa|temporal)\b/);
    ctx.neve = t(/\b(neve|nevando|nevasca|nevad\w+)\b/);
    ctx.neblina = t(/\b(neblina|nevoa|nevoeiro|bruma)\b/);
    ctx.nublado = t(/\bnublad\w+\b/);
    ctx.estacao = t(/\bverao\b/) ? 'verao' : t(/\binverno\b/) ? 'inverno' : t(/\boutono\b/) ? 'outono' : t(/\bprimavera\b/) ? 'primavera' : null;
    const natural = t(/\b(parque|jardim|praca|floresta|bosque|campo|fazenda|praia|montanh\w*|lago|rio|cachoeira|trilha|deserto|savana|mar|oceano|serra|vale|picos?|paisagem|litoral)\b/);
    const urbano = t(/\b(rua|ruas|cidade|urban\w*|asfalto|predio\w*|avenida|calcada|metropole|paralelepipedo\w*|skyline|mercado|feira)\b/);
    const estudio = t(/\b(estudio|fundo liso|fundo branco|fundo neutro|fundo preto|fundo infinito)\b/);
    const interno = t(/\b(sala|cafeteria|cozinha|quarto|escritorio|interno|pet shop|loja|restaurante|biblioteca|consultorio|banheiro|academia|oficina|laboratorio|padaria)\b/);
    ctx.ambiente = estudio ? 'estudio' : interno ? 'interno' : natural ? 'natural' : urbano ? 'urbano' : null;
    if (ctx.ambiente === 'interno' && /\b(fachada\w*|vitrine\w*|exterior|letreiro\w*)\b/.test(head)) ctx.ambiente = 'urbano';
    ctx.praia = t(/\b(praia|mar|oceano|litoral|ondas?|areia)\b/);
    ctx.aereo = t(/\b(drone|sobrevoo|aere\w+|vista de cima)\b/);
    ctx.repouso = t(/\b(dorm\w+|descans\w+|cochil\w+|deitad\w+|sesta|ronc\w+)\b/);
    ctx.crianca = t(R_CRIANCA);
    ctx.animal = t(R_ANIMAL);
    // personagens («rei», «noiva») só contam como pessoa quando estão no núcleo do pedido
    const figura = hz(R_FIGURA) || (t(R_FIGURA) && !headKnown);
    ctx.pessoa = t(R_PESSOA) || figura
      || (t(/\b(retrato|selfie|rosto|headshot)\b/) && !ctx.animal);
    ctx.humans = ctx.crianca || ctx.pessoa;
    ctx.logo = t(R_LOGO);
    ctx.produto = t(R_PRODUTO);
    ctx.produtoTipo = t(/\b(tenis|sapato\w*|bota\w*|sandalia\w*|bolsa\w*|mochila\w*|camiseta\w*|roupa\w*|jaqueta\w*|vestido\w*)\b/) ? 'calcado'
      : t(/\b(relogio\w*|celular|smartphone|notebook|fone\w*|tablet)\b/) ? 'eletronico'
        : t(/\b(batom|cosmetic\w*|creme)\b/) ? 'cosmetico'
          : t(/\b(frasco\w*|perfume\w*|garrafa\w*|vidro)\b/) ? 'vidro' : null;
    ctx.cidade = t(R_CIDADE);
    // «céu» isolado não faz paisagem quando a cena é urbana
    const ceuOk = !(ctx.cidade || ctx.ambiente === 'urbano');
    ctx.paisagem = t(R_PAIS) || (ceuOk && t(/\bceu\b/));
    const comidaAny = t(R_COMIDA);
    const comidaHead = hz(R_COMIDA) || R_COMIDA_EN.test(headFull);
    ctx.tecnologia = t(R_TEC);
    ctx.cores = corNome || t(/(#[0-9a-f]{3,8}\b|\b(vermelh\w+|azul|azuis|azulad\w+|verde\w*|amarel\w+|laranja\w*|roxo\w*|rosa|preto\w*|branco\w*|cinza\w*|marrom|dourad\w+|prateado\w*|violeta|turquesa|bege|caramelo|ambar)\b)/);
    // presença no texto (usada em «evitar»), antes de qualquer filtro de foco
    ctx.has = { humans: ctx.humans, animal: ctx.animal };
    // foco: com núcleo reconhecido, produto e comida secundários não comandam a cena
    if (headKnown) {
      ctx.produto = ctx.produto && R_PRODUTO.test(headProd);
      ctx.comida = comidaAny && comidaHead;
    } else {
      ctx.comida = comidaAny && !(ctx.humans || ctx.animal || ctx.logo || ctx.produto);
    }
    if (!ctx.produto) ctx.produtoTipo = null;
    // peça gráfica (cartaz, convite…): o assunto é a peça; o que ela cita fica só na ideia
    if (ctx.peca) {
      ctx.humans = ctx.crianca = ctx.pessoa = ctx.animal = ctx.produto = ctx.comida = ctx.paisagem = ctx.cidade = false;
      ctx.produtoTipo = null;
      ctx.praia = false;
      ctx.ambiente = null;
    }
    if (ctx.logo && ctx.ambiente !== 'estudio') ctx.ambiente = null;
    // fontes de luz citadas (forno, velas, fogueira…); não inventa fonte que o texto não cita
    const fontes = [];
    FONTES.forEach(([id, re]) => {
      const m = re.exec(f);
      if (!m) return;
      if (id === 'vela' && VELA_BARCO.test(f)) return;
      if (fonteApagada(id, t0)) return;
      let key = id;
      if (id === 'farol' && FAROL_VEICULO.test(f)) key = 'farol-carro';
      fontes.push({ id: key, pos: m.index, plural: /s$/.test(m[0]) && id !== 'brasa' });
    });
    fontes.sort((a, b) => a.pos - b.pos);
    ctx.fontes = fontes.slice(0, 2);
    ctx.noiteLabel = /\bmadrugada\b/.test(f) ? 'madrugada' : 'noite';
    const temaSrc = fold(core || text0);
    const tms = TEMAS.filter((x) => x[1].test(temaSrc)).map((x) => x[0]);
    // temas opostos («terror infantil», «terror de natal») anulam o clima: fica neutro
    ctx.tema = tms.length > 1 && tms.includes('terror') ? null : (tms[0] || null);
    // assunto principal: logo > peça > pessoa > animal > produto > comida > tecnologia > paisagem > cidade
    ctx.main = ctx.logo ? 'logo' : ctx.peca ? 'peca' : ctx.humans ? 'humano' : ctx.animal ? 'animal' : ctx.produto ? 'produto'
      : ctx.comida ? 'comida' : ctx.tecnologia ? 'tecnologia' : ctx.paisagem ? 'paisagem' : ctx.cidade ? 'cidade' : null;
    ctx.neg = {
      humans: /\b(pessoa\w*|gente|ninguem|human\w*|crianc\w*|homem|mulher)\b/.test(nt) || /\bvazi[oa]s?\b/.test(f),
      animal: /\b(animal|animais|cachorr\w*|gat[oa]s?|passaro\w*)\b/.test(nt),
      texto: /\b(texto|textos|letras?|palavras?|escrita|legenda\w*)\b/.test(nt)
    };
    ctx.mono = /\b(preto e branco|monocrom\w*|p&b)\b/.test(f);
    ctx.literal = { tarde: ctx.tarde, amanhecer: ctx.amanhecer, noite: ctx.noite };
    return ctx;
  }

  /* ---------- 4. estilo (Livre = inferência) ---------- */
  function inferStyle(f0, ctx, media) {
    const f = f0;
    const t = (re) => re.test(f);
    if (t(/\b(logo\w*|icone\w*|simbolo|emblema)\b/)) return 'logo';
    if (t(/massinha|claymation|argila/)) return 'claymation';
    if (t(/papercraft|papel recortado|feito de papel|feita de papel|feitos de papel|feitas de papel|origami|dobradura/)) return 'papercraft';
    if (t(/pixel/)) return 'pixel';
    if (t(/\banime\b|\bmanga\b/)) return 'anime';
    if (t(/feltro/)) return 'feltro';
    if (t(/low ?poly/)) return 'low-poly';
    if (t(/isometric/)) return 'isometrico';
    if (t(/aquarela/)) return 'aquarela';
    if (t(/quadrinho|\bhq\b|comic/)) return 'quadrinhos';
    if (t(/grafite|graffiti|spray/)) return 'grafite';
    if (t(/cyberpunk/)) return 'cyberpunk';
    if (t(/chibi|kawaii/)) return 'chibi';
    if (t(/cartoon|desenho animado/)) return 'cartoon';
    if (t(/sticker|adesivo/)) return 'sticker';
    if (t(/surreal/)) return 'surrealista';
    if (t(/oleo|acrilic|\bpintura\b/)) return 'pintura';
    if (t(/\b3d\b|renderiza/)) return '3d-animacao';
    if (t(/flat|vetorial/)) return 'flat';
    if (t(/\bilustra\w*|\bdesenho\b/)) return 'ilustracao';
    if (ctx.peca) return 'design-grafico';
    if (t(/retro|vintage|analogic/)) return 'retro';
    if (t(/fotorrealis|hiper-?realis/)) return 'fotorrealista';
    if (ctx.pecaFoto) return 'fotografia';
    if (ctx.tecnologia || t(/cinema|filme|cinematograf/)) return 'cinematografico';
    if (media === 'video' && (ctx.noite || ctx.chuva || ctx.paisagem || t(/drone|sobrevoo|aere/))) return 'cinematografico';
    if (ctx.humans || ctx.animal || ctx.comida || ctx.produto || ctx.paisagem || ctx.cidade) return 'fotografia';
    return null;
  }

  function resolveStyle(p, f, ctx) {
    if (p.style && p.style !== 'livre' && styleIndex[p.style]) return { st: styleIndex[p.style], inferred: false };
    const id = inferStyle(f, ctx, p.media);
    return id ? { st: styleIndex[id], inferred: true } : { st: D.livreStyle, inferred: true };
  }

  /* ---------- 3. enriquecimento (cada trecho já sai no idioma da composição) ---------- */
  function texturas(ctx) {
    const t = [];
    if (ctx.humans) t.push(T('pele', 'skin'), T('tecido', 'fabric'));
    if (ctx.ambiente === 'natural') t.push(ctx.praia ? T('areia', 'sand') : ctx.estacao === 'verao' ? T('grama', 'grass') : T('vegetação', 'vegetation'));
    if (ctx.animal) t.push(T('pelo', 'fur'));
    if (ctx.produto) {
      if (ctx.produtoTipo === 'calcado') t.push(T('couro', 'leather'), T('costuras', 'stitching'));
      else if (ctx.produtoTipo === 'eletronico') t.push(T('metal e vidro', 'metal and glass'));
      else if (ctx.produtoTipo === 'cosmetico') t.push(T('superfícies acetinadas', 'satin surfaces'));
      else if (ctx.produtoTipo === 'vidro') t.push(T('vidro e metal', 'glass and metal'));
      else t.push(T('acabamento do material', 'material finish'));
    }
    if (ctx.comida) t.push(T('alimentos', 'food'));
    if (ctx.chuva) t.push(T('superfícies molhadas', 'wet surfaces'));
    return uniq(t).slice(0, 4);
  }

  function subjectClause(ctx) {
    const rest = ctx.repouso;
    let hum = '';
    if (ctx.crianca) {
      hum = rest ? T('com expressão serena, gestos tranquilos e roupas casuais', 'with a serene expression, calm gestures and casual clothes')
        : T('com sorriso espontâneo, gestos cheios de energia e roupas casuais' + (ctx.mono ? '' : ' coloridas'),
          'with a spontaneous smile, energetic gestures and ' + (ctx.mono ? 'casual clothes' : 'colorful casual clothes'));
    } else if (ctx.pessoa) {
      hum = rest ? T('com expressão serena e postura relaxada', 'with a serene expression and a relaxed posture')
        : T('com expressão natural, postura espontânea e roupas de caimento realista', 'with a natural expression, a spontaneous posture and realistically fitted clothes');
    }
    const ani = ctx.animal
      ? (rest ? T('com pelagem detalhada, expressão serena e postura relaxada', 'with detailed fur, a serene expression and a relaxed posture')
        : T('com pelagem detalhada, olhar vivo e postura expressiva', 'with detailed fur, lively eyes and an expressive posture')) : '';
    if (ctx.main === 'logo') return T('com traços limpos, formas bem definidas e leitura imediata do símbolo', 'with clean lines, well-defined shapes and an immediately readable symbol');
    const others = [];
    if (ctx.produto) others.push(T('com superfícies nítidas, reflexos controlados e acabamento de material bem definido', 'with crisp surfaces, controlled reflections and a well-defined material finish'));
    if (ctx.comida) others.push(T('com aparência fresca e apetitosa, texturas convidativas e detalhes bem definidos', 'with a fresh, appetizing look, inviting textures and well-defined details'));
    if (ctx.tecnologia) others.push(T('com elementos digitais luminosos e detalhes tecnológicos refinados', 'with luminous digital elements and refined technological details'));
    if (ctx.main === 'paisagem' && ctx.paisagemNucleo) others.push(T('com camadas de profundidade, linhas naturais do relevo e horizonte bem resolvido', 'with layers of depth, natural lines of relief and a well-resolved horizon'));
    if (ctx.main === 'cidade' && ctx.ambiente !== 'urbano') others.push(T('com fachadas e pontos de luz organizados em perspectiva', 'with facades and points of light organized in perspective'));
    if (hum && ani) return hum + T(', e o animal ', ', and the animal ') + ani;
    if (hum) return hum;
    if (ani) return ani;
    return others.slice(0, 2).join(', ');
  }

  function settingClause(ctx) {
    const bits = [];
    const veg = ctx.mono ? {
      verao: T('vegetação cheia e céu aberto', 'full vegetation and an open sky'),
      inverno: T('vegetação seca e ar gelado', 'dry vegetation and cold air'),
      outono: T('folhas espalhadas pelo chão', 'leaves scattered on the ground'),
      primavera: T('flores e brotos em meio à vegetação', 'flowers and buds among the vegetation')
    } : {
      verao: T('grama verde, folhagem cheia e céu aberto', 'green grass, lush foliage and an open sky'),
      inverno: T('vegetação seca, tons frios e ar gelado', 'dry vegetation, cold tones and icy air'),
      outono: T('folhas em tons de âmbar e ocre espalhadas pelo chão', 'leaves in amber and ochre tones scattered on the ground'),
      primavera: T('flores e brotos coloridos em meio à vegetação', 'colorful flowers and buds among the vegetation')
    };
    if (ctx.ambiente === 'natural') {
      if (ctx.praia) bits.push(T('em um cenário de praia com areia clara, mar ao fundo, céu aberto e boa profundidade de campo', 'in a beach setting with light sand, the sea in the background, an open sky and good depth of field'));
      else bits.push(T('em um cenário ao ar livre com ', 'in an outdoor setting with ') + (veg[ctx.estacao] || T('vegetação em camadas', 'layered vegetation')) + T(', fundo levemente desfocado e boa profundidade de campo', ', a softly blurred background and good depth of field'));
    } else if (ctx.ambiente === 'urbano') {
      bits.push(T('em um cenário urbano com fachadas, calçadas e pontos de luz que criam profundidade em perspectiva', 'in an urban setting with facades, sidewalks and points of light that create depth in perspective'));
    } else if (ctx.ambiente === 'estudio') {
      bits.push(T('sobre um fundo limpo e controlado, sem elementos que disputem a atenção', 'on a clean, controlled background with nothing that competes for attention'));
    } else if (ctx.ambiente === 'interno') {
      bits.push(T('em um ambiente interno aconchegante, com objetos de cena discretos e profundidade suave ao fundo', 'in a cozy indoor setting, with discreet props and soft depth in the background'));
    }
    if (ctx.ambiente !== 'estudio' && ctx.ambiente !== 'interno') {
      // neblina já vem escrita no pedido: não se repete
      if (ctx.chuva) bits.push(T('com superfícies molhadas e reflexos úmidos', 'with wet surfaces and damp reflections'));
      else if (ctx.neve) bits.push(T('com neve cobrindo as superfícies', 'with snow covering the surfaces'));
      else if (ctx.nublado && !ctx.neblina) bits.push(T('sob um céu coberto de nuvens', 'under a cloud-covered sky'));
    }
    return bits.join(', ');
  }

  function referenceClause(ref) {
    if (!ref) return '';
    const checks = ref.checks || [];
    const keep = [];
    if (checks.includes('personagem')) keep.push(T('a identidade e os traços do personagem', "the character's identity and features"));
    if (checks.includes('pose')) keep.push(T('a pose', 'the pose'));
    if (checks.includes('paleta')) keep.push(T('a paleta de cores', 'the color palette'));
    const parts = [];
    if (keep.length) parts.push(T('mantendo ', 'keeping ') + list(keep) + T(' da referência visual', ' from the visual reference'));
    if (checks.includes('cenario')) parts.push(T('com o cenário trocado pelo descrito neste pedido', 'with the setting swapped for the one described in this request'));
    const note = (ref.note || '').trim().replace(/[.\s]+$/, '');
    if (note) parts.push(T('com atenção especial para ', 'with special attention to ') + note);
    return parts.join(', ');
  }

  /* ---------- iluminação, paleta, humor ---------- */
  // luzes que o horário do briefing não admite
  const LIGHT_CONFLICT = { noite: ['dourada', 'natural'], amanhecer: ['dourada', 'neon'], tarde: ['neon'], dia: ['dourada', 'neon'] };
  const PERIOD_LABEL = { noite: 'noite', amanhecer: 'amanhecer', tarde: 'fim de tarde', dia: 'dia' };

  // fonte de luz citada no pedido: vira a fonte principal, combinada com o horário
  const FONTE_TXT = {
    forno: ['uma luz quente e alaranjada', 'a warm, orange light', 'do forno', 'dos fornos', 'the oven', 'the ovens'],
    vela: ['uma luz suave e trêmula', 'a soft, flickering light', 'da vela', 'das velas', 'the candle', 'the candles'],
    fogueira: ['um brilho quente e dançante', 'a warm, dancing glow', 'da fogueira', 'das fogueiras', 'the campfire', 'the campfires'],
    lareira: ['um brilho quente e acolhedor', 'a warm, cozy glow', 'da lareira', 'das lareiras', 'the fireplace', 'the fireplaces'],
    lampiao: ['uma luz amarelada e suave', 'a soft, yellowish light', 'do lampião', 'dos lampiões', 'the lantern', 'the lanterns'],
    lanterna: ['uma luz pontual e direcionada', 'a focused, directional light', 'da lanterna', 'das lanternas', 'the lantern', 'the lanterns'],
    tocha: ['uma luz quente e vacilante', 'a warm, wavering light', 'da tocha', 'das tochas', 'the torch', 'the torches'],
    abajur: ['uma luz suave e acolhedora', 'a soft, welcoming light', 'do abajur', 'dos abajures', 'the lamp', 'the lamps'],
    lustre: ['uma luz dourada e difusa', 'a diffuse golden light', 'do lustre', 'dos lustres', 'the chandelier', 'the chandeliers'],
    farol: ['um feixe de luz intenso e direcional', 'an intense, directional beam of light', 'do farol', 'dos faróis', 'the lighthouse', 'the lighthouses'],
    'farol-carro': ['uma luz intensa e direcional', 'an intense, directional light', 'do farol', 'dos faróis', 'the headlight', 'the headlights'],
    brasa: ['um brilho avermelhado e quente', 'a warm, reddish glow', 'das brasas', 'das brasas', 'the embers', 'the embers']
  };
  function fonteLight(ctx, profile) {
    const fs = ctx.fontes || [];
    if (!fs.length) return null;
    const row = (x) => FONTE_TXT[x.id];
    const first = row(fs[0]);
    const origem = list(fs.map((x) => (EN ? (x.plural ? row(x)[5] : row(x)[4]) : (x.plural ? row(x)[3] : row(x)[2]))));
    const desc = EN ? first[1] + ' coming from ' + origem : first[0] + (/^um /.test(first[0]) ? ' vindo ' : ' vinda ') + origem;
    const per = ctx.periodo;
    let lead;
    if (per === 'noite') lead = desc + T(' como fonte principal, em meio à penumbra da ' + ctx.noiteLabel, ' as the main source, amid the darkness of the ' + (ctx.noiteLabel === 'madrugada' ? 'early morning' : 'night'));
    else if (per === 'amanhecer') lead = desc + T(' como fonte principal, combinada com a luz fria e suave do amanhecer', ' as the main source, combined with the cool, soft light of dawn');
    else if (per === 'tarde') lead = desc + T(' como fonte principal, combinada com a luz dourada do fim de tarde', ' as the main source, combined with the golden light of late afternoon');
    else if (per === 'dia') lead = desc + T(' como fonte principal, combinada com a luz natural do dia', ' as the main source, combined with the natural daylight');
    else lead = desc + T(' como fonte principal de luz', ' as the main light source');
    let shadow = ctx.chuva ? T('reflexos quentes nas superfícies molhadas e sombras profundas', 'warm reflections on wet surfaces and deep shadows')
      : per === 'noite' ? T('sombras profundas ao redor e um brilho quente nos detalhes', 'deep shadows all around and a warm glow on the details')
        : T('sombras suaves e um brilho quente nos detalhes', 'soft shadows and a warm glow on the details');
    if (profile === 3 && !ctx.chuva) shadow += T(', com um contraste luminoso mais expressivo', ', plus a more expressive luminous contrast');
    return { lead, shadow, locked: false, conflict: null };
  }

  function temaPeca(ctx) {
    switch (ctx.tema) {
      case 'terror': return { lead: T('uma iluminação baixa e dramática, com contraste forte', 'a low, dramatic lighting with strong contrast'), shadow: T('sombras profundas e atmosfera sombria definidas pela paleta', 'deep shadows and a dark atmosphere defined by the palette'), mood: T('sombrio, tenso e misterioso', 'dark, tense and mysterious') };
      case 'natal': return { lead: T('uma luz quente e festiva', 'a warm, festive light'), shadow: T('contrastes suaves definidos pela paleta', 'soft contrasts defined by the palette'), mood: T('acolhedor, festivo e caloroso', 'cozy, festive and warm') };
      case 'junina': return { lead: T('uma luz quente e festiva', 'a warm, festive light'), shadow: T('contrastes vivos definidos pela paleta', 'lively contrasts defined by the palette'), mood: T('festivo, caloroso e animado', 'festive, warm and lively') };
      case 'infantil': return { lead: T('uma luz clara e alegre, sem sombras duras', 'a bright, cheerful light with no harsh shadows'), shadow: T('contrastes suaves definidos pela paleta', 'soft contrasts defined by the palette'), mood: T('alegre, lúdico e acolhedor', 'cheerful, playful and welcoming') };
      case 'luxo': return { lead: T('uma luz suave e elegante, com acabamento refinado', 'a soft, elegant light with a refined finish'), shadow: T('contrastes sutis definidos pela paleta', 'subtle contrasts defined by the palette'), mood: T('elegante, sofisticado e exclusivo', 'elegant, sophisticated and exclusive') };
      default: return null;
    }
  }

  function lightPhrase(ctx, p, profile) {
    const l = p.lighting && p.lighting !== 'auto' ? byId(D.lighting, p.lighting) : null;
    let conflict = null;
    if (l && l.lead) {
      const bad = ctx.periodo && (LIGHT_CONFLICT[ctx.periodo] || []).includes(l.id);
      if (!bad) {
        const e = DEN.lighting[l.id];
        return { lead: EN && e ? e.lead : l.lead, shadow: EN && e ? e.shadow : l.shadow, locked: true, conflict: null };
      }
      conflict = 'A iluminação «' + l.label + '» foi ajustada porque o briefing indica ' + PERIOD_LABEL[ctx.periodo] + '.';
    }
    const h = ctx.humans;
    if (ctx.design && ctx.main === 'peca') {
      const tp = temaPeca(ctx);
      if (tp) return { lead: tp.lead, shadow: ctx.semTexto ? tp.shadow : tp.shadow.replace(/ definidos? pela paleta/, ' definidos pela paleta e pela tipografia'), locked: false, conflict };
      return { lead: T('uma luz uniforme e chapada, sem sombras marcadas', 'a flat, even light with no strong shadows'),
        shadow: ctx.semTexto ? T('contrastes definidos pela paleta', 'contrasts defined by the palette') : T('contrastes definidos pela paleta e pela tipografia', 'contrasts defined by the palette and the typography'), locked: false, conflict };
    }
    const fonte = fonteLight(ctx, profile);
    if (fonte && !ctx.logo) { fonte.conflict = conflict; return fonte; }
    const warm = h ? T('um brilho quente nos tons de pele e nos detalhes', 'a warm glow on skin tones and details') : T('um brilho quente nos detalhes', 'a warm glow on the details');
    const com = T(', com ', ', with ');
    let lead, shadow;
    if (ctx.logo) {
      lead = T('uma luz limpa e uniforme', 'a clean, even light');
      shadow = T('sombras mínimas e contornos bem definidos', 'minimal shadows and well-defined outlines');
    } else if (ctx.periodo === 'noite') {
      lead = ctx.ambiente === 'urbano' ? T('luzes urbanas artificiais, como postes, letreiros e janelas acesas', 'artificial city lights, such as street lamps, signs and lit windows')
        : T('uma luz suave e fria com pontos de luz quentes ao fundo', 'a soft, cool light with warm points of light in the background');
      shadow = ctx.chuva ? T('reflexos coloridos nas superfícies molhadas e sombras profundas', 'colorful reflections on wet surfaces and deep shadows')
        : T('sombras profundas e brilhos pontuais', 'deep shadows and pinpoint highlights');
    } else if (ctx.periodo === 'amanhecer') {
      lead = ctx.literal.amanhecer ? T('uma luz suave e fria, com tons rosados e dourados no horizonte', 'a soft, cool light with pink and golden tones on the horizon')
        : T('a luz suave e fria do amanhecer, com tons rosados e dourados no horizonte', 'the soft, cool light of dawn, with pink and golden tones on the horizon');
      shadow = T('sombras longas e delicadas' + com + 'uma névoa luminosa ao fundo', 'long, delicate shadows, along with a luminous mist in the background');
    } else if (ctx.periodo === 'tarde') {
      lead = ctx.literal.tarde ? T('uma luz dourada e suave', 'a soft golden light') : T('a luz dourada e suave do fim de tarde', 'the soft golden light of late afternoon');
      shadow = T('sombras longas e delicadas' + com + warm, 'long, delicate shadows, along with ' + warm);
    } else if (ctx.ambiente === 'estudio') {
      lead = T('uma luz de estúdio limpa e controlada', 'a clean, controlled studio light');
      shadow = T('realces definidos e sombras suaves bem moldadas', 'defined highlights and softly shaped shadows');
    } else if (ctx.chuva) {
      lead = T('uma luz difusa e acinzentada', 'a diffuse, grayish light');
      shadow = T('sombras suaves e reflexos úmidos nas superfícies', 'soft shadows and damp reflections on the surfaces');
    } else if (ctx.neve || ctx.neblina || ctx.nublado) {
      lead = T('uma luz fria e difusa', 'a cool, diffuse light');
      shadow = T('sombras quase imperceptíveis e transições de tom delicadas', 'barely perceptible shadows and delicate tonal transitions');
    } else if (ctx.ambiente === 'interno') {
      lead = T('uma luz suave e acolhedora, como a que entra por uma janela', 'a soft, welcoming light, like the kind that comes through a window');
      shadow = T('sombras delicadas' + com + warm, 'delicate shadows, along with ' + warm);
    } else if (ctx.estacao === 'verao' || ctx.periodo === 'dia' || ctx.ambiente === 'natural' || ctx.ambiente === 'urbano') {
      lead = T('uma luz natural clara e calorosa', 'a clear, warm natural light');
      shadow = T('sombras suaves sobre o chão' + com + warm, 'soft shadows on the ground, along with ' + warm);
    } else {
      lead = T('uma luz natural suave e equilibrada', 'a soft, balanced natural light');
      shadow = T('sombras delicadas e transições de tom graduais', 'delicate shadows and gradual tonal transitions');
    }
    const diffuse = ctx.chuva || ctx.neve || ctx.neblina || ctx.nublado || ctx.periodo === 'amanhecer';
    if (profile === 3 && !diffuse) shadow += T(', com um contraste luminoso mais expressivo', ', plus a more expressive luminous contrast');
    return { lead, shadow, locked: false, conflict };
  }

  function palettePhrase(ctx, p) {
    const custom = (p.customColors || '').trim().replace(/[.\s]+$/, '');
    if (custom) return T('paleta definida pelas cores ', 'a palette defined by the colors ') + custom;
    const pal = byId(D.palettes, p.palette || 'livre');
    if (pal && pal.prose) return EN ? (DEN.palettes[pal.id] || pal.prose) : pal.prose;
    if ((p.reference && (p.reference.checks || []).includes('paleta'))) return T('paleta que preserva as cores da referência visual', 'a palette that preserves the colors of the visual reference');
    if (ctx.mono) return EN ? DEN.palettes.pb : byId(D.palettes, 'pb').prose;
    if (ctx.cores) return T('paleta que preserva as cores citadas no pedido, em harmonia com tons complementares', 'a palette that preserves the colors mentioned in the request, in harmony with complementary tones');
    if (ctx.periodo === 'noite') return T('paleta de azuis profundos com pontos de luz quentes', 'a palette of deep blues with warm points of light');
    if (ctx.periodo === 'amanhecer') return T('paleta de tons suaves de rosa, dourado e azul-claro', 'a palette of soft pink, golden and light-blue tones');
    if (ctx.periodo === 'tarde') return T('paleta de tons quentes de dourado, laranja e âmbar contrastando com sombras frias', 'a palette of warm golden, orange and amber tones contrasting with cool shadows');
    if (ctx.neve || ctx.estacao === 'inverno') return T('paleta de tons frios de branco e azul-gelo com acentos discretos', 'a palette of cool white and ice-blue tones with discreet accents');
    if (ctx.ambiente === 'estudio' || ctx.produto) return T('paleta neutra e refinada, com realces sutis', 'a neutral, refined palette with subtle highlights');
    if (ctx.praia) return T('paleta de azul-turquesa, areia clara e amarelo solar', 'a palette of turquoise blue, light sand and sunny yellow');
    if (ctx.estacao === 'verao' && ctx.ambiente === 'natural') return T('paleta vibrante de verdes vivos, azul-céu e amarelo solar', 'a vibrant palette of lively greens, sky blue and sunny yellow');
    if (ctx.estacao === 'primavera') return T('paleta de verdes frescos e flores coloridas', 'a palette of fresh greens and colorful flowers');
    if (ctx.estacao === 'outono') return T('paleta de ocres, âmbar e marrons acolhedores', 'a palette of ochres, amber and welcoming browns');
    return T('paleta harmoniosa e equilibrada', 'a harmonious, balanced palette');
  }

  function moodPhrase(ctx, p) {
    const m = p.mood && p.mood !== 'auto' ? byId(D.mood, p.mood) : null;
    if (m && m.prose) return EN ? (DEN.mood[m.id] || m.prose) : m.prose;
    if (ctx.logo) return T('profissional, limpo e sofisticado', 'professional, clean and sophisticated');
    if (ctx.design && ctx.main === 'peca' && temaPeca(ctx)) return temaPeca(ctx).mood;
    if (ctx.design && ctx.main === 'peca' && !ctx.tecnologia) return T('claro, comunicativo e atraente', 'clear, communicative and attractive');
    if (ctx.repouso && (ctx.humans || ctx.animal)) return T('sereno, calmo e aconchegante', 'serene, calm and cozy');
    if ((ctx.crianca || ctx.animal) && ctx.periodo !== 'noite') return T('alegre, leve, afetuoso e cheio de energia', 'cheerful, light, affectionate and full of energy');
    if (ctx.periodo === 'noite' && ctx.ambiente === 'urbano') return T('intimista, cinematográfico e levemente nostálgico', 'intimate, cinematic and slightly nostalgic');
    if (ctx.tecnologia) return T('moderno, seguro e tecnológico', 'modern, secure and high-tech');
    if (ctx.produto || ctx.ambiente === 'estudio') return T('profissional, limpo e sofisticado', 'professional, clean and sophisticated');
    if (ctx.comida) return T('convidativo e apetitoso', 'inviting and appetizing');
    if (ctx.paisagem) return T('sereno, contemplativo e inspirador', 'serene, contemplative and inspiring');
    return T('envolvente e equilibrado', 'engaging and balanced');
  }

  // «pequenos gestos» só faz sentido quando há pessoas ou animais
  function moodNuance(profile, ctx) {
    if (ctx.design && ctx.main === 'peca') {
      if (profile === 1) return ctx.semTexto ? T(', com atenção aos pequenos detalhes', ', with attention to small details') : T(', com atenção à tipografia e aos pequenos detalhes', ', with attention to the typography and small details');
      if (profile === 2) return T(', com respiro e equilíbrio na composição', ', with breathing room and balance in the composition');
    }
    if (profile === 1 && (ctx.humans || ctx.animal)) return T(', com atenção aos pequenos gestos e detalhes', ', with attention to small gestures and details');
    return [
      '',
      T(', com atenção às texturas e aos pequenos detalhes', ', with attention to textures and small details'),
      T(', com sensação de amplitude e ambientação', ', with a sense of breadth and atmosphere'),
      T(', com um toque de ousadia visual', ', with a touch of visual boldness')
    ][profile] || '';
  }

  /* ---------- composição ---------- */
  function framingPhrase(ctx, p, profile) {
    const fr = p.framing && p.framing !== 'auto' ? byId(D.framing, p.framing) : null;
    if (fr) {
      const e = DEN.framing[fr.id] || {};
      return { plano: EN ? e.prose : fr.prose, angle: EN ? (e.angle || null) : (fr.angle || null) };
    }
    if (ctx.design && ctx.main === 'peca') {
      const pl = [T('layout frontal e equilibrado', 'a frontal, balanced layout'),
        ctx.semTexto ? T('layout frontal com foco nos detalhes dos elementos', 'a frontal layout focused on the details of the elements') : T('layout frontal com foco nos detalhes da tipografia e dos elementos', 'a frontal layout focused on the typography and the details of the elements'),
        T('layout frontal com muito respiro ao redor dos elementos', 'a frontal layout with plenty of space around the elements'),
        T('layout frontal com contraste forte entre os elementos', 'a frontal layout with strong contrast between the elements')][profile] || '';
      return { plano: pl, angle: null };
    }
    if (profile === 1) return { plano: T('plano próximo', 'a close shot'), angle: null };
    if (profile === 2) return { plano: T('plano aberto', 'a wide shot'), angle: null };
    let plano = T('plano médio', 'a medium shot');
    if (ctx.main === 'logo') plano = T('plano frontal e centralizado', 'a frontal, centered shot');
    else if (ctx.humans && ctx.animal) plano = T('plano médio inteiro', 'a full medium shot');
    else if (ctx.main === 'produto') plano = T('plano médio com o produto centralizado', 'a medium shot with the product centered');
    else if (ctx.main === 'comida') plano = T('plano próximo, que valoriza o alimento', 'a close shot that highlights the food');
    else if (ctx.main === 'paisagem') plano = T('plano aberto', 'a wide shot');
    else if (ctx.main === 'cidade') plano = T('plano aberto com perspectiva profunda', 'a wide shot with deep perspective');
    return { plano, angle: null };
  }

  function anglePhrase(ctx, fr, profile, P) {
    if (fr.angle) return fr.angle;
    const lockedFr = P.framing && P.framing !== 'auto' ? P.framing : null;
    if (ctx.main === 'logo') return T('o símbolo livre de qualquer distração', 'the symbol free of any distraction');
    if (ctx.design && ctx.main === 'peca' && !lockedFr) return T('os elementos organizados por ordem de importância, com espaço de respiro entre eles', 'the elements arranged by order of importance, with breathing room between them');
    const droneCam = P.media === 'video' && P.video && P.video.camera === 'drone';
    if (ctx.aereo || droneCam) return T('a câmera elevada, com visão ampla de cima para a cena', 'the camera raised, with a wide view down over the scene');
    if (profile === 3) return T('a câmera levemente inclinada em um ângulo dinâmico', 'the camera slightly tilted at a dynamic angle');
    if (profile === 1 && (!lockedFr || lockedFr === 'closeup')) return T('a câmera próxima ao assunto, com lente de abertura ampla e fundo suavemente desfocado', 'the camera close to the subject, with a wide-aperture lens and a softly blurred background');
    if (profile === 2 && (!lockedFr || lockedFr === 'aberto')) return T('a câmera recuada, com lente grande-angular que valoriza a profundidade', 'the camera pulled back, with a wide-angle lens that enhances depth');
    if (ctx.main === 'produto') return T('um enquadramento frontal e limpo', 'a clean, frontal framing');
    return T('a câmera posicionada na altura do olhar', 'the camera placed at eye level');
  }

  function presetProse(p) {
    const pr = byId(D.presets[p.media === 'video' ? 'video' : 'image'], p.preset);
    if (pr) return EN ? (DEN.presets[pr.id] || pr.prose) : pr.prose;
    const a = byId(D.aspects, p.aspect) || D.aspects[0];
    return EN ? DEN.aspects[a.id].margin : a.margin;
  }

  /* ---------- evitar ---------- */
  const AVOID_EN_FALLBACK = { pessoas: 'people', animais: 'animals', texto: 'text' };
  function avoidList(p, ctx) {
    const notices = [];
    const all = D.avoidChips.common.concat(D.avoidChips.video);
    let terms = [];
    (p.avoidChips || []).forEach((id) => {
      const c = byId(all, id);
      if (c) terms.push({ pt: c.term, term: EN ? (DEN.avoidChips[id] || c.term) : c.term, label: c.label });
    });
    String(p.avoidText || '').split(/[,;\n]+/).forEach((raw) => {
      const r = raw.trim();
      if (!r) return;
      const m = fold(r).match(/^(?:sem|evitar|evite|nao quero|nao|nada de|no|without|avoid)\s+/);
      const term = (m ? r.slice(m[0].length) : r).replace(/[.\s]+$/, '').trim();
      if (term) terms.push({ pt: term, term: EN && !looksEnglish(term) ? translateCore(term).text : term, label: 'sem ' + term });
    });
    const overlay = (p.overlayText || '').trim() || ctx.quoted || '';
    const pres = ctx.has || ctx;
    // negações escritas no próprio briefing ("sem pessoas") viram itens de Evitar
    if (ctx.neg) {
      if (ctx.neg.humans && !pres.humans) terms.push({ pt: 'pessoas', term: T('pessoas', 'people'), label: 'sem pessoas' });
      if (ctx.neg.animal && !pres.animal) terms.push({ pt: 'animais', term: T('animais', 'animals'), label: 'sem animais' });
      if (ctx.neg.texto && !overlay) terms.push({ pt: 'texto', term: T('texto', 'text'), label: 'sem texto' });
    }
    const seen = {};
    terms = terms.filter((x) => { const k = fold(x.term); if (seen[k]) return false; seen[k] = 1; return true; });
    terms = terms.filter((x) => {
      const k = fold(x.pt);
      if (overlay && /^(texto|textos|letras|legendas?|palavras|tipografia|text|texts|letters|captions?|words)$/.test(k)) {
        notices.push('«' + x.label + '» foi ignorado porque você pediu um texto dentro da mídia.');
        return false;
      }
      if (pres.humans && /^(pessoas?|gente|humanos?|people|persons?|humans?)$/.test(k)) {
        notices.push('«' + x.label + '» foi ignorado porque o briefing menciona pessoas.');
        return false;
      }
      if (pres.animal && /^(animais|animal|animals?)$/.test(k)) {
        notices.push('«' + x.label + '» foi ignorado porque o briefing menciona animais.');
        return false;
      }
      return true;
    });
    return { terms: terms.map((x) => x.term), pts: terms.map((x) => x.pt), notices };
  }

  function overlayPosition(p) {
    const preset = p.preset;
    if (preset === 'capa-banner' || preset === 'vinheta') return T('na área reservada para o título', 'in the area reserved for the title');
    if (preset === 'story-vertical' || preset === 'reels' || preset === 'anuncio') return T('na faixa superior livre, longe das bordas da interface', 'in the free top strip, away from the interface edges');
    if (preset === 'logo') return T('integrado ao símbolo', 'integrated into the symbol');
    if (preset === 'thumbnail') return T('em letras grandes e de leitura imediata', 'in large, instantly readable letters');
    return T('em posição de destaque, sem cobrir o assunto principal', 'in a prominent position, without covering the main subject');
  }

  /* ---------- montagem de uma variação ---------- */
  // Reúne os trechos de texto; cada formatador de IA os organiza do seu jeito e no tamanho pedido.
  function gatherParts(P, core, ctx, st, avoid, profile) {
    const video = P.media === 'video';
    const aspB = byId(D.aspects, P.aspect) || D.aspects[0];
    const asp = EN ? { id: aspB.id, short: aspB.short, img: DEN.aspects[aspB.id].img, vid: DEN.aspects[aspB.id].vid } : aspB;
    const v = P.video || {};
    const durB = byId(D.video.durations, v.duration) || D.video.durations[1];
    const dur = EN ? { id: durB.id, prose: DEN.video.durations[durB.id] } : durB;
    const stE = EN ? (DEN.styles[st.id] || DEN.styles.livre) : null;
    const tec = EN ? (video && stE.tv ? stE.tv : stE.tecnica) : (video && st.tv ? st.tv : st.tecnica);
    const tx = st.real ? texturas(ctx) : [];
    const fr = framingPhrase(ctx, P, profile);
    const light = lightPhrase(ctx, P, profile);
    const moodLocked = P.mood && P.mood !== 'auto';
    const mood = moodPhrase(ctx, P);
    const x = {
      en: EN, lvl: LEVELS[P.promptLength] || 3, mj: P.mj || {},
      video, asp, dur, tec, acab: EN ? stE.acab : st.acab, tx, core,
      subj: subjectClause(ctx),
      setting: ctx.logo || (ctx.design && ctx.main === 'peca') ? '' : settingClause(ctx),
      ref: referenceClause(P.reference),
      plano: fr.plano, angle: anglePhrase(ctx, fr, profile, P), presetP: presetProse(P),
      lead: light.lead, shadow: light.shadow, pal: palettePhrase(ctx, P),
      mood, moodArt: EN ? (/^[aeiou]/i.test(mood) ? 'an ' : 'a ') + mood + ' mood' : '',
      nuance: moodLocked ? '' : moodNuance(profile, ctx),
      emph: emphasis(profile, ctx, video, P, false), emphClause: emphasisClause(profile, ctx),
      overlay: (P.overlayText || '').trim().replace(/"/g, "'"), overlayPos: overlayPosition(P),
      avoid: avoid.terms, profile, cam: null, pace: null, aud: null, noCuts: false
    };
    // texto entre aspas na ideia, sem texto digitado na ficha: pede exatamente esse texto, legível
    if (!x.overlay && ctx.quoted) {
      x.overlay = ctx.quoted;
      x.overlayPos = T('exatamente como escrito, legível e ', 'exactly as written, legible and ') + x.overlayPos;
    }
    if (video) {
      const camB = byId(D.video.cameras, v.camera) || D.video.cameras[2];
      x.cam = { id: camB.id, prose: EN ? DEN.video.cameras[camB.id] : camB.prose, k: EN ? camB.kEn : camB.k };
      x.camL = lcFirst(x.cam.prose);
      const paceB = byId(D.video.paces, v.pace) || D.video.paces[1];
      const paceTxt = EN ? DEN.video.paces[paceB.id] : paceB.prose;
      x.pace = { id: paceB.id, prose: paceTxt };
      x.paceFull = EN ? 'at a ' + paceTxt + ' pace' : 'em ritmo ' + paceTxt;
      x.paceBare = EN ? paceTxt + ' pace' : 'ritmo ' + paceTxt;
      const audB = byId(D.video.audios, v.audio);
      x.aud = audB && audB.prose ? { prose: EN ? DEN.video.audios[audB.id] : audB.prose } : null;
      x.noCuts = (avoid.pts || avoid.terms).some((t) => /cortes|abrupt|cuts/.test(fold(t)));
    }
    x.fluidez = EN ? 'with continuous temporal flow' + (x.noCuts ? '' : ' and no abrupt cuts')
      : 'com fluidez temporal contínua' + (x.noCuts ? '' : ' e sem cortes abruptos');
    return x;
  }

  const L = (x, n) => x.lvl >= n;
  const fmtLine = (x) => (x.en
    ? cap(x.asp.img) + ' ' + x.asp.short + (x.video ? ' video of ' + x.dur.prose : ' image')
    : (x.video ? 'Vídeo ' + x.asp.vid : 'Imagem ' + x.asp.img) + ' ' + x.asp.short + (x.video ? ' de ' + x.dur.prose : ''));
  const texturaTxt = (x) => (x.tx.length ? T('realçando a textura de ', 'highlighting the texture of ') + list(x.tx) : '');
  // «a cena é iluminada por X»; X já pode vir como «iluminação ...»
  const comLuz = (lead) => (EN ? 'lit by ' + lead : (/^ilumina/.test(lead) ? '' : 'iluminação com ') + lead);
  const iluminadaPor = (lead) => (EN ? 'the scene is lit by ' + lead : (/^ilumina/.test(lead) ? 'a cena tem ' : 'a cena é iluminada por ') + lead);
  const nuanceOf = (x) => (L(x, 3) ? x.nuance : '');
  const emphLine = (x, out, clauseOnly) => {
    if (L(x, 3)) { if (x.emph) out.push(x.emph); } else if (clauseOnly && x.emphClause) out.push(cap(x.emphClause) + '.');
  };

  function fmtUniversal(x) {
    let s1 = fmtLine(x) + T(' em ', ' in ') + x.tec;
    if (L(x, 2)) s1 += T(', com ', ', with ') + x.acab;
    if (L(x, 3) && x.tx.length) s1 += ', ' + texturaTxt(x);
    s1 += T(', mostrando ', ', showing ') + x.core;
    if (L(x, 3) && x.subj) s1 += ', ' + x.subj;
    if (L(x, 2) && x.setting) s1 += ', ' + x.setting;
    if (x.ref) s1 += ', ' + x.ref;
    const out = [s1 + '.'];
    if (L(x, 2)) {
      let s2 = T('Em composição de ', 'Composed as ') + x.plano + T(', com ', ', with ') + x.angle;
      if (L(x, 3)) s2 += ', ' + x.presetP;
      out.push(s2 + '.');
    }
    let s2b = cap(iluminadaPor(x.lead));
    if (L(x, 3)) s2b += T(', com ', ', with ') + x.shadow;
    if (L(x, 2)) s2b += T(', em ', ', in ') + x.pal;
    s2b += T(', transmitindo um clima ' + x.mood, ', conveying ' + x.moodArt) + nuanceOf(x);
    out.push(s2b + '.');
    if (x.video && L(x, 2)) {
      let s3 = x.cam.prose + ', ' + x.paceFull;
      if (L(x, 3)) { s3 += ', ' + x.fluidez; if (x.aud) s3 += ', ' + x.aud.prose; }
      out.push(s3 + '.');
    }
    emphLine(x, out, true);
    if (x.overlay) out.push(T('O texto "', 'The text "') + x.overlay + T('" aparece ', '" appears ') + x.overlayPos + (L(x, 3) ? T(', com tipografia limpa, alto contraste e boa legibilidade.', ', with clean typography, high contrast and good legibility.') : '.'));
    if (x.avoid.length) out.push(T('A ' + (x.video ? 'cena' : 'imagem') + ' evita ', 'The ' + (x.video ? 'scene' : 'image') + ' avoids ') + list(x.avoid) + '.');
    return out.filter(Boolean).join(' ');
  }

  // GPT / ChatGPT / Sora: parágrafo conversacional e fluido, sem flags técnicas
  function fmtGpt(x) {
    const out = [];
    let s1 = x.en
      ? 'Create a ' + x.asp.img + ' ' + x.asp.short + (x.video ? ' video of ' + x.dur.prose : ' image') + ' in ' + x.tec
      : 'Crie ' + (x.video ? 'um vídeo ' + x.asp.vid : 'uma imagem ' + x.asp.img) + ' ' + x.asp.short + (x.video ? ' de ' + x.dur.prose : '') + ' em ' + x.tec;
    if (L(x, 2)) s1 += T(', com ', ', with ') + x.acab;
    if (L(x, 3) && x.tx.length) s1 += ', ' + texturaTxt(x);
    s1 += T('. A cena mostra ', '. The scene shows ') + x.core;
    if (L(x, 3) && x.subj) s1 += ', ' + x.subj;
    if (L(x, 2) && x.setting) s1 += ', ' + x.setting;
    if (x.ref) s1 += ', ' + x.ref;
    out.push(s1 + '.');
    if (L(x, 2)) {
      let s2 = T('Imagine tudo em ', 'Picture it all as ') + x.plano + T(', com ', ', with ') + x.angle;
      if (L(x, 3)) s2 += ', ' + x.presetP;
      s2 += '; ' + iluminadaPor(x.lead);
      if (L(x, 3)) s2 += T(', com ', ', with ') + x.shadow;
      s2 += T(', numa ', ', in ') + x.pal + T(', para que o clima seja ', ', so that the mood is ') + x.mood + nuanceOf(x);
      out.push(s2 + '.');
    } else {
      out.push(cap(iluminadaPor(x.lead)) + T(', para que o clima seja ', ', so that the mood is ') + x.mood + '.');
    }
    if (x.video && L(x, 2)) {
      let s3 = T('Quanto à filmagem, ', 'As for the filming, ') + x.camL + ', ' + x.paceFull;
      if (L(x, 3)) { s3 += ', ' + x.fluidez; if (x.aud) s3 += ', ' + x.aud.prose; }
      out.push(s3 + '.');
    }
    emphLine(x, out, true);
    if (x.overlay) out.push(T('Inclua o texto "', 'Include the text "') + x.overlay + '" ' + x.overlayPos + (L(x, 3) ? T(', com tipografia limpa e boa legibilidade.', ', with clean typography and good legibility.') : '.'));
    if (x.avoid.length) out.push(T('Por favor, não inclua ', 'Please do not include ') + list(x.avoid) + '.');
    return out.filter(Boolean).join(' ');
  }

  // Gemini (Imagen / Veo): frases diretas e ordenadas
  function fmtGemini(x) {
    const out = [];
    out.push(x.en
      ? cap(x.asp.img) + ' ' + (x.video ? 'video' : 'image') + ', ' + x.asp.short + (x.video ? ', ' + x.dur.prose : '') + '.'
      : (x.video ? 'Vídeo ' + x.asp.vid : 'Imagem ' + x.asp.img) + ', ' + x.asp.short + (x.video ? ', ' + x.dur.prose : '') + '.');
    out.push(T('Assunto e ação: ', 'Subject and action: ') + x.core + (L(x, 3) && x.subj ? ', ' + x.subj : '') + (x.ref ? ', ' + x.ref : '') + '.');
    if (L(x, 2) && x.setting) out.push(T('Local e profundidade: ', 'Setting and depth: ') + x.setting + '.');
    if (L(x, 2)) out.push(T('Câmera e enquadramento: ', 'Camera and framing: ') + x.plano + ', ' + x.angle + (L(x, 3) ? ', ' + x.presetP : '') + '.');
    let luz = T('Luz, textura e paleta: ', 'Light, texture and palette: ') + x.tec;
    if (L(x, 3)) luz += T(', com ', ', with ') + x.acab + (x.tx.length ? ', ' + texturaTxt(x) : '');
    luz += '; ' + comLuz(x.lead) + (L(x, 3) ? ', ' + x.shadow : '');
    if (L(x, 2)) luz += '; ' + x.pal;
    luz += T('; clima ', '; mood: ') + x.mood + nuanceOf(x) + '.';
    out.push(luz);
    if (x.video && L(x, 2)) {
      let s = T('Dinâmica, ritmo e áudio: ', 'Motion, pace and audio: ') + x.camL + ', ' + x.paceBare;
      if (L(x, 3)) { s += ', ' + x.fluidez; if (x.aud) s += ', ' + x.aud.prose; }
      out.push(s + '.');
    }
    emphLine(x, out, true);
    if (x.overlay) out.push(T('Texto na ' + (x.video ? 'cena' : 'imagem') + ': "', 'Text in the ' + (x.video ? 'scene' : 'image') + ': "') + x.overlay + '", ' + x.overlayPos + (L(x, 3) ? T(', com tipografia limpa e alto contraste.', ', with clean typography and high contrast.') : '.'));
    if (x.avoid.length) out.push(T('Não incluir ', 'Do not include ') + list(x.avoid) + '.');
    return out.filter(Boolean).join(' ');
  }

  // Claude: briefing estruturado em blocos rotulados
  function fmtClaude(x) {
    const b = [];
    b.push(T('Mídia e formato: ', 'Media and format: ') + fmtLine(x) + '.');
    b.push(T('Cena principal: ', 'Main scene: ') + [x.core, L(x, 3) ? x.subj : '', L(x, 2) ? x.setting : '', x.ref].filter(Boolean).join(', ') + '.');
    let est = T('Estilo e acabamento: ', 'Style and finish: ') + x.tec;
    if (L(x, 2)) est += T(', com ', ', with ') + x.acab;
    if (L(x, 3) && x.tx.length) est += ', ' + texturaTxt(x);
    est += T('; clima ', '; mood: ') + x.mood + nuanceOf(x) + '.';
    b.push(est);
    if (L(x, 2)) {
      b.push(T('Composição e luz: ', 'Composition and light: ') + x.plano + T(', com ', ', with ') + x.angle + (L(x, 3) ? ', ' + x.presetP : '') + '; ' + comLuz(x.lead) + (L(x, 3) ? ', ' + x.shadow : '') + '.' + (L(x, 3) ? (x.emph ? ' ' + x.emph : '') : (x.emphClause ? ' ' + cap(x.emphClause) + '.' : '')));
      b.push(T('Paleta e texto: ', 'Palette and text: ') + x.pal + '; ' + (x.overlay
        ? T('texto "', 'text "') + x.overlay + '" ' + x.overlayPos + (L(x, 3) ? T(', com tipografia limpa e alto contraste.', ', with clean typography and high contrast.') : '.')
        : T('sem texto na ' + (x.video ? 'cena' : 'imagem') + '.', 'no text in the ' + (x.video ? 'scene' : 'image') + '.')));
    } else {
      b.push(T('Luz: ', 'Light: ') + comLuz(x.lead) + '.' + (x.emphClause ? ' ' + cap(x.emphClause) + '.' : ''));
      if (x.overlay) b.push(T('Texto: "', 'Text: "') + x.overlay + '" ' + x.overlayPos + '.');
    }
    if (x.video && L(x, 2)) {
      let s = T('Vídeo: ', 'Video: ') + x.camL + ', ' + x.paceBare;
      if (L(x, 3)) { s += ', ' + x.fluidez; if (x.aud) s += ', ' + x.aud.prose; }
      b.push(s + '.');
    }
    if (x.avoid.length) b.push(T('Restrições: não incluir ', 'Constraints: do not include ') + list(x.avoid) + '.');
    return b.join('\n');
  }

  // Midjourney: cláusulas visuais separadas por vírgula + --ar (e --style/--stylize/--chaos/--no na imagem)
  function fmtMidjourney(x) {
    const c = [];
    if (x.video) c.push(T('vídeo de ', 'video of ') + x.dur.prose);
    c.push(x.core);
    if (L(x, 3) && x.subj) c.push(x.subj);
    if (L(x, 2) && x.setting) c.push(x.setting);
    if (x.ref) c.push(x.ref);
    c.push(x.tec);
    if (L(x, 2)) c.push(x.acab);
    if (L(x, 3) && x.tx.length) c.push(texturaTxt(x));
    c.push(x.plano);
    if (L(x, 3)) c.push(x.angle);
    c.push(x.lead);
    if (L(x, 3)) c.push(x.shadow);
    if (L(x, 2)) c.push(x.pal);
    c.push(x.mood + nuanceOf(x));
    if (x.video && L(x, 2)) {
      c.push(x.camL, x.paceBare);
      if (L(x, 3)) { c.push(x.fluidez); if (x.aud) c.push(x.aud.prose); }
    }
    if (x.emphClause) c.push(x.emphClause);
    if (x.overlay) c.push(T('texto "', 'text "') + x.overlay + '" ' + x.overlayPos);
    // em vídeo não há --no: os itens a evitar entram como cláusula
    if (x.video && x.avoid.length) c.push(T('sem ', 'without ') + list(x.avoid));
    let t = c.filter(Boolean).map((s) => s.replace(/^,\s*/, '')).join(', ') + ' --ar ' + x.asp.short;
    if (!x.video) {
      const mj = x.mj || {};
      if (mj.raw) t += ' --style raw';
      if (mj.stylize && mj.stylize !== 'default' && /^\d+$/.test(String(mj.stylize))) t += ' --stylize ' + mj.stylize;
      if (mj.chaos && String(mj.chaos) !== '0' && /^\d+$/.test(String(mj.chaos))) t += ' --chaos ' + mj.chaos;
      if (x.avoid.length) t += ' --no ' + x.avoid.join(', ');
    }
    return t;
  }

  // Flux / Stable Diffusion: descrição objetiva; o negativo vai em bloco separado
  function fmtFlux(x) {
    const b = [];
    b.push(T('Cena: ', 'Scene: ') + [x.core, L(x, 3) ? x.subj : '', L(x, 2) ? x.setting : '', x.ref].filter(Boolean).join(', ') + '.');
    b.push(T('Técnica: ', 'Technique: ') + fmtLine(x).toLowerCase() + ', ' + x.tec + (L(x, 2) ? ', ' + x.acab : '') + (L(x, 3) && x.tx.length ? ', ' + texturaTxt(x) : '') + '.');
    b.push(T('Lente e enquadramento: ', 'Lens and framing: ') + x.plano + (L(x, 2) ? ', ' + x.angle : '') + (L(x, 3) ? ', ' + x.presetP : '') + '.');
    b.push(T('Luz: ', 'Light: ') + x.lead + (L(x, 3) ? ', ' + x.shadow : '') + (L(x, 2) ? '; ' + x.pal : '') + T('; clima ', '; mood: ') + x.mood + nuanceOf(x) + '.');
    if (x.video && L(x, 2)) {
      let s = T('Dinâmica: ', 'Motion: ') + x.camL + ', ' + x.paceBare;
      if (L(x, 3)) { s += ', ' + x.fluidez; if (x.aud) s += ', ' + x.aud.prose; }
      b.push(s + '.');
    }
    emphLine(x, b, true);
    if (x.overlay) b.push(T('Texto: "', 'Text: "') + x.overlay + '" ' + x.overlayPos + (L(x, 3) ? T(', tipografia limpa e alto contraste.', ', clean typography and high contrast.') : '.'));
    return b.join('\n');
  }

  // Kling / Runway: roteiro enxuto e cinematográfico (somente vídeo)
  function fmtKling(x) {
    const b = [];
    // se o estilo já anuncia cinema, a abertura não repete "cinematográfico"
    const cine = /cinemat/i.test(x.tec || '');
    let l1 = x.en
      ? (cine ? cap(x.asp.vid) : 'Cinematic ' + x.asp.vid) + ' ' + x.asp.short + ' shot, ' + x.dur.prose + ', in ' + x.tec
      : 'Plano ' + (cine ? '' : 'cinematográfico ') + x.asp.vid + ' ' + x.asp.short + ', ' + x.dur.prose + ', em ' + x.tec;
    if (L(x, 3)) l1 += T(', com ', ', with ') + x.acab + (x.tx.length ? ', ' + texturaTxt(x) : '');
    b.push(l1 + '.');
    b.push(T('Cena principal: ', 'Main scene: ') + [x.core, L(x, 2) ? x.setting : '', L(x, 3) ? x.subj : '', x.ref].filter(Boolean).join(', ') + '.');
    const cam = x.cam || { k: '' };
    b.push(T('Movimento de câmera: ', 'Camera movement: ') + (cam.k || '') + (L(x, 3) ? ', ' + x.plano + ', ' + x.angle : L(x, 2) ? ', ' + x.plano : '') + '.');
    if (L(x, 2)) {
      let r = T('Ritmo e continuidade: ', 'Pace and continuity: ') + x.paceBare + ', ' + x.fluidez;
      if (L(x, 3) && x.aud) r += ', ' + x.aud.prose;
      b.push(r + '.');
    }
    let lm = T('Luz e clima: ', 'Light and mood: ') + x.lead + (L(x, 3) ? ', ' + x.shadow : '') + T('; clima ', '; mood: ') + x.mood + nuanceOf(x);
    if (L(x, 3)) lm += '; ' + x.pal;
    if (x.emphClause) lm += '; ' + x.emphClause;
    b.push(lm + '.');
    if (x.overlay) b.push(T('Texto na cena: "', 'Text in the scene: "') + x.overlay + '", ' + x.overlayPos + '.');
    if (x.avoid.length) b.push(T('Evitar: ', 'Avoid: ') + list(x.avoid) + '.');
    return b.join('\n');
  }

  const FORMATTERS = { universal: fmtUniversal, gpt: fmtGpt, gemini: fmtGemini, claude: fmtClaude, midjourney: fmtMidjourney, flux: fmtFlux, kling: fmtKling };
  const AI_IDS = Object.keys(FORMATTERS);
  // Kling só existe em vídeo; sem formato próprio na imagem, cai em Universal
  const aiOf = (P) => {
    const id = AI_IDS.includes(P && P.targetAI) ? P.targetAI : 'universal';
    return id === 'kling' && P.media !== 'video' ? 'universal' : id;
  };

  function buildVariation(P, core, ctx, st, avoid, profile) {
    return FORMATTERS[aiOf(P)](gatherParts(P, core, ctx, st, avoid, profile));
  }

  function emphasisClause(profile, ctx) {
    if (ctx && ctx.design && ctx.main === 'peca') {
      if (profile === 1) return ctx.semTexto ? T('ênfase nos detalhes dos elementos', 'emphasis on the details of the elements') : T('ênfase na tipografia e nos detalhes dos elementos', 'emphasis on the typography and the details of the elements');
      if (profile === 2) return T('ênfase no espaço de respiro ao redor dos elementos', 'emphasis on the breathing space around the elements');
      if (profile === 3) return T('linguagem de design editorial e contraste forte', 'an editorial design language with strong contrast');
    }
    if (profile === 1) return T('ênfase nas texturas e nos pequenos detalhes', 'emphasis on textures and small details');
    if (profile === 2) return T('ênfase na atmosfera e na ambientação do cenário', 'emphasis on the atmosphere and the setting of the scene');
    if (profile === 3) return T('linguagem visual editorial e dinâmica', 'an editorial, dynamic visual language');
    return '';
  }

  // Frases de ênfase respeitam enquadramento e iluminação travados pelo usuário.
  function emphasis(profile, ctx, video, P, neutral) {
    if (profile === 0) return '';
    if (neutral) {
      // texto já composto: só pede ênfase, sem afirmar plano, ângulo ou luz
      if (profile === 1) return T('Dê ênfase às texturas e aos pequenos detalhes do assunto.', 'Emphasize the textures and small details of the subject.');
      if (profile === 2) return T('Dê ênfase à atmosfera e à ambientação do cenário.', 'Emphasize the atmosphere and the setting of the scene.');
      return T('Dê ênfase a uma linguagem visual editorial, mantendo o enquadramento e a iluminação descritos.', 'Emphasize an editorial visual language, keeping the framing and lighting described.');
    }
    if (ctx.design && ctx.main === 'peca') {
      if (profile === 1) return ctx.semTexto ? T('A ênfase recai sobre os detalhes dos elementos gráficos, mantendo a hierarquia visual.', 'The emphasis falls on the details of the graphic elements, keeping the visual hierarchy.') : T('A ênfase recai sobre os detalhes da tipografia e dos elementos gráficos, mantendo a hierarquia visual.', 'The emphasis falls on the details of the typography and the graphic elements, keeping the visual hierarchy.');
      if (profile === 2) return T('A ênfase recai sobre o espaço ao redor dos elementos, que dá respiro à composição.', 'The emphasis falls on the space around the elements, which gives the composition room to breathe.');
      return T('A ênfase está em uma composição ousada, com contraste forte entre os elementos e linguagem de design editorial.', 'The emphasis is on a bold composition, with strong contrast between the elements and an editorial design language.');
    }
    const fr = P.framing && P.framing !== 'auto' ? P.framing : null;
    const lightLocked = P.lighting && P.lighting !== 'auto';
    const alvo = (ctx.humans || ctx.animal) ? T('as pequenas expressões', 'small expressions') : T('os acabamentos de superfície', 'surface finishes');
    if (profile === 1) {
      if (fr === 'aereo') return T('A ênfase recai sobre os padrões, as texturas e a geometria da cena vista de cima.', 'The emphasis falls on the patterns, textures and geometry of the scene seen from above.');
      if (fr === 'closeup') return T('A ênfase recai sobre as microtexturas e ' + alvo + ', com foco ainda mais nítido no assunto.', 'The emphasis falls on the microtextures and ' + alvo + ', with an even sharper focus on the subject.');
      if (fr === 'aberto' || fr === 'medio') return T('A ênfase recai sobre os detalhes de textura e ' + alvo + ', sem alterar o enquadramento escolhido.', 'The emphasis falls on texture details and ' + alvo + ', without changing the chosen framing.');
      return T('A ênfase recai sobre os detalhes de textura e ' + alvo + ', aproximando o olhar do assunto.', 'The emphasis falls on texture details and ' + alvo + ', drawing the eye closer to the subject.');
    }
    if (profile === 2) {
      if (fr === 'closeup') return T('A ênfase recai sobre a atmosfera e o fundo suavemente desfocado, que sugere o ambiente sem tirar o foco do assunto.', 'The emphasis falls on the atmosphere and the softly blurred background, which suggests the setting without taking focus from the subject.');
      if (fr === 'aereo') return T('A ênfase recai sobre o relevo, a profundidade e a ambientação luminosa do cenário visto de cima.', 'The emphasis falls on the relief, depth and luminous atmosphere of the scene seen from above.');
      return T('A ênfase recai sobre o cenário, a profundidade de campo e a ambientação luminosa, dando espaço para o ambiente respirar.', 'The emphasis falls on the setting, depth of field and luminous atmosphere, giving the surroundings room to breathe.');
    }
    const lang = video ? T('filme publicitário', 'an advertising film') : T('revista editorial', 'an editorial magazine');
    if (lightLocked) return T('A ênfase está em uma composição mais dinâmica, com linguagem visual de ' + lang + ', mantendo a iluminação escolhida.', 'The emphasis is on a more dynamic composition, with the visual language of ' + lang + ', keeping the chosen lighting.');
    return T('A ênfase está em um ângulo mais dinâmico e em um contraste luminoso expressivo, com linguagem visual de ' + lang + '.', 'The emphasis is on a more dynamic angle and an expressive luminous contrast, with the visual language of ' + lang + '.');
  }

  /* ---------- reconhecimento de texto já composto (7 IAs, PT e EN, 3 tamanhos) ---------- */
  const COMPOSED_RES = [
    /^\s*(Imagem|Vídeo) (quadrad|vertical|horizontal)\w*,? \d+:\d+/,           // universal e gemini (PT)
    /^\s*Crie (uma imagem|um vídeo) (quadrad|vertical|horizontal)\w* \d+:\d+/,   // gpt (PT)
    /^\s*Mídia e formato:/,                                                     // claude (PT)
    /^\s*Cena: [^\n]*\n\s*Técnica: /,                                           // flux (PT)
    /^\s*Plano (?:cinematográfico )?(quadrad|vertical|horizontal)\w* \d+:\d+/,       // kling (PT)
    /^\s*(Square|Vertical|Horizontal) (?:\d+:\d+ )?(?:image|video)\b/,          // universal e gemini (EN)
    /^\s*Create an? (square|vertical|horizontal) \d+:\d+ (?:image|video)\b/,    // gpt (EN)
    /^\s*Media and format:/,                                                    // claude (EN)
    /^\s*Scene: [^\n]*\n\s*Technique: /,                                        // flux (EN)
    /^\s*(?:Cinematic )?([Ss]quare|[Vv]ertical|[Hh]orizontal) \d+:\d+ shot\b/,                // kling (EN)
    /\s--ar \d+:\d+(?:\s+--(?:style|stylize|chaos|no)\b[^\n]*)?\s*$/            // midjourney (PT e EN)
  ];
  function isComposed(text) {
    const t = String(text || '');
    return COMPOSED_RES.some((re) => re.test(t));
  }

  // acrescenta uma ênfase ao texto pronto sem quebrar o formato (Midjourney: antes das flags)
  function appendEmphasis(raw, profile, ctx, video, P) {
    const base = raw.replace(/\s+$/, '');
    const m = /^([\s\S]*?)(\s+--ar \d+:\d+(?:\s+--(?:style|stylize|chaos|no)\b[^\n]*)?)$/.exec(base);
    if (m) return m[1] + ', ' + emphasisClause(profile) + m[2];
    return (base + (/\n/.test(base) && aiOf(P) !== 'gpt' ? '\n' : ' ') + emphasis(profile, ctx, video, P, true)).trim();
  }

  /* ---------- tradução offline PT → EN do briefing (termos e conectores recorrentes) ---------- */
  const parseDict = (s) => {
    const m = {};
    s.split('|').forEach((p) => { const i = p.indexOf('='); if (i > 0) m[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
    return m;
  };
  const DICT_N = parseDict('crianca=child|cachorro=dog|cao=dog|cadela=dog|gato=cat|gata=cat|filhote=puppy|parque=park|jardim=garden|praia=beach|montanha=mountain|cidade=city|rua=street|casa=house|floresta=forest|lago=lake|rio=river|mar=sea|oceano=ocean|ceu=sky|nuvem=cloud|sol=sun|lua=moon|estrela=star|flor=flower|arvore=tree|folha=leaf|grama=grass|areia=sand|neve=snow|chuva=rain|neblina=fog|nevoa=mist|vento=wind|vale=valley|campo=field|deserto=desert|cachoeira=waterfall|ilha=island|pessoa=person|homem=man|mulher=woman|menino=boy|menina=girl|bebe=baby|jovem=young person|idoso=elderly man|idosa=elderly woman|casal=couple|familia=family|amigo=friend|amiga=friend|professor=teacher|medico=doctor|chef=chef|barista=barista|atleta=athlete|dancarina=dancer|bailarina=ballerina|artista=artist|astronauta=astronaut|guerreiro=warrior|princesa=princess|rei=king|rainha=queen|bruxo=wizard|dragao=dragon|robo=robot|carro=car|moto=motorcycle|bicicleta=bicycle|barco=boat|navio=ship|aviao=airplane|trem=train|nave=spaceship|castelo=castle|predio=building|ponte=bridge|janela=window|porta=door|mesa=table|cadeira=chair|sofa=sofa|cama=bed|livro=book|xicara=cup|copo=glass|garrafa=bottle|frasco=bottle|caneca=mug|prato=plate|bolo=cake|pizza=pizza|hamburguer=burger|sorvete=ice cream|fruta=fruit|cafe=coffee|leite=milk|pao=bread|chocolate=chocolate|salada=salad|comida=food|bebida=drink|doce=sweet|logo=logo|logotipo=logo|icone=icon|simbolo=symbol|marca=brand|mascote=mascot|produto=product|perfume=perfume|tenis=sneakers|sapato=shoe|relogio=watch|celular=phone|notebook=laptop|fone=headphones|bolsa=bag|mochila=backpack|camiseta=t-shirt|jaqueta=jacket|vestido=dress|chapeu=hat|cachecol=scarf|toalha=towel|asfalto=asphalt|calcada=sidewalk|avenida=avenue|loja=shop|cafeteria=coffee shop|cozinha=kitchen|sala=living room|quarto=bedroom|escritorio=office|estudio=studio|fundo=background|paisagem=landscape|cenario=setting|cena=scene|retrato=portrait|foto=photo|imagem=image|desenho=drawing|pintura=painting|ilustracao=illustration|capa=cover|banner=banner|escudo=shield|dados=data|linha=line|luz=light|sombra=shadow|reflexo=reflection|brilho=glow|cor=color|folhagem=foliage|vegetacao=vegetation|pico=peak|topo=top|sobrevoo=flyover|maquete=scale model|papel=paper|massinha=clay|feltro=felt|vidro=glass|pedra=stone|madeira=wood|metal=metal|ouro=gold|fogo=fire|agua=water|onda=wave|ponto=point|raio=ray|cabelo=hair|rosto=face|olho=eye|mao=hand|pe=foot|bandeira=flag|balao=balloon|bola=ball|brinquedo=toy|musica=music|guitarra=guitar|violao=guitar|piano=piano|passaro=bird|cavalo=horse|coelho=rabbit|raposa=fox|leao=lion|lobo=wolf|urso=bear|peixe=fish|borboleta=butterfly|pinguim=penguin|abelha=bee|tartaruga=turtle|elefante=elephant|macaco=monkey|vaca=cow|ovelha=sheep|porco=pig|galinha=chicken|pato=duck|tigre=tiger|panda=panda|golfinho=dolphin|baleia=whale|tubarao=shark|dinossauro=dinosaur|unicornio=unicorn|fada=fairy|monstro=monster|alienigena=alien|mundo=world|planeta=planet|espaco=space|universo=universe|galaxia=galaxy|verao=summer|inverno=winter|outono=autumn|primavera=spring|dia=day|noite=night|manha=morning|tarde=afternoon|amanhecer=dawn|entardecer=dusk|segundo=second|minuto=minute|historia=story|festa=party|aniversario=birthday|natal=christmas|praca=square|mercado=market|feira=fair|restaurante=restaurant|biblioteca=library|academia=gym|oficina=workshop|laboratorio=laboratory|padaria=bakery|hospital=hospital|escola=school|igreja=church|estrada=road|trilha=trail|caminho=path|fazenda=farm|vila=village|tecnologia=technology|ciberseguranca=cybersecurity|codigo=code|empresa=company|atmosfera=atmosphere|ambiente=environment|energia=energy|estilo=style|forma=shape|camada=layer|tecido=fabric|couro=leather|bordado=embroidery|guarda-chuva=umbrella|paralelepipedo=cobblestone|gente=people|coisa=thing|lugar=place|vista=view|detalhe=detail|textura=texture|objeto=object');
  const DICT_A = parseDict('bonito=beautiful|lindo=beautiful|feliz=happy|alegre=cheerful|triste=sad|grande=big|pequeno=small|minusculo=tiny|alto=tall|baixo=low|longo=long|curto=short|velho=old|novo=new|antigo=ancient|moderno=modern|futurista=futuristic|simples=simple|elegante=elegant|luxuoso=luxurious|colorido=colorful|claro=bright|escuro=dark|brilhante=bright|luminoso=luminous|translucido=translucent|transparente=transparent|suave=soft|macio=soft|quente=warm|frio=cold|gelado=icy|fofo=cute|fofinho=cute|simpatico=friendly|amigavel=friendly|bravo=angry|calmo=calm|sereno=serene|tranquilo=peaceful|misterioso=mysterious|magico=magical|epico=epic|dramatico=dramatic|romantico=romantic|aconchegante=cozy|acolhedor=cozy|vazio=empty|cheio=full|limpo=clean|sujo=dirty|molhado=wet|seco=dry|verde=green|azul=blue|vermelho=red|amarelo=yellow|laranja=orange|roxo=purple|rosa=pink|preto=black|branco=white|cinza=gray|marrom=brown|dourado=golden|prateado=silver|bege=beige|turquesa=turquoise|violeta=violet|ensolarado=sunny|nublado=cloudy|chuvoso=rainy|nevado=snowy|noturno=nocturnal|minimalista=minimalist|artesanal=artisanal|profissional=professional|realista=realistic|europeu=European|brasileiro=Brazilian|japones=Japanese|digital=digital|tecnologico=technological|corporativo=corporate|gigante=giant|enorme=huge|redondo=round|quadrado=square|liso=plain|estilizado=stylized|cremoso=creamy|vaporizado=steamed|ceramico=ceramic|ambar=amber|profundo=deep|delicado=delicate|forte=strong|leve=light|vivo=lively|vibrante=vibrant|saturado=saturated|pastel=pastel|neon=neon|fresco=fresh|saboroso=tasty|gostoso=tasty|aberto=open|fechado=closed|solitario=lonely|abandonado=abandoned|flutuante=floating|artistico=artistic|criativo=creative|colorida=colorful|detalhado=detailed|divertido=fun|inteiro=whole|pequena=small');
  const DICT_W = parseDict('brincando=playing|correndo=running|andando=walking|caminhando=walking|pulando=jumping|voando=flying|nadando=swimming|dormindo=sleeping|sorrindo=smiling|rindo=laughing|dancando=dancing|cantando=singing|tocando=playing|segurando=holding|usando=wearing|vestindo=wearing|carregando=carrying|olhando=looking|observando=watching|lendo=reading|escrevendo=writing|desenhando=drawing|pintando=painting|cozinhando=cooking|preparando=preparing|despejando=pouring|girando=spinning|flutuando=floating|sentado=sitting|sentada=sitting|deitado=lying|deitada=lying|parado=standing|abracando=hugging|comendo=eating|bebendo=drinking|pensando=thinking|descansando=resting|pescando=fishing|surfando=surfing|esquiando=skiing|pedalando=cycling|dirigindo=driving|brilhando=shining|caindo=falling|nevando=snowing|chovendo=raining|construindo=building|subindo=climbing|descendo=descending|cavalgando=riding|atravessando=crossing|sobrevoando=flying over|explorando=exploring|jogando=playing|trabalhando=working|estudando=studying|viajando=traveling|esperando=waiting|chegando=arriving|saindo=leaving|abrindo=opening|fechando=closing|envolto=wrapped|envolta=wrapped|coberto=covered|cobertos=covered|coberta=covered|cobertas=covered|cercado=surrounded|cercada=surrounded|iluminado=illuminated|feito=made|feita=made|lentamente=slowly|rapidamente=quickly|suavemente=gently|muito=very|bem=well|bastante=quite|mais=more|menos=less|tambem=also|apenas=only|ja=already|juntos=together|sozinho=alone|sozinha=alone|inteiramente=entirely|recem=freshly|dois=two|duas=two|tres=three|quatro=four|cinco=five|varios=several|varias=several|alguns=some|algumas=some|muitos=many|muitas=many|cada=each|outro=another|outra=another|mesmo=same|todo=all|toda=all|seu=its|sua=its|seus=its|suas=its|que=that|como=like|onde=where|quando=when|enquanto=while|ao=at the|aos=at the|as=the|os=the|o=the|a=the|um=\u0002|uma=\u0002|uns=some|umas=some|de=of|do=of the|da=of the|dos=of the|das=of the|em=in|no=in the|na=in the|nos=in the|nas=in the|num=in \u0002|numa=in \u0002|dum=of \u0002|duma=of \u0002|pelo=by the|pela=by the|pelos=by the|pelas=by the|com=with|sem=without|sobre=over|sob=under|entre=between|por=by|para=for|pra=for|ate=until|desde=since|e=and|ou=or|mas=but|so=only');
  const DICT_PH = parseDict('massinha de modelar=modeling clay|papel recortado=cut paper|feito de=made of|feita de=made of|feitos de=made of|feitas de=made of|ao fundo=in the background|ao redor de=around|em volta de=around|fim de tarde=late afternoon|por do sol=sunset|nascer do sol=sunrise|vista de cima=view from above|de cima=from above|pet shop=pet shop|golden retriever=golden retriever|guarda chuva=umbrella|rua de paralelepipedos=cobblestone street|em cima de=on top of|em frente a=in front of|em frente de=in front of|perto de=near|ao lado de=next to|dentro de=inside|fora de=outside|cheio de=full of|cheia de=full of|cheios de=full of|cheias de=full of|preto e branco=black and white|um pouco=a little|de manha=in the morning|de noite=at night|a noite=at night|a tarde=in the afternoon|ao amanhecer=at dawn|ao entardecer=at dusk|ao anoitecer=at nightfall|no verao=in the summer|no inverno=in the winter|no outono=in the fall|na primavera=in the spring|recem tomado banho=freshly bathed|recem-tomado banho=freshly bathed|de estilo=in the style of|em estilo=in the style of|de vidro=glass|de papel=paper|de madeira=wooden|de pedra=stone|de metal=metal|de cafe=coffee|em pe=standing|de pe=standing|cachorro salsicha=dachshund|cao salsicha=dachshund|ao ar livre=outdoors|ar livre=outdoors|ao por do sol=at sunset|ao nascer do sol=at sunrise|no sofa=on the sofa|em um sofa=on a sofa|em uma estrada=on a road|na estrada=on the road|na praia=on the beach|em uma praia=on a beach|na rua=on the street|em uma rua=on a street|em um barco=on a boat|na grama=on the grass|na mesa=on the table|em uma mesa=on a table|na areia=on the sand|na neve=on the snow|em uma montanha=on a mountain|na montanha=on the mountain|em um telhado=on a roof|no telhado=on the roof|em um galho=on a branch|no chao=on the floor|na parede=on the wall|ao ar livre=outdoors');

  // v3.1: vocabulário do dia a dia (dicionário offline; palavras fora dele seguem avisadas como não traduzidas)
  const EXTRA_N = parseDict('pipa=kite|rede=net|camisa=shirt|casaco=coat|blusa=blouse|saia=skirt|terno=suit|uniforme=uniform|bone=cap|avental=apron|calca=pants|fantasia=costume|tunica=tunic|macacao=jumpsuit|sobretudo=overcoat|colete=vest|gravata=tie|turbante=turban|manto=cloak|lenco=scarf|cachecol=scarf|gorro=beanie|jaleco=lab coat|biquini=bikini|pijama=pajamas|bermuda=shorts|escritora=writer|leitor=reader|leitora=reader|enfermeira=nurse|enfermeiro=nurse|carteiro=mailman|agricultor=farmer|agricultora=farmer|cinema=cinema|planta=plant|dentista=dentist|advogado=lawyer|advogada=lawyer|engenheiro=engineer|cientista=scientist|motorista=driver|marinheiro=sailor|senhora=woman|senhor=man|padeiro=baker|padeira=baker|forno=oven|vapor=steam|fumaca=smoke|telhado=roof|muro=wall|parede=wall|caixa=box|cartaz=poster|convite=invitation|casamento=wedding|pilha=stack|tabuleiro=board|xadrez=chess|bairro=neighborhood|sabado=Saturday|domingo=Sunday|cesta=basket|cesto=basket|vaso=vase|tigela=bowl|bandeja=tray|pote=jar|sacola=shopping bag|lampada=lamp|vela=candle|fogueira=campfire|lareira=fireplace|lanterna=lantern|lampiao=lantern|tocha=torch|abajur=lamp|lustre=chandelier|farol=lighthouse|brasa=ember|tijolo=brick|chao=floor|teto=ceiling|escada=staircase|varanda=balcony|quintal=backyard|esquina=corner|beco=alley|buque=bouquet|ramo=bunch|coroa=crown|espada=sword|armadura=armor|trono=throne|cavaleiro=knight|pirata=pirate|fantasma=ghost|caveira=skull|gaivota=seagull|coruja=owl|aranha=spider|cobra=snake|sapo=frog|esquilo=squirrel|trigo=wheat|milho=corn|uva=grape|maca=apple|banana=banana|morango=strawberry|limao=lemon|queijo=cheese|ovo=egg|biscoito=cookie|torta=pie|cerveja=beer|vinho=wine|suco=juice|cha=tea|gelo=ice|trovao=thunder|relampago=lightning|estacao=station|aeroporto=airport|porto=harbor|cais=pier|tenda=tent|fogao=stove|geladeira=fridge|pia=sink|prateleira=shelf|tapete=rug|cortina=curtain|espelho=mirror|mala=suitcase|chave=key|moeda=coin|carta=letter|caderno=notebook|lapis=pencil|caneta=pen|tinta=paint|pincel=brush|tela=canvas|camera=camera|microfone=microphone|palco=stage|plateia=audience|multidao=crowd|estatua=statue|chafariz=fountain|tunel=tunnel|muralha=wall|torre=tower|templo=temple|catedral=cathedral|aldeia=village|cabana=cabin|celeiro=barn|moinho=windmill|trator=tractor|plantacao=plantation|horta=vegetable garden|jardineiro=gardener|pescador=fisherman|fazendeiro=farmer|cozinheiro=cook|garcom=waiter|soldado=soldier|monge=monk|noiva=bride|noivo=groom|mago=wizard|bruxa=witch|mae=mother|pai=father|irmao=brother|irma=sister|filho=son|filha=daughter|oculos=glasses|sorriso=smile|gota=drop|bolha=bubble|chama=flame|poeira=dust|lama=mud|poca=puddle|galho=branch|raiz=root|tronco=trunk|arbusto=bush|cacto=cactus|rocha=rock|colina=hill|penhasco=cliff|caverna=cave|gruta=cave|lagoa=pond|riacho=stream|paes=bread|livros=books|feira=fair|trilho=track|ferrovia=railway|banco=bench|degrau=step|corrimao=handrail|ladrilho=tile|azulejo=tile|fachada=facade|vitrine=shop window|letreiro=sign|poste=lamp post|semaforo=traffic light|ciclista=cyclist|motociclista=motorcyclist|viajante=traveler|turista=tourist|estudante=student|aluno=student|vendedor=seller|artesao=craftsman|ceramica=ceramics|argila=clay|barro=clay|tecelagem=weaving|bordadeira=embroiderer|costureira=seamstress|barbeiro=barber|ferreiro=blacksmith|marceneiro=carpenter|carpinteiro=carpenter|pedreiro=bricklayer|pintor=painter|escultor=sculptor|poeta=poet|escritor=writer|mesa de centro=coffee table');
  const EXTRA_A = parseDict('usado=used|usada=used|usados=used|usadas=used|caido=fallen|caida=fallen|caidos=fallen|caidas=fallen|antigo=old|antiga=old|antigos=old|antigas=old|velha=old|nova=new|alta=tall|baixa=low|longa=long|curta=short|escura=dark|clara=bright|quente=warm|fria=cold|gelada=icy|cheia=full|vazia=empty|limpa=clean|suja=dirty|molhada=wet|seca=dry|aberta=open|fechada=closed|abandonada=abandoned|vermelha=red|amarela=yellow|preta=black|branca=white|roxa=purple|dourada=golden|prateada=silver|bonita=beautiful|pequenos=small|pequenas=small|grandes=big|velhos=old|velhas=old|novos=new|novas=new|pintado=painted|pintada=painted|iluminada=lit|dourados=golden|douradas=golden|vermelhos=red|vermelhas=red|rustico=rustic|rustica=rustic|charmoso=charming|charmosa=charming|tradicional=traditional|medieval=medieval|elegante=elegant|gigantesco=giant|empoeirado=dusty|empoeirada=dusty|enferrujado=rusty|enferrujada=rusty|quebrado=broken|quebrada=broken|acesa=lit|aceso=lit|acesas=lit|acesos=lit|queimada=burnt|queimado=burnt');
  const EXTRA_W = parseDict('consertando=mending|estacionado=parked|estacionada=parked|soltando=flying|tirando=taking|saindo=coming out|encostado=leaning|encostada=leaning|encostados=leaning|encostadas=leaning|assando=baking|cortando=cutting|regando=watering|tomando=drinking|servindo=serving|vendendo=selling|comprando=buying|lavando=washing|limpando=cleaning|pendurado=hanging|pendurada=hanging|apoiado=resting|apoiada=resting|derramando=spilling|misturando=mixing|amassando=kneading|conversando=chatting|rezando=praying|acendendo=lighting|queimando=burning|ardendo=burning|escorrendo=dripping|colhendo=picking|escrito=written|escrita=written|plantando=planting|carregado=loaded|puxando=pulling|empurrando=pushing|segurou=held|amanhecendo=dawning|escondido=hidden|escondida=hidden|apoiados=resting|sentados=sitting|sentadas=sitting|parada=standing|paradas=standing|parados=standing|deitados=lying|acima=above|abaixo=below|atras=behind|diante=in front of|junto=next to|alem=beyond|apos=after|antes=before|durante=during|fora=outside|dentro=inside');
  const EXTRA_PH = parseDict('na frente de=in front of|a frente de=in front of|em frente a=in front of|em frente ao=in front of the|ao lado de=next to|ao lado do=next to the|ao lado da=next to the|ao lado dos=next to the|ao lado das=next to the|perto de=near|perto do=near the|perto da=near the|atras de=behind|atras do=behind the|atras da=behind the|dentro de=inside|dentro do=inside the|dentro da=inside the|no cais=on the pier|soltando pipa=flying a kite|soltando uma pipa=flying a kite|cartaz de cinema=movie poster|de madrugada=in the early morning hours|na madrugada=in the early morning hours|de tarde=in the afternoon|de dia=during the day|de noite=at night|no sabado=on Saturday|no domingo=on Sunday|aos sabados=on Saturdays|aos domingos=on Sundays|rei de xadrez=chess king|rainha de xadrez=chess queen|peca de xadrez=chess piece|tomando banho=taking a bath|xicara de cafe=cup of coffee|caneca de cafe=mug of coffee|copo de agua=glass of water|copo de leite=glass of milk|feira de livros=book fair|feira livre=street market|pintado de=painted in|pintada de=painted in|pintados de=painted in|pintadas de=painted in|encostado no=leaning against the|encostada no=leaning against the|encostado na=leaning against the|encostada na=leaning against the|encostado ao=leaning against the|encostada ao=leaning against the|apoiado no=resting on the|apoiada na=resting on the|apoiado na=resting on the|pendurado na=hanging on the|pendurado no=hanging on the|pendurada na=hanging on the|no tabuleiro=on the board|convite de casamento=wedding invitation|convite de aniversario=birthday invitation|convite de festa=party invitation|cartaz de show=concert poster|cartaz de filme=movie poster|flores do campo=wildflowers|num banco=on a bench|numa cadeira=on a chair|numa pedra=on a rock|numa prateleira=on a shelf|sobre o chao=on the floor|sobre a grama=on the grass|de ferro=iron|de ouro=gold|de prata=silver|de couro=leather|de plastico=plastic|de tecido=fabric|de barro=clay|de ceramica=ceramic|de luxo=luxury|de bairro=neighborhood|de rua=street|de lenha=wood-fired|de tijolos=brick|de tijolo=brick|de cima do=from the top of|logo atras=right behind|bem pequeno=very small|ao longe=in the distance|de longe=from afar|de perto=up close|com vista para=overlooking|cheio de gente=crowded|a luz de=by the light of|a luz de velas=by candlelight|luz de velas=candlelight|luz de vela=candlelight');
  // R2: traços físicos, voadores, locuções de lugar com de/do/da
  Object.assign(DICT_N, parseDict('olhos=eyes|olho=eye|cabelo=hair|cabelos=hair|barba=beard|bigode=mustache|trancas=braids|cachos=curls|sardas=freckles|chifres=horns|asas=wings|bar=bar|amigo=friend|amiga=friend'));
  Object.assign(EXTRA_A, parseDict('voador=flying|voadora=flying|voadores=flying|voadoras=flying|curto=short|curta=short|curtos=short|curtas=short|longo=long|longa=long|longos=long|longas=long|cacheado=curly|cacheados=curly|liso=straight|lisos=straight|lisa=straight|lisas=straight|grisalho=gray|grisalhos=gray|ruivo=red|ruivos=red|loiro=blond|loiros=blond|loira=blond|loiras=blond'));
  Object.assign(DICT_N, EXTRA_N); Object.assign(DICT_A, EXTRA_A); Object.assign(DICT_W, EXTRA_W); Object.assign(DICT_PH, EXTRA_PH);
  const MATERIAL_PH = /^(?:glass|paper|wooden|stone|metal|coffee|iron|gold|silver|leather|plastic|fabric|clay|ceramic|luxury|neighborhood|street|wood-fired|brick)$/;
  const PESSOA_EN = /(?:girl|boy|man|woman|child|children|baby|person|people|lady|baker|painter|writer|reader|nurse|farmer|mailman|fisherman|student|dancer|cook|chef|soldier|king|queen|princess|bride|groom|wizard|witch|monk|pirate|knight|athlete|musician|singer|artist|doctor|teacher|tourist|traveler|cyclist|gardener|waiter|seller|barber|blacksmith|carpenter|sculptor|poet|dentist|lawyer|engineer|scientist|driver|sailor)s?$/;
  const CLOTH_PT = /^(?:vestido|chapeu|camisa|camiseta|jaqueta|casaco|blusa|saia|terno|uniforme|bone|avental|calca|fantasia|armadura|tunica|macacao|sobretudo|colete|gravata|turbante|manto|lenco|cachecol|gorro|jaleco|biquini|pijama|bermuda)s?$/;
  const PLACE2 = { 'na frente': 'in front of', 'a frente': 'in front of', 'em frente': 'in front of', 'em cima': 'on top of', 'ao lado': 'next to', 'ao redor': 'around', 'por baixo': 'under', 'por cima': 'over' };
  const PLACE1 = { perto: 'near', dentro: 'inside', fora: 'outside', atras: 'behind', embaixo: 'under', debaixo: 'under', acima: 'above', abaixo: 'below', diante: 'in front of' };
  const TRACO_PT = /^(?:olhos?|cabelos?|barba|bigode|oculos|trancas?|cachos|sardas|chifres|asas)$/;
  const REMOVE_VERB = /^(?:taking|pulling|removing|falling|pouring|leaving|getting)$/;
  const ADJ_EN = new Set(Object.values(Object.assign({}, DICT_A)).concat(['glass', 'paper', 'wooden', 'stone', 'metal', 'iron', 'gold', 'silver', 'leather', 'plastic', 'fabric', 'clay', 'ceramic']));
  const STEAM_N = /^(?:steam|smoke|mist|fog)$/;
  const IRREG_PL = { child: 'children', person: 'people', man: 'men', woman: 'women', leaf: 'leaves', wolf: 'wolves', fish: 'fish', sheep: 'sheep', foot: 'feet', shelf: 'shelves', 'elderly man': 'elderly men', 'elderly woman': 'elderly women', 'young person': 'young people' };
  const pluralEn = (w) => {
    if (IRREG_PL[w]) return IRREG_PL[w];
    if (/(?:s|x|z|ch|sh)$/.test(w)) return w + 'es';
    if (/[^aeiou]y$/.test(w)) return w.slice(0, -1) + 'ies';
    return w + 's';
  };

  let IDEA_MAP = null;
  function ensureIdeaMap() {
    if (IDEA_MAP) return;
    IDEA_MAP = {};
    ['image', 'video'].forEach((m) => (D.ideas[m] || []).forEach((it) => {
      if (it.textEn) IDEA_MAP[fold(parseCommandPT(it.text, m).core)] = parseCommandEN(it.textEn, m).core;
    }));
  }

  function lookupWord(w) {
    if (DICT_W[w]) return { en: DICT_W[w], cls: DICT_W[w] === '\u0002' ? 'art' : 'W' };
    if (DICT_N[w]) return { en: DICT_N[w], cls: 'N' };
    if (DICT_A[w]) return { en: DICT_A[w], cls: 'A' };
    const bases = [];
    if (/oes$/.test(w)) bases.push(w.slice(0, -3) + 'ao');
    if (/ns$/.test(w)) bases.push(w.slice(0, -2) + 'm');
    if (/is$/.test(w)) bases.push(w.slice(0, -2) + 'l');
    if (/es$/.test(w)) bases.push(w.slice(0, -2));
    if (/s$/.test(w)) bases.push(w.slice(0, -1));
    for (let i = 0; i < bases.length; i++) {
      const b = bases[i];
      if (DICT_N[b]) return { en: pluralEn(DICT_N[b]), cls: 'N' };
      if (DICT_A[b]) return { en: DICT_A[b], cls: 'A' };
    }
    return null;
  }

  function translateCore(core) {
    ensureIdeaMap();
    const key = fold(core);
    if (IDEA_MAP[key]) return { text: IDEA_MAP[key], unknown: 0 };
    const prot = [];
    let s = String(core).replace(/«[^»]*»|"[^"]*"|“[^”]*”|#[0-9a-fA-F]{3,8}\b/g, (m) => { prot.push(m); return ' \u0001' + (prot.length - 1) + '\u0001 '; });
    const sq = quoteSpans(s).filter((x) => x.single);
    for (let k = sq.length - 1; k >= 0; k--) { prot.push(s.slice(sq[k].start, sq[k].end)); s = s.slice(0, sq[k].start) + ' \u0001' + (prot.length - 1) + '\u0001 ' + s.slice(sq[k].end); }
    const toks = s.match(/\u0001\d+\u0001|[\p{L}\p{N}'-]+|[^\s\p{L}\p{N}]/gu) || [];
    const isWord = (tk) => /^[\p{L}\p{N}]/u.test(tk);
    const units = [];
    let unknown = 0;
    for (let i = 0; i < toks.length;) {
      const tk = toks[i];
      if (/^\u0001\d+\u0001$/.test(tk)) { units.push({ en: prot[parseInt(tk.replace(/\u0001/g, ''), 10)], cls: 'P' }); i++; continue; }
      if (!isWord(tk)) { units.push({ en: tk, cls: 'punct' }); i++; continue; }
      // locução de lugar + de/do/da/dos/das: «na frente da padaria» → «in front of the bakery»
      {
        const nx = toks[i + 1];
        let pl = null, len = 0;
        if (nx && isWord(nx) && PLACE2[fold(tk + ' ' + nx)]) { pl = PLACE2[fold(tk + ' ' + nx)]; len = 2; }
        else if (PLACE1[fold(tk)]) { pl = PLACE1[fold(tk)]; len = 1; }
        const aft = pl && toks[i + len];
        if (aft && /^(?:de|do|da|dos|das)$/.test(fold(aft))) {
          units.push({ en: pl + (/^d[oa]s?$/.test(fold(aft)) ? ' the' : ''), cls: 'W' });
          i += len + 1; continue;
        }
      }
      let done = false;
      for (let n = 4; n >= 2 && !done; n--) {
        const seg = toks.slice(i, i + n);
        if (seg.length < n || !seg.every(isWord)) continue;
        const k = fold(seg.join(' ')).replace(/-/g, ' ');
        if (DICT_PH[k]) {
          const en = DICT_PH[k];
          units.push({ en, cls: /^(?:modeling clay|cut paper|umbrella|cobblestone street|dachshund|golden retriever|pet shop|sunset|sunrise|late afternoon|wedding invitation|birthday invitation|party invitation|concert poster|movie poster|wildflowers|chess king|chess queen|chess piece|cup of coffee|mug of coffee|glass of water|glass of milk|book fair|street market|candlelight)$/.test(en) ? 'N' : MATERIAL_PH.test(en) && /^de /.test(k) ? 'A' : 'W' });
          i += n; done = true;
        }
      }
      if (done) continue;
      const w = fold(tk);
      if (/^\p{Lu}/u.test(tk) && i > 0 && units.length && !NAMES.has(w) && !lookupWord(w)) { units.push({ en: tk, cls: 'P' }); i++; continue; }
      if (NAMES.has(w)) { units.push({ en: tk, cls: 'P' }); i++; continue; }
      if (/^\d/.test(tk)) { units.push({ en: tk, cls: 'W' }); i++; continue; }
      const prevU = units[units.length - 1];
      if (/^(?:do|da|dos|das)$/.test(w) && units.slice(-3).some((u) => u.cls === 'W' && REMOVE_VERB.test(u.en))) { units.push({ en: 'out of the', cls: 'W' }); i++; continue; }
      if (w === 'de' && prevU && prevU.cls !== 'punct' && toks[i + 1] && TRACO_PT.test(fold(toks[i + 1]))) {
        units.push({ en: 'with', cls: 'W' });
        if (/^(?:barba|bigode)$/.test(fold(toks[i + 1]))) units.push({ en: '\u0002', cls: 'art' });
        i++; continue;
      }
      if (w === 'de' && prevU && PESSOA_EN.test(prevU.en) && toks[i + 1] && CLOTH_PT.test(fold(toks[i + 1]))) {
        const plural = /s$/.test(fold(toks[i + 1]));
        units.push({ en: 'in', cls: 'W' });
        if (!plural) units.push({ en: '\u0002', cls: 'art' });
        i++; continue;
      }
      if (/^(?:o|a|os|as)$/.test(w) && prevU && prevU.cls === 'W' && /ing$/.test(prevU.en)) { units.push({ en: 'the', cls: 'W' }); i++; continue; }
      if (/^(?:idos[oa]s?|jovens?)$/.test(w) && prevU && (prevU.cls === 'N' || prevU.cls === 'U')) { units.push({ en: /^idos/.test(w) ? 'elderly' : 'young', cls: 'A' }); i++; continue; }
      if (w === 'subindo' && prevU && STEAM_N.test(prevU.en)) { units.push({ en: 'rising', cls: 'W' }); i++; continue; }
      const r = lookupWord(w);
      if (r) units.push(r);
      else {
        units.push({ en: tk, cls: 'U' });
        if (/^[a-z]{3,}$/.test(w) && !/^[A-Z]/.test(tk)) unknown++;
      }
      i++;
    }
    // adjetivos vêm antes do substantivo em inglês: «casa grande» → «big house»
    const ord = [];
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.cls === 'N' || (u.cls === 'U' && /^[a-z\u00e0-\u00ff]{4,}$/.test(u.en) && units[i + 1] && units[i + 1].cls === 'A')) {
        let j = i + 1;
        const adjs = [];
        for (;;) {
          if (units[j] && units[j].cls === 'A') { adjs.push(units[j]); j++; }
          else if (adjs.length && units[j] && units[j].en === 'and' && units[j + 1] && units[j + 1].cls === 'A') { adjs.push(units[j], units[j + 1]); j += 2; }
          else break;
        }
        if (adjs.length) { adjs.forEach((a) => ord.push(a)); ord.push(u); i = j - 1; continue; }
      }
      ord.push(u);
    }
    let out = '';
    ord.forEach((u, k) => {
      if (u.cls === 'punct') { out += /^[(\[{]$/.test(u.en) ? ' ' + u.en : u.en; return; }
      const prev = ord[k - 1];
      out += (out && !(prev && prev.cls === 'punct' && /^[(\[{]$/.test(prev.en)) ? ' ' : '') + u.en;
    });
    out = out.replace(/\u0002\s*(\S+)/g, (m, w) => {
      const lw = w.toLowerCase();
      const an = /^(?:hour|honest|heir)/.test(lw) || (/^[aeiou]/.test(lw) && !/^(?:uni|use|usu|eur|one|uti)/.test(lw));
      return (an ? 'an ' : 'a ') + w;
    }).replace(/\u0002/g, 'a').replace(/\s{2,}/g, ' ').trim();
    // «on a table wooden» → «on a wooden table»
    out = out.replace(/\byoung person (painter|baker|cook|musician|farmer|fisherman|sculptor|poet|writer|craftsman|blacksmith|carpenter|gardener|waiter|seller|student|cyclist|tourist|traveler)\b/gi, (m, w) => 'young ' + w);
    out = out.replace(/\b(on|in|at|under|over|beside) (a|an|the) (table|bench|chair|rock|shelf|floor|sofa|roof|wall|bed|boat|branch|board|street) ([a-z-]+)\b/gi, (m, pr, ar, nn, ad) => (ADJ_EN.has(ad.toLowerCase()) ? pr + ' ' + (ar.toLowerCase() === 'a' && /^[aeiou]/i.test(ad) ? 'an' : ar) + ' ' + ad + ' ' + nn : m));
    out = out.replace(/\bin (a|an|the) ((?:[a-z-]+ )?(?:table|bench|chair|rock|shelf|floor|roof|branch|sofa))\b/gi, (m, ar, rest) => 'on ' + ar + ' ' + rest);
    return { text: out, unknown };
  }

  /* ---------- API principal ---------- */
  function compose(P0, source, opts) {
    opts = opts || {};
    let P = P0;
    const raw = String(source || '').trim();
    const count = Math.min(4, Math.max(1, opts.count || P.variations || 1));
    const idxs = count === 1 ? [0] : count === 2 ? [0, 1] : [0, 1, 2, 3];
    const pre = !!opts.pre || isComposed(raw);
    const parsed = pre ? { core: raw, duration: null } : parseCommand(raw, P.media);
    const srcEn = looksEnglish(raw);
    const notices = [];
    EN = P.promptLang === 'en';
    try {
      let core = parsed.core;
      // duração digitada no briefing prevalece sobre a ficha (com aviso)
      if (!pre && P.media === 'video' && parsed.duration) {
        const did = durationId(parsed.duration);
        if (did !== (P.video || {}).duration) {
          P = Object.assign({}, P, { video: Object.assign({}, P.video, { duration: did }) });
          notices.push('A duração da ficha foi ajustada para ' + did.replace('+', '') + (did === '10s+' ? ' ou mais' : '') + ' porque o briefing pede ' + parsed.duration + ' segundos.');
        }
      }
      const ctx = detectContext(raw, core);
      // texto entre aspas na ideia (cartaz «Feira de Livros») vira texto exato da mídia
      if (!pre) {
        const qs = quoteSpans(core).map((x) => x.text);
        ctx.quoted = qs.join(EN ? '" and "' : '" e "');
        ctx.nQuoted = qs.length;
      }
      // paleta monocromática: pela ficha (sem cores específicas) ou pelo texto
      if (!(P.customColors || '').trim() && P.palette === 'pb') ctx.mono = true;
      if ((P.customColors || '').trim()) ctx.mono = false;
      const f = fold(withHints(raw));
      let { st, inferred } = resolveStyle(P, f, ctx);
      // layout, luz e clima de peça gráfica só valem quando o estilo não é de foto real
      ctx.design = !!(ctx.peca && ctx.main === 'peca' && !st.real);
      ctx.semTexto = !!(((ctx.neg && ctx.neg.texto) || /\b(?:no|without)\s+(?:any\s+)?(?:text|words|letters|lettering|captions?)\b/.test(fold(core || ''))) && !ctx.quoted && !(P.overlayText || '').trim());
      if (ctx.design && ctx.semTexto && st.id === 'design-grafico') st = styleIndex['design-grafico-st'];
      const avoid = avoidList(P, ctx);
      avoid.notices.forEach((n) => notices.push(n));
      const lightProbe = lightPhrase(ctx, P, 0);
      if (lightProbe.conflict) notices.push(lightProbe.conflict);
      // saída em inglês a partir de briefing em português: tradução offline do núcleo
      if (!pre && EN && !srcEn) {
        const tr = translateCore(core);
        core = tr.text;
        if (tr.unknown) notices.push('Algumas palavras do briefing não têm tradução offline e foram mantidas como digitadas. Revise o texto em inglês.');
      }
      const variations = idxs.map((pi, n) => {
        let text;
        if (pre) {
          text = raw;
          if (pi > 0) {
            const prevEn = EN;
            EN = looksEnglish(raw);
            text = appendEmphasis(raw, pi, ctx, P.media === 'video', P);
            EN = prevEn;
          }
        } else {
          text = buildVariation(P, core, ctx, st, avoid, pi);
        }
        return { index: n + 1, label: PROFILES[pi].label, text, words: countWords(text), chars: text.length };
      });
      return {
        variations,
        negative: avoid.terms.join(', '),
        notices,
        style: { id: st.id.replace(/-st$/, ''), label: st.label, inferred },
        core,
        params: P
      };
    } finally {
      EN = false;
    }
  }

  function recount(text) { return { words: countWords(text), chars: text.length }; }

  const api = { AI_IDS, compose, cleanCommand, parseCommand, detectContext, isComposed, recount, fold, PROFILES, inferStyle, translateCore, looksEnglish };
  g.StudioEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
