# App de prévias (web, v1): design

## Intenção

Ter prévias prontas para o cliente no mesmo dia do trabalho, com poucos toques no iPhone e com o visual do Gustavo. A versão web é o app, porque não haverá conta de desenvolvedor da Apple.

## Objetivos

- Escolher as fotos da Canon RP e da R6 Mark II (marcadas com estrela e tocadas no seletor, que mostra o ★ na miniatura) e editá-las sozinho: exposição, balanço de branco e preset.
- Meta de qualidade: 16 de cada 20 fotos sem precisar de correção.
- Entregar JPEG pronto para o WhatsApp.

## Fora da v1

- Aprendizado com as correções, leitura da agenda, integração com o Prisma.
- Leitura de RAW, iPad, outros fotógrafos.
- Criar álbum no Fotos ou apagar originais (um app web não consegue).

## O que não pode acontecer

- Foto de cliente sair do iPhone, a não ser quando o Gustavo compartilha.
- O original ser alterado.
- A prévia ficar visivelmente diferente do visual do preset.

## Abordagens

| Abordagem | Ganho | Custo |
| --- | --- | --- |
| **A. Tudo no iPhone (escolhida)** | Grátis, funciona sem internet depois de aberto, fotos não saem do celular | Limitado pela velocidade e memória do Safari; tela precisa ficar aberta |
| B. Com servidor | Mais fidelidade ao Lightroom | Precisa de sinal, tem custo, fotos saem do aparelho |

O Gustavo escolheu a A.

## Passo 1: testes antes do app

1. **Seletor do Safari.** Uma página mínima que mostra, para cada foto escolhida, o modelo da câmera e a estrela (`xmp:Rating`). Testar com as duas câmeras.
   - Se a estrela não chegar: o Gustavo filtra as fotos com estrela antes de escolher, e o app aceita todas as escolhidas das duas Canon.
2. **LUT.** Gerar uma imagem de teste de cores, o Gustavo aplica cada preset no Lightroom e exporta em JPEG sRGB, e um programa no Mac cria dois arquivos `.cube` (colorido e PB).
   - Antes de exportar, desligar: vinheta, grão, textura, claridade, nitidez, redução de ruído, correção de lente, aberração cromática e o filtro embutido.
   - Comparar 20 fotos de luzes diferentes com a versão final do Lightroom. Realces e sombras são o ponto de maior risco. Se não passar, usar o método dos pares (30 a 50 fotos).
3. **Velocidade.** Editar 100 fotos no iPhone e medir tempo e estabilidade.

Câmera: RAW+JPEG, estilo Neutro, e transferir o JPEG.

## Fluxo

1. Abrir o app (ícone na tela inicial) e tocar em **Novo trabalho**.
2. Digitar o nome do trabalho. O nome pode ser editado depois.
3. Escolher as fotos. O app separa as da Canon e mostra quantas ignorou.
4. Tocar em **Gerar prévias**. A tela fica acesa até terminar.
5. Revisar, marcar PB, corrigir o que quiser.
6. **Compartilhar** (WhatsApp ou Salvar no Fotos) e **Finalizar trabalho**.

## Funções

- **Trabalhos:** tela inicial com capa, nome, data, quantidade e estado. Excluir um trabalho apaga só o que está no app.
- **Fotos novas:** entram no trabalho aberto, sem editar a mesma foto duas vezes.
- **Fotos do celular:** botão **Adicionar do celular**. Passam pela mesma correção e LUT.
- **PB:** por foto ou em várias. Pode manter a colorida e a PB.
- **Grão:** botão que liga e desliga, por foto ou em várias. Começa ligado nas PB (intensidade 28 e tamanho 30, como no preset) e desligado nas coloridas, onde usa a mesma intensidade se for ligado.
- **Vinheta:** aplicada automaticamente, com o valor de cada preset (-10 no colorido, -18 no PB).
- **Ajustes:** exposição, contraste, balanço de branco, realces e sombras. Copiar e colar entre fotos.
- **Suavidade:** ligada por padrão (12), para aproximar a pele e a cena das finais. Os realces começam em -60, preservando o detalhe dos brancos. Os dois podem ser ajustados.
- **Cor por câmera:** a correção automática tira um pouco de magenta e esfria levemente; mais na RP, metade na R6 Mark II.
- **Correção por cor:** nas coloridas, além do preset, vermelho (saturação -10, luminância -4), laranja (-13, +8) e amarelo (0, +20), medidos em 6 finais.
- **Antes e depois:** segurar o dedo na foto.
- **Recorte:** 4:5 e 9:16, e endireitar na mão com uma régua de giro.
- **Marca d'água:** opcional.
- **Excluir da prévia:** uma ou várias fotos.

## Visual

Cinza neutro escuro, botões e controles deslizantes inspirados no Lightroom, sem copiar marca ou ícones da Adobe. As fotos são o único elemento com cor forte.

## Restrições técnicas

- Página estática em serviço gratuito. O código fica público no GitHub; fotos e LUTs ficam só no iPhone (as LUTs são importadas no app).
- Saída em JPEG sRGB, cerca de 2048 px no lado maior, com o nome do trabalho no arquivo. O tamanho final sai de um teste de envio.
- O Safari pode apagar dados guardados. O app não é arquivo: os originais continuam no Fotos e no cartão.

## Fica a critério de quem construir

- Linguagem e bibliotecas.
- Regras de correção automática de exposição e balanço de branco, ajustadas com as fotos de teste.
- Disposição exata das telas, a aprovar em protótipo.
