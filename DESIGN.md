# Design do Sherlocku

O jogo parece um dossiê aberto sobre uma mesa: a planta é o documento de trabalho, as pistas são depoimentos consultáveis e o carimbo muda quando o caso fecha. A navegação e os controlos continuam a ter o comportamento normal da web.

| Papel | Token | Valor |
| --- | --- | --- |
| Mesa | `--background` | `#f3efe5` |
| Papel | `--paper` | `#fcfaf4` |
| Texto | `--ink` | `#252d25` |
| Ações | `--forest` | `#263d32` |
| Seleção | `--sage` | `#e4e9dc` |
| Carimbo e exclusão | `--wine` | `#843e39` |

- Newsreader apresenta os nomes dos casos e os títulos; Manrope serve os controlos e os depoimentos. Ambas são servidas localmente.
- Na planta, paredes escuras separam divisões, janelas hachuradas interrompem as paredes e ícones Lucide identificam objetos. Os X manuais e automáticos são estados distintos. Coordenadas, nomes e objetos estão também disponíveis nas etiquetas acessíveis das células.
- Em ecrãs largos, a planta e o dossiê ficam lado a lado; em telemóveis passam a uma coluna. Em plantas densas, uma legenda numera as divisões sem tapar retratos ou cortar nomes. Os retratos junto à planta permitem selecionar pessoas sem voltar ao dossiê.
- Os retratos e a marca são SVG desenhados no projeto; não há dependência de imagens externas.
