# Testes que dependem do Gustavo

As telas do app (tarefa 8 em diante) só começam depois dos três resultados.

## 1. Estrela no seletor (probe.html)

No iPhone, na mesma rede do Mac, abrir `probe.html` e escolher fotos das duas câmeras, com e sem estrela.

Resultado (26/12/2026, RP): o JPEG baixado do RAW pelo Camera Connect traz o modelo e o tamanho cheio (6240×4160), mas nenhum campo de estrela dentro do arquivo. A estrela aparece no app Fotos (Classificação), que a guarda na biblioteca; o navegador só recebe o arquivo. O app aceita todas as fotos das duas Canon; a seleção pela estrela é feita antes, pelo Gustavo. As miniaturas do seletor mostram a estrela, e o Gustavo toca nas marcadas. A R6 Mark II ainda não foi testada.

## 2. LUT dos presets

Importar `teste-de-cores.png` no Lightroom. Aplicar o preset e desligar vinheta, grão, textura, claridade, nitidez, redução de ruído, correção de lente, aberração cromática, o filtro embutido e a nitidez de saída. Exportar em JPEG, sRGB, qualidade 100, tamanho original. Fazer uma vez com o Base e outra com o PB.

Resultado (26/12/2026): `colorido.cube` e `pb.cube` gerados, blocos limpos (1,47 e 0,52; limite 2). Fidelidade da cor ainda não comparada: sai no teste 3.

## 3. Velocidade e cor (bench.html)

No iPhone, com os dois `.cube` e 100 fotos. Passa se terminar em até 5 minutos sem recarregar. Para a cor, marcar **Sem correção automática** e comparar 20 prévias com o mesmo JPEG da câmera com o preset no Lightroom. Depois, desmarcar e ver a correção automática: meta de 16 em 20 sem ajuste.

Resultado da velocidade (26/12/2026): 1,15 s por foto em 10 fotos, cerca de 2 minutos para 100. Passou. Antes da otimização eram 3,75 s. Uma rodada de 50 terminou sem recarregar; a de 100 não foi feita.

Resultado da cor (26/12/2026, 6 fotos): o app sem correção automática difere 2,7 a 3,9 níveis (de 255) do preset no Lightroom sobre o mesmo JPEG. A correção automática bateu no limite de +1 ponto em 5 das 6 e deixou a foto 2 clara demais; falta o julgamento do Gustavo. As 6 fotos de câmera (1920×1280) vieram sem fabricante e modelo: confirmar como foram baixadas.

## Ajuste da correção automática (26/12/2026)

Regras atuais, ajustadas contra 6 finais de um mesmo casamento (pouca amostra): clareia pela mediana até +1 ponto, sem deixar o 95º percentil passar de 230; balanço de branco só pelos tons quase neutros, com metade da força. A foto 2 deixou de estourar. As fotos 1 e 4 continuam mais escuras que a final, e o balanço de branco não reproduz as escolhas foto a foto da final.

Depois, a pedido do Gustavo: realces -25 e suavidade 60 por padrão, mediana 0,43 e teto 220. Velocidade com a suavidade ainda não medida no iPhone.
