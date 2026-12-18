# Estúdio de Prompts

App em português que transforma uma ideia simples em um prompt organizado para gerar imagens e vídeos com IA.

O app cria e organiza prompts. Ele não gera imagens nem vídeos.

## O que faz

- Monta prompts de imagem no formato Universal, GPT, Gemini, Claude, Midjourney e Flux / SD, além de prompts de vídeo.
- Oferece estilos, paletas, formatos, variações e receitas salvas.
- Guarda os prompts em uma biblioteca com busca, favoritos e etiquetas.
- Exporta e importa a biblioteca em JSON.
- Tem modo claro e noturno e funciona sem internet depois da primeira visita.

## Privacidade

Tudo fica salvo no navegador de quem usa. O app não tem servidor próprio, conta nem rastreamento.

## Como abrir no computador

O app precisa de um servidor local simples. Com o Python instalado, rode na pasta do projeto:

```
python -m http.server 8000 --bind 127.0.0.1
```

Depois abra `http://127.0.0.1:8000` no navegador.

## Tecnologia

HTML, CSS e JavaScript puros, sem dependências e sem etapa de compilação.
