# Sherlocku

Jogo de dedução em português de Portugal. Reconstrói uma cena do crime na planta e identifica o suspeito que estava a sós com a vítima. Inclui 50 casos originais (o primeiro é um tutorial), distribuídos por quatro dificuldades. As imagens dos casos de referência não estavam disponíveis; não se trata de uma transcrição desses casos.

## Jogar localmente

São necessários Node.js 22.12 ou posterior e npm.

```sh
npm ci
npm run dev
```

Abre o endereço indicado pelo Vite. Na investigação, seleciona uma pessoa e uma ferramenta: **Colocar**, **Excluir**, **Notas** ou **Apagar**. Lê o dossiê, preenche a planta e identifica o assassino em **Verificar caso**. O progresso e a opção de auto-bloqueio são guardados no `localStorage` do navegador. O jogo não precisa de servidor nem de conta.

## Geração e validação

```sh
npm run generate   # Atualiza src/data/levels.generated.json
npm run validate   # Valida a coleção e prova a unicidade de cada caso
npm test           # Testes do motor e das interações da grelha
npm run lint
npm run build      # Inclui a verificação de tipos e escreve dist/
npm run preview    # Serve o build para experimentação local
```

Os modelos e o gerador determinístico vivem em `src/generator/`. Cada pista é uma restrição tipada: `src/engine/text.ts` produz o texto em PT-PT e `src/engine/solver.ts` prova a solução por retrocesso, propagação e escolha do menor domínio. O browser carrega a coleção pré-gerada. O solver corre no browser apenas quando necessário para verificar ou dar dicas; as soluções não são incluídas no JSON.

Convenções para novos casos: as coordenadas internas começam em zero e aumentam para sul e para este. Por defeito só há uma pessoa por linha e coluna. Uma janela assinala uma parede e aplica-se às células ativas dos seus dois lados. Uma pista de centro aceita as células empatadas mais próximas do centro do retângulo que delimita a divisão; um canto exige duas paredes perpendiculares. O assassino só é válido quando a divisão da vítima tem exatamente dois ocupantes.

## Publicar no GitHub Pages

1. No repositório, abre **Settings → Pages → Build and deployment** e escolhe **GitHub Actions** como origem.
2. Faz merge da alteração em `main`. O workflow **Validate and deploy Sherlocku** valida e compila a aplicação, depois publica `dist/` no ambiente `github-pages`. Também pode ser executado manualmente a partir de `main`.
3. Usa o URL apresentado no ambiente `github-pages`. A base `./` do Vite permite servir a aplicação numa subpasta, como a de um repositório de projeto.
