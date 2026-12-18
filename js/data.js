/* Estúdio de Prompts — dados estáticos (100% offline). */
(function (g) {
  'use strict';

  const ideas = {
    image: [
      { label: 'Criança e cachorro no parque', text: 'Faça uma imagem de uma criança brincando com um cachorro em um parque no verão', textEn: 'Make an image of a child playing with a dog in a park in the summer' },
      { label: 'Post de pet shop', text: 'Filhote de golden retriever recém-tomado banho, envolto em uma toalha amarela, em um pet shop acolhedor', textEn: 'A freshly bathed golden retriever puppy wrapped in a yellow towel, in a cozy pet shop' },
      { label: 'Capa de cibersegurança', text: 'Capa moderna de cibersegurança com um escudo digital translúcido, linhas de dados luminosas e clima corporativo tecnológico', textEn: 'Modern cybersecurity cover with a translucent digital shield, glowing data lines and a corporate tech mood' },
      { label: 'Wallpaper de celular', text: 'Paisagem minimalista de montanhas ao amanhecer, com névoa suave no vale e céu limpo no topo', textEn: 'Minimalist mountain landscape at dawn, with soft mist in the valley and a clear sky at the top' },
      { label: 'Cachorro em claymation', text: 'Um cachorro salsicha simpático usando um cachecol azul, feito de massinha de modelar, em uma sala aconchegante', textEn: 'A friendly dachshund wearing a blue scarf, made of modeling clay, in a cozy living room' },
      { label: 'Cidade em papercraft', text: 'Maquete de uma pequena cidade europeia feita inteiramente de papel recortado em camadas, com iluminação suave', textEn: 'Scale model of a small European city made entirely of layered cut paper, with soft lighting' },
      { label: 'Logo de cafeteria', text: 'Logo minimalista para uma cafeteria artesanal, combinando uma xícara de café estilizada e uma folha de grão, em fundo liso', textEn: 'Minimalist logo for an artisanal coffee shop, combining a stylized coffee cup and a coffee-bean leaf, on a plain background' }
    ],
    video: [
      { label: 'Cena cinematográfica na chuva', text: 'Crie um vídeo de uma pessoa segurando um guarda-chuva transparente e caminhando por uma rua de paralelepípedos, na chuva, à noite, com reflexos coloridos no asfalto', textEn: 'Create a video of a person holding a transparent umbrella and walking down a cobblestone street, in the rain, at night, with colorful reflections on the asphalt' },
      { label: 'Produto girando em estúdio', text: 'Gere um vídeo de um frasco de perfume de vidro âmbar girando lentamente sobre uma base de pedra escura, em estúdio limpo', textEn: 'Generate a video of an amber glass perfume bottle slowly spinning on a dark stone base, in a clean studio' },
      { label: 'Reel dinâmico de cafeteria', text: 'Vídeo curto de um barista preparando um espresso cremoso e despejando leite vaporizado com latte art em uma xícara de cerâmica', textEn: 'Short video of a barista preparing a creamy espresso and pouring steamed milk with latte art into a ceramic cup' },
      { label: 'Drone sobre montanhas ao amanhecer', text: 'Sobrevoo aéreo sobre picos de montanhas verdes cobertos por neblina dourada nos primeiros raios do amanhecer', textEn: 'Aerial flyover of green mountain peaks covered in golden fog in the first rays of dawn' }
    ]
  };

  const presets = {
    image: [
      { id: 'post-quadrado', label: 'Post quadrado', dim: '1080×1080 · margem segura', aspect: '1:1', prose: 'com margem segura preservada em todas as bordas' },
      { id: 'story-vertical', label: 'Story vertical', dim: '1080×1920 · respiro topo/base', aspect: '9:16', prose: 'com respiro generoso no topo e na base para os elementos da interface' },
      { id: 'capa-banner', label: 'Capa / banner', dim: '1920×1080 · espaço p/ título', aspect: '16:9', prose: 'reservando espaço livre para o título' },
      { id: 'logo', label: 'Logo', dim: '1024×1024 · fundo liso', aspect: '1:1', prose: 'centralizado sobre fundo liso, com ampla margem ao redor' },
      { id: 'wallpaper', label: 'Wallpaper', dim: '1080×1920 · topo calmo', aspect: '9:16', prose: 'com o topo calmo e pouco carregado para comportar relógio e ícones' },
      { id: 'thumbnail', label: 'Thumbnail', dim: '1280×720 · lê em miniatura', aspect: '16:9', prose: 'com o assunto grande e contraste forte para ler bem em miniatura' }
    ],
    video: [
      { id: 'reels', label: 'Reels / Shorts / TikTok', dim: '9:16 · foco central', aspect: '9:16', prose: 'com foco central e os elementos principais longe das bordas' },
      { id: 'youtube', label: 'YouTube / Cinema', dim: '16:9 · plano amplo', aspect: '16:9', prose: 'com espaço lateral generoso e amplitude de cenário' },
      { id: 'feed', label: 'Feed quadrado', dim: '1:1 · ação direta', aspect: '1:1', prose: 'com a ação direta ao centro do quadrado' },
      { id: 'anuncio', label: 'Anúncio de produto', dim: '9:16 · destaque limpo', aspect: '9:16', prose: 'com o produto em destaque sobre um cenário limpo' },
      { id: 'vinheta', label: 'Vinheta / Abertura', dim: '16:9 · espaço p/ título', aspect: '16:9', prose: 'deixando espaço livre para o título' }
    ]
  };

  const aspects = [
    { id: '1:1', label: 'Quadrado', short: '1:1', img: 'quadrada', vid: 'quadrado', margin: 'mantendo o assunto bem centralizado, com margens equilibradas' },
    { id: '9:16', label: 'Vertical', short: '9:16', img: 'vertical', vid: 'vertical', margin: 'deixando espaço respirável acima do assunto' },
    { id: '16:9', label: 'Horizontal', short: '16:9', img: 'horizontal', vid: 'horizontal', margin: 'deixando espaço lateral equilibrado ao redor do assunto' }
  ];

  /* Glossário dos 25 estilos. real = realça texturas dos materiais da cena. tv = variação para vídeo. */
  const styleGroups = [
    { id: 'foto', label: 'Foto e cinema', items: [
      { id: 'fotografia', label: 'Fotografia', real: true, tecnica: 'fotografia lifestyle realista', tv: 'filmagem lifestyle realista', acab: 'acabamento natural, lente nítida e textura orgânica detalhada' },
      { id: 'fotorrealista', label: 'Fotorrealista', real: true, tecnica: 'fotografia hiper-realista de alta definição', tv: 'filmagem hiper-realista de alta definição', acab: 'microtexturas fiéis, ótica precisa e profundidade de campo real' },
      { id: 'cinematografico', label: 'Cinematográfico', real: true, tecnica: 'cena cinematográfica em estilo de longa-metragem', acab: 'color grading refinado, profundidade dramática e granulação sutil de filme' },
      { id: 'retro', label: 'Retrô vintage', real: true, tecnica: 'fotografia analógica retrô vintage', tv: 'filmagem retrô com aspecto de vídeo analógico', acab: 'grão suave de película, tons levemente dessaturados e patina nostálgica' }
    ] },
    { id: '3d', label: '3D e artesanal', items: [
      { id: '3d-fofo', label: '3D fofo', tecnica: 'renderização 3D estilizada e fofa', acab: 'formas arredondadas, superfícies macias de toque fosco e brilho suave' },
      { id: '3d-animacao', label: '3D animação', tecnica: 'animação 3D de cinema moderno', acab: 'modelagem expressiva, iluminação volumétrica e materiais realistas estilizados' },
      { id: 'claymation', label: 'Claymation', tecnica: 'estética artesanal de claymation em massinha', acab: 'marcas sutis de modelagem manual, textura maleável e iluminação de estúdio stop-motion' },
      { id: 'papercraft', label: 'Papercraft', tecnica: 'arte em papercraft tridimensional', acab: 'camadas de papel recortado com fibras visíveis e sombras suaves entre os planos' },
      { id: 'low-poly', label: 'Low poly', tecnica: 'modelagem 3D low poly geométrica', acab: 'planos facetados limpos, arestas bem definidas e sombreamento minimalista' },
      { id: 'isometrico', label: 'Isométrico', tecnica: 'cena 3D em perspectiva isométrica', acab: 'diorama organizado, bordas nítidas e proporções de miniatura' },
      { id: 'feltro', label: 'Feltro', tecnica: 'estética artesanal em feltro costurado à mão', acab: 'fibras têxteis macias, pespontos delicados e aspecto acolhedor' }
    ] },
    { id: 'ilustracao', label: 'Ilustração', items: [
      { id: 'ilustracao', label: 'Ilustração', tecnica: 'ilustração digital editorial contemporânea', acab: 'traço expressivo, pintura limpa e composição equilibrada' },
      { id: 'anime', label: 'Anime', tecnica: 'ilustração em estilo anime japonês', acab: 'linhas precisas, cel shading vibrante e cenários atmosféricos luminosos' },
      { id: 'cartoon', label: 'Cartoon', tecnica: 'ilustração cartoon estilizada', acab: 'contornos marcantes, formas exageradas e cores sólidas expressivas' },
      { id: 'chibi', label: 'Chibi kawaii', tecnica: 'ilustração chibi kawaii fofa', acab: 'proporções miniaturizadas, expressões encantadoras e traços suaves' },
      { id: 'pixel', label: 'Pixel art', tecnica: 'arte em pixel art detalhada', acab: 'grade de pixels nítida, sombreamento por dithering sutil e charme clássico' },
      { id: 'aquarela', label: 'Aquarela', tecnica: 'pintura em aquarela tradicional', acab: 'transparências fluidas, manchas suaves de pigmento e textura de papel de algodão' },
      { id: 'pintura', label: 'Pintura', tecnica: 'pintura a óleo ou acrílica expressiva', acab: 'pinceladas visíveis, riqueza tonal e textura artística de tela' },
      { id: 'quadrinhos', label: 'Quadrinhos', tecnica: 'arte de histórias em quadrinhos', acab: 'arte-final em nanquim, hachuras marcantes e retículas sutis' },
      { id: 'grafite', label: 'Grafite', tecnica: 'arte urbana em grafite e spray', acab: 'traços dinâmicos, sobreposição de tinta, textura de muro e energia vibrante' },
      { id: 'surrealista', label: 'Surrealista', tecnica: 'arte surrealista onírica', acab: 'combinações imaginativas, perspectiva poética e acabamento refinado' },
      { id: 'cyberpunk', label: 'Cyberpunk', tecnica: 'arte cyberpunk futurista', acab: 'estética high-tech, reflexos metálicos e atmosfera urbana neon intensa' }
    ] },
    { id: 'design', label: 'Design', items: [
      { id: 'flat', label: 'Flat minimalista', tecnica: 'ilustração vetorial flat minimalista', acab: 'formas geométricas simples, áreas limpas de cor e ausência de ruído visual' },
      { id: 'sticker', label: 'Sticker', tecnica: 'design de adesivo (sticker) com corte em contorno', acab: 'contorno branco espesso, cores vivas, leitura imediata e acabamento limpo' },
      { id: 'logo', label: 'Logo / ícone', tecnica: 'design de identidade visual de logo profissional', acab: 'geometria equilibrada, formas vetoriais limpas e bom desempenho em qualquer tamanho' }
    ] }
  ];

  const livreStyle = {
    id: 'livre',
    label: 'Livre',
    tecnica: 'composição visual de acabamento natural e equilibrado',
    acab: 'cores fiéis, bom nível de detalhe e leitura clara'
  };

  const palettes = [
    { id: 'livre', label: 'Livre', sw: ['#B8B5C0', '#6E6C78'] },
    { id: 'vibrante', label: 'Vibrante', sw: ['#FF5E5B', '#FFBE0B', '#00BBF9'], prose: 'paleta vibrante de cores saturadas e contrastes vivos' },
    { id: 'pastel', label: 'Pastel', sw: ['#F7B2BD', '#CBE8E0', '#FDE4CF'], prose: 'paleta pastel de tons suaves e delicados' },
    { id: 'neon', label: 'Neon escura', sw: ['#1E1B2E', '#00F5D4', '#FF2A85'], prose: 'paleta escura com acentos de neon em ciano e magenta' },
    { id: 'terra', label: 'Terra', sw: ['#C87D55', '#E6B89C', '#7A8B68'], prose: 'paleta de tons terrosos quentes, como argila, areia e verde-musgo' },
    { id: 'pb', label: 'Preto e branco', sw: ['#141418', '#F2F2F5'], prose: 'paleta monocromática de preto e branco, com ricas variações de cinza' }
  ];

  const framing = [
    { id: 'auto', label: 'Automático' },
    { id: 'closeup', label: 'Close-up', prose: 'close-up expressivo' },
    { id: 'medio', label: 'Plano médio', prose: 'plano médio' },
    { id: 'aberto', label: 'Plano aberto', prose: 'plano aberto' },
    { id: 'aereo', label: 'Vista aérea', prose: 'vista aérea', angle: 'a câmera elevada olhando de cima para a cena' }
  ];

  const lighting = [
    { id: 'auto', label: 'Automática' },
    { id: 'dourada', label: 'Luz dourada de fim de tarde', lead: 'luz dourada e suave do fim de tarde', shadow: 'sombras longas e delicadas, com um brilho quente nos contornos' },
    { id: 'natural', label: 'Luz natural suave', lead: 'luz natural suave e difusa', shadow: 'sombras leves e transições de tom graduais' },
    { id: 'estudio', label: 'Estúdio limpo', lead: 'uma luz de estúdio limpa e controlada', shadow: 'realces definidos e sombras suaves bem moldadas' },
    { id: 'neon', label: 'Neon noturno', lead: 'luzes de neon noturnas em tons contrastantes', shadow: 'reflexos coloridos nas superfícies e sombras profundas' },
    { id: 'dramatica', label: 'Dramática', lead: 'iluminação dramática de forte contraste', shadow: 'sombras marcadas e realces direcionais' }
  ];

  const mood = [
    { id: 'auto', label: 'Automático' },
    { id: 'alegre', label: 'Alegre e leve', prose: 'alegre, leve e acolhedor' },
    { id: 'profissional', label: 'Profissional e limpo', prose: 'profissional, limpo e confiável' },
    { id: 'epico', label: 'Épico / cinematográfico', prose: 'épico, grandioso e cinematográfico' },
    { id: 'aconchegante', label: 'Aconchegante', prose: 'aconchegante, caloroso e íntimo' },
    { id: 'misterioso', label: 'Misterioso', prose: 'misterioso, enigmático e envolvente' }
  ];

  const video = {
    durations: [
      { id: '4s', label: '4s', prose: 'cerca de 4 segundos' },
      { id: '6s', label: '6s', prose: 'cerca de 6 segundos' },
      { id: '8s', label: '8s', prose: 'cerca de 8 segundos' },
      { id: '10s+', label: '10s+', prose: 'mais de 10 segundos' }
    ],
    cameras: [
      { id: 'estatica', label: 'Estática', prose: 'A câmera permanece estática e firmemente apoiada', k: 'estática e firmemente apoiada', kEn: 'static and firmly supported' },
      { id: 'panoramica', label: 'Panorâmica suave', prose: 'A câmera executa uma panorâmica suave e contínua', k: 'panorâmica suave e contínua', kEn: 'smooth, continuous pan' },
      { id: 'tracking', label: 'Acompanhamento / tracking', prose: 'A câmera acompanha a ação em um movimento de tracking', k: 'acompanhando a ação em tracking', kEn: 'tracking shot that follows the action' },
      { id: 'zoom', label: 'Zoom lento', prose: 'A câmera faz um zoom lento e gradual em direção ao assunto', k: 'zoom lento e gradual em direção ao assunto', kEn: 'slow, gradual zoom toward the subject' },
      { id: 'drone', label: 'Drone / orbital', prose: 'A câmera orbita o assunto em um movimento de drone', k: 'órbita de drone ao redor do assunto', kEn: 'drone orbit around the subject' },
      { id: 'mao', label: 'Câmera na mão', prose: 'A câmera na mão adiciona um leve movimento orgânico', k: 'câmera na mão, com leve balanço orgânico', kEn: 'handheld, with a gentle organic sway' }
    ],
    paces: [
      { id: 'lento', label: 'Lento / contemplativo', prose: 'lento e contemplativo' },
      { id: 'natural', label: 'Natural', prose: 'natural' },
      { id: 'dinamico', label: 'Dinâmico / rápido', prose: 'dinâmico e acelerado' }
    ],
    audios: [
      { id: 'none', label: 'Não especificar' },
      { id: 'ambiente', label: 'Som ambiente natural', prose: 'com o som ambiente natural da cena' },
      { id: 'trilha', label: 'Trilha suave', prose: 'acompanhado de uma trilha sonora suave ao fundo' },
      { id: 'narracao', label: 'Narração / diálogo', prose: 'acompanhado de narração ou diálogo em português do Brasil, em tom claro' }
    ]
  };

  const avoidChips = {
    common: [
      { id: 'sem-texto', label: 'sem texto', term: 'texto' },
      { id: 'sem-pessoas', label: 'sem pessoas', term: 'pessoas' },
      { id: 'sem-fundo', label: 'sem fundo poluído', term: 'fundo poluído' },
      { id: 'sem-marca', label: "sem marca d'água", term: "marca d'água" },
      { id: 'sem-maos', label: 'sem mãos deformadas', term: 'mãos deformadas' }
    ],
    video: [
      { id: 'sem-cortes', label: 'sem cortes bruscos', term: 'cortes bruscos' },
      { id: 'sem-tremor', label: 'sem tremor excessivo', term: 'tremor excessivo' },
      { id: 'sem-rosto', label: 'sem distorção facial', term: 'distorção facial' }
    ]
  };

  /* IA de destino: o formato do prompt muda conforme a escolha (e a mídia) */
  const AI_BASE = {
    universal: { label: 'Universal', hint: 'Texto natural que funciona bem em qualquer gerador.' },
    gpt: { label: 'GPT', hint: 'Parágrafo fluido e conversado, ideal para ChatGPT.' },
    gemini: { label: 'Gemini', hint: 'Frases diretas e ordenadas (assunto, local, câmera, luz), para Imagen.' },
    claude: { label: 'Claude', hint: 'Briefing em blocos rotulados, fácil de revisar e de reaproveitar.' },
    midjourney: { label: 'Midjourney', hint: 'Cláusulas visuais separadas por vírgula, com --ar e --no no final.' },
    flux: { label: 'Flux / SD', hint: 'Descrição objetiva da cena, com o prompt negativo em bloco separado.' },
    kling: { label: 'Kling / Runway', hint: 'Roteiro enxuto e cinematográfico: cena, câmera, ritmo, luz e clima.' }
  };
  const targetAIs = Object.keys(AI_BASE).map((id) => ({ id, label: AI_BASE[id].label, hint: AI_BASE[id].hint }));
  const targetAIsByMedia = {
    image: ['universal', 'gpt', 'gemini', 'claude', 'midjourney', 'flux'].map((id) => ({ id, label: AI_BASE[id].label, hint: AI_BASE[id].hint })),
    video: [
      { id: 'universal', label: 'Universal', hint: 'Texto natural que funciona bem em qualquer gerador de vídeo.' },
      { id: 'gpt', label: 'Sora / GPT', hint: 'Parágrafo fluido e conversado, ideal para Sora e ChatGPT.' },
      { id: 'gemini', label: 'Veo / Gemini', hint: 'Frases diretas e ordenadas (assunto, local, câmera, luz, ritmo), para Veo.' },
      { id: 'kling', label: 'Kling / Runway', hint: 'Roteiro enxuto e cinematográfico: cena, câmera, ritmo, luz e clima.' },
      { id: 'midjourney', label: 'Midjourney', hint: 'Cláusulas visuais separadas por vírgula, com --ar no final.' },
      { id: 'claude', label: 'Roteiro / Claude', hint: 'Briefing em blocos, com roteiro visual de câmera, ritmo e áudio.' }
    ]
  };

  const promptLengths = [
    { id: 'short', label: 'Curto' },
    { id: 'medium', label: 'Médio' },
    { id: 'full', label: 'Completo' }
  ];
  const mjStylize = ['default', '50', '250', '600'];
  const mjChaos = ['0', '15', '40'];

  /* ---------- vocabulário em inglês (saída 100% offline) ---------- */
  const en = {
    styles: {
      fotografia: { tecnica: 'realistic lifestyle photography', tv: 'realistic lifestyle footage', acab: 'natural finish, sharp lens and detailed organic texture' },
      fotorrealista: { tecnica: 'hyper-realistic high-definition photography', tv: 'hyper-realistic high-definition footage', acab: 'faithful micro-textures, precise optics and real depth of field' },
      cinematografico: { tecnica: 'a cinematic scene in a feature-film style', acab: 'refined color grading, dramatic depth and subtle film grain' },
      retro: { tecnica: 'retro vintage analog photography', tv: 'retro footage with an analog video look', acab: 'soft film grain, slightly desaturated tones and a nostalgic patina' },
      '3d-fofo': { tecnica: 'stylized, cute 3D rendering', acab: 'rounded shapes, soft matte surfaces and a gentle sheen' },
      '3d-animacao': { tecnica: 'modern 3D animated-film style', acab: 'expressive modeling, volumetric lighting and stylized realistic materials' },
      claymation: { tecnica: 'handmade claymation look in modeling clay', acab: 'subtle hand-sculpted marks, pliable texture and stop-motion studio lighting' },
      papercraft: { tecnica: 'three-dimensional papercraft art', acab: 'layers of cut paper with visible fibers and soft shadows between the planes' },
      'low-poly': { tecnica: 'geometric low-poly 3D modeling', acab: 'clean faceted planes, crisp edges and minimalist shading' },
      isometrico: { tecnica: 'isometric-perspective 3D scene', acab: 'a tidy diorama, sharp edges and miniature proportions' },
      feltro: { tecnica: 'handmade look in hand-stitched felt', acab: 'soft textile fibers, delicate stitching and a cozy feel' },
      ilustracao: { tecnica: 'contemporary editorial digital illustration', acab: 'expressive line work, clean painting and balanced composition' },
      anime: { tecnica: 'Japanese anime-style illustration', acab: 'precise lines, vibrant cel shading and luminous atmospheric backdrops' },
      cartoon: { tecnica: 'stylized cartoon illustration', acab: 'bold outlines, exaggerated shapes and expressive solid colors' },
      chibi: { tecnica: 'cute chibi kawaii illustration', acab: 'miniaturized proportions, charming expressions and soft lines' },
      pixel: { tecnica: 'detailed pixel art', acab: 'a crisp pixel grid, subtle dithering shading and classic charm' },
      aquarela: { tecnica: 'traditional watercolor painting', acab: 'fluid transparencies, soft pigment blooms and cotton-paper texture' },
      pintura: { tecnica: 'expressive oil or acrylic painting', acab: 'visible brushstrokes, rich tonal depth and artistic canvas texture' },
      quadrinhos: { tecnica: 'comic book art', acab: 'ink line art, bold hatching and subtle halftones' },
      grafite: { tecnica: 'urban graffiti and spray art', acab: 'dynamic strokes, layered paint, wall texture and vibrant energy' },
      surrealista: { tecnica: 'dreamlike surrealist art', acab: 'imaginative combinations, poetic perspective and a refined finish' },
      cyberpunk: { tecnica: 'futuristic cyberpunk art', acab: 'a high-tech aesthetic, metallic reflections and an intense neon urban atmosphere' },
      flat: { tecnica: 'minimalist flat vector illustration', acab: 'simple geometric shapes, clean color areas and no visual noise' },
      sticker: { tecnica: 'die-cut sticker design', acab: 'a thick white outline, vivid colors, instant readability and a clean finish' },
      logo: { tecnica: 'professional logo brand-identity design', acab: 'balanced geometry, clean vector shapes and strong performance at any size' },
      livre: { tecnica: 'a visual composition with a natural, balanced finish', acab: 'faithful colors, a good level of detail and clear readability' }
    },
    aspects: {
      '1:1': { img: 'square', vid: 'square', margin: 'keeping the subject well centered, with balanced margins' },
      '9:16': { img: 'vertical', vid: 'vertical', margin: 'leaving breathing room above the subject' },
      '16:9': { img: 'horizontal', vid: 'horizontal', margin: 'leaving balanced side space around the subject' }
    },
    presets: {
      'post-quadrado': 'keeping a safe margin on all edges',
      'story-vertical': 'leaving generous breathing room at the top and bottom for interface elements',
      'capa-banner': 'reserving free space for the title',
      logo: 'centered on a plain background with a wide margin around it',
      wallpaper: 'keeping the top calm and uncluttered to fit the clock and icons',
      thumbnail: 'making the subject large, with strong contrast so it reads well as a thumbnail',
      reels: 'keeping a central focus, with the key elements away from the edges',
      youtube: 'leaving generous side space and a wide sense of setting',
      feed: 'placing the action directly at the center of the square',
      anuncio: 'highlighting the product against a clean backdrop',
      vinheta: 'leaving free space for the title'
    },
    palettes: {
      vibrante: 'a vibrant palette of saturated colors and lively contrasts',
      pastel: 'a pastel palette of soft, delicate tones',
      neon: 'a dark palette with cyan and magenta neon accents',
      terra: 'a palette of warm earthy tones such as clay, sand and moss green',
      pb: 'a monochrome black-and-white palette with rich shades of gray'
    },
    framing: {
      closeup: { prose: 'an expressive close-up' },
      medio: { prose: 'a medium shot' },
      aberto: { prose: 'a wide shot' },
      aereo: { prose: 'an aerial view', angle: 'the camera raised, looking down at the scene' }
    },
    lighting: {
      dourada: { lead: 'soft golden late-afternoon light', shadow: 'long, delicate shadows, along with a warm glow on the edges' },
      natural: { lead: 'soft, diffused natural light', shadow: 'light shadows and gradual tonal transitions' },
      estudio: { lead: 'a clean, controlled studio light', shadow: 'defined highlights and softly shaped shadows' },
      neon: { lead: 'nocturnal neon lights in contrasting tones', shadow: 'colored reflections on the surfaces and deep shadows' },
      dramatica: { lead: 'dramatic high-contrast lighting', shadow: 'bold shadows and directional highlights' }
    },
    mood: {
      alegre: 'cheerful, light and welcoming',
      profissional: 'professional, clean and trustworthy',
      epico: 'epic, grand and cinematic',
      aconchegante: 'cozy, warm and intimate',
      misterioso: 'mysterious, enigmatic and engaging'
    },
    video: {
      durations: { '4s': 'about 4 seconds', '6s': 'about 6 seconds', '8s': 'about 8 seconds', '10s+': 'more than 10 seconds' },
      cameras: {
        estatica: 'The camera stays static and firmly supported',
        panoramica: 'The camera performs a smooth, continuous pan',
        tracking: 'The camera follows the action in a tracking shot',
        zoom: 'The camera makes a slow, gradual zoom toward the subject',
        drone: 'The camera orbits the subject in a drone move',
        mao: 'The handheld camera adds a gentle organic sway'
      },
      paces: { lento: 'slow and contemplative', natural: 'natural', dinamico: 'dynamic and accelerated' },
      audios: {
        ambiente: 'with the natural ambient sound of the scene',
        trilha: 'accompanied by a soft background soundtrack',
        narracao: 'accompanied by narration or dialogue in a clear tone'
      }
    },
    avoidChips: {
      'sem-texto': 'text', 'sem-pessoas': 'people', 'sem-fundo': 'cluttered background', 'sem-marca': 'watermarks',
      'sem-maos': 'deformed hands', 'sem-cortes': 'abrupt cuts', 'sem-tremor': 'excessive shaking', 'sem-rosto': 'facial distortion'
    }
  };

  g.StudioData = { targetAIs, targetAIsByMedia, promptLengths, mjStylize, mjChaos, en, ideas, presets, aspects, styleGroups, livreStyle, palettes, framing, lighting, mood, video, avoidChips };
})(typeof globalThis !== 'undefined' ? globalThis : this);
