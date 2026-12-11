# Avaliação do piloto de pronúncia — 100 palavras

Data: 2026-12-10

## Entrada

- Lote: `reports/pronunciation-pilot.tsv` / `reports/pronunciation-pilot.json`
- Cobertura do lote: 70 palavras presentes no CMUdict e 30 ausentes
- Divergência legado × CMU-convertido no lote: 53 das 70 palavras cobertas
- Revisões estruturadas:
  - `reports/pronunciation-pilot-review.tsv` — primeiro revisor
  - `reports/pronunciation-pilot-review-second.tsv` — segundo revisor

## Resultado dos revisores

O primeiro revisor sinalizou 50 linhas:

- 30 ausentes do CMUdict com proposta manual provisória;
- 14 evidências de erro grave do sistema legado em que a proposta CMU estava melhor;
- 3 correções de conversão ARPAbet → PT-BR;
- 3 correções de seleção de variante por classe gramatical.

O segundo revisor sinalizou 35 linhas:

- 2 correções de conversão;
- 3 correções de variante;
- 26 lacunas do CMUdict;
- 4 casos incertos.

Houve convergência nas correções estruturais principais: `close`, `record`, `addict`, `against` e `anyone`.

## Correções aplicadas e testadas

As correções sistemáticas claras foram incorporadas ao protótipo:

1. `G` antes de vogais frontais passa a ser grafado `gu` quando necessário:
   - `against`: `a-génst` → `a-guénst`
2. Sequência reduzida `AH0 W AH0` passa por suavização perceptual:
   - `actual`: `ék-tcha-ual` → `ék-tchu-al`
3. `AH2` passa a preservar a vogal STRUT/secundária:
   - `anyone`: `é-ni-uan` → `é-ni-uân`
4. Seleção de variante por classe gramatical:
   - `addict` substantivo → `AE1 D IH2 K T` / `é-dikt`
   - `abuse` substantivo explicitamente → `AH0 B Y UW1 S` / `a-biús`
   - `close` verbo e `record` substantivo já haviam sido corrigidos antes da consolidação
5. Correção de relatório:
   - a coluna `cmu` do TSV agora contém a variante efetivamente selecionada;
   - todas as variantes ficam na nova coluna `allVariants`.

Depois da regeneração do relatório, todas as 7 linhas aplicáveis/aplicadas do primeiro revisor batem com a recomendação.

## Casos ausentes do CMUdict

Os dois revisores cobriram as mesmas 30 palavras ausentes. Comparando as propostas:

- 18 tiveram recomendação PT-BR exatamente igual;
- 12 divergiram, a maioria por convenção ortográfica/perceptual (`-shít` × `-shit`, `-bôu` × `-bal`, `hai` × `ai`) e não necessariamente por discordância fonética profunda;
- 4 foram marcadas como incertas pelo segundo revisor: `achromatic`, `betroth`, `acidulous` e `hibiscus`.

Uma verificação independente pontual via `dictionaryapi.dev` confirmou algumas (`bleat`, `hibiscus`), mas também expôs risco de erro ou variação regional em outras. Exemplo relevante: a primeira proposta para `achromatic` (`ek-ra-má-tik`) parece omitir o núcleo `/oʊ/` presente na forma mais comum `/ˌækroʊˈmætɪk/`; a segunda proposta (`a-krôu-má-tik`) é mais plausível, mas ainda foi marcada como incerta.

Conclusão: agentes são úteis para gerar hipóteses e encontrar erros, mas não devem ser autoridade única para as 447 palavras ausentes do CMUdict. Mesmo quando dois agentes convergem, a divergência de convenção PT-BR precisa de uma política editorial explícita. Para casos incertos ou divergentes, é necessária fonte fonética independente ou revisão adicional.

## Padrões ainda não resolvidos

1. **Acento secundário em vogais como `AE2`**: o segundo revisor observou que `AE2` preserva /æ/ relativamente pleno em palavras como `abalone`, `adolescent` e `afternoon`. Ainda não há decisão editorial sobre marcar essa vogal com `é` mesmo quando a tônica primária está em outra sílaba.
2. **Ordem das variantes do CMUdict**: a ordem não é política confiável de frequência nem de classe gramatical. Heterônimos relevantes precisam de tabela curada por POS.
3. **Fallback para lacunas**: muitas ausências são compostos transparentes (`bedsheet`, `dustpan`, `hairpin`, `hangnail`) ou derivados produtivos (`-ment`, `-able`, `-ity`). Um fallback morfológico pode cobrir parte das 447 lacunas, mas ainda precisa ser projetado e validado.
4. **Convenção editorial PT-BR para finais silábicos**: propostas como `grí-dôu` × `grí-dal` e `bén-da-bôu` × `bén-da-bal` mostram que é preciso definir como representar `/əl/` final de forma consistente.

## Avaliação

### Para palavras cobertas pelo CMUdict

O piloto é favorável. O conversor inicial já produzia saídas claramente melhores que o legado nos benchmarks (`beady`, `sleepy`, `friendly`, `clearly`, `cherry`) e, após as correções aplicadas, não restaram divergências aplicáveis conhecidas nas linhas não-missing revisadas.

Recomendação: avançar para um segundo piloto ampliado de palavras cobertas pelo CMUdict antes de gerar as 6.553 transcrições. O próximo lote deve focar:

- heterônimos não curados;
- palavras com acento secundário;
- clusters consonantais e finais silábicos;
- uma amostra aleatória de controle.

### Para palavras ausentes do CMUdict

Ainda não há base segura para escala automática. A melhor estratégia é manter uma fila separada das 447 palavras e exigir concordância entre revisores/fonte independente, além de uma convenção editorial PT-BR documentada.

## Estado dos testes

- `pnpm test`: 28/28 passando após as correções
- Relatório regenerado com as saídas corrigidas e coluna `cmu` correta
