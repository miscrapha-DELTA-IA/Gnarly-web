# GNARLY Stem Splitter — checkpoint de engenharia

O PR Web #170 depende do #169 e inclui a superfície compacta do #166. O PR NightcoreLab #210 depende do #209, sobre o #208. O #164 foi mesclado. O #165 continua separado. As duas branches de integração são feat/automatic-progressive-guardian e feat/adaptive-onnx-guardian. Não mesclar em produção com base neste checkpoint.

## Uso no PC

Abra o preview no Edge ou Chrome do computador do Guardian. Em Música → Stems, escolha **Conectar Guardian local**, selecione apenas a pasta Guardian Stems dentro de GNARLY_StemLab e confirme as permissões de leitura e edição. Abra o Stem Player e reproduza uma gravação local ou offline. A preparação inicia após o evento de reprodução e um atraso de 1,5 s. A autorização da pasta dura a sessão do navegador. As quatro barras aceitam níveis durante a preparação. Cada analisador recebe o sinal após o fader.

## Instalação e retorno

Na branch feat/adaptive-onnx-guardian de NightcoreLab, em PowerShell do usuário:

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\pc-node\stem-engine\install-sidecar.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\pc-node\stem-engine\install-sidecar.ps1 -Rollback
~~~

O segundo comando retorna à versão anterior registrada ou remove a inicialização do sidecar na primeira instalação. O instalador usa a venv existente, copia o código para uma versão privada, verifica hashes e heartbeat e cria um atalho no login. O serviço principal continua na tarefa GNARLY Guardian Audio Node. Os registros ficam em GNARLY_StemLab/stem-sidecar.log e hybrid-cache-v1/last-error.json. O orçamento padrão de 512 MiB pode ser ajustado em stem-settings.json com a chave cache_mib (32–4096).

## Implementação

O supervisor mantém uma solicitação por vez. O worker ONNX usa prioridade reduzida e Job Object do Windows. Há quatro sessões residentes com memória suficiente; sob pressão entra o caminho sequencial de uma sessão. As primeiras inferências reais aquecem as sessões. O supervisor libera sessões residentes após cerca de 40 s ociosos ou sob pressão. O cache SQLite publica em uma transação as quatro fontes FLAC PCM24, hashes e cauda de overlap. A identidade inclui o SHA-256 original, revisão e hashes dos pesos, runtime e contrato DSP. Janelas de 10 s têm passo de 9 s, overlap de 1 s e posições em amostras. O ganho comum de armazenamento é revertido no player. O mixer agenda as quatro fontes no mesmo AudioContext e programa o retorno à faixa original. Velocidade diferente de 1 com preservação de pitch usa o áudio original.

## Medições locais

Ryzen 5 5500U, 6 núcleos e 12 threads, 7,35 GiB utilizáveis, Radeon integrada com driver 31.0.21925.2001. A venv tem Python 3.11, ONNX Runtime 1.32, NumPy 2.4.6 e FFmpeg 9.0.2 via imageio-ffmpeg. CPUExecutionProvider executou a separação. DirectML e CUDA não aparecem na lista dessa instalação.

Em 180 s de música real, o processo residente aquecido levou 60,36 s (RTF 0,335), publicou o primeiro trecho em 3,19 s e atingiu 376,54 MiB de working set. A próxima consulta integral ao cache levou 0,323 s. Houve zero milissegundos de recarga de modelos nas execuções quentes. A primeira separação de 10 s em processo frio levou 11,09 s. O caminho sequencial mediu 89,60 s em 180 s (RTF 0,498). São medições do worker e cache, excluindo navegador. A mediana sequencial em 30 s foi 15,92 s em três execuções, contra 12,996 s do baseline histórico. Relatar p95 dessas amostras seria inadequado.

Os testes de referência usaram três excertos MUSDB18 autorizados. O SI-SDR vocal variou de 4,24 a 13,14 dB; o baixo chegou a −14,77 dB. Reconstrução, isolamento e escuta são critérios distintos. O caminho FP16 encontrou 64.568 valores não finitos no baixo de uma janela real. A revisão de recuperação recalcula as quatro máscaras na mesma escala reduzida, mantendo o espectro original para síntese. Na janela problemática a escala 0,5 recuperou todas as amostras, com residual de −142,21 dB. Os tempos da tabela antecedem essa correção, que altera a identidade do cache.

## Transporte remoto e homologação

O PR #210 acrescenta ao Render um relay com autorização do PC Node, convite temporário de dez minutos vinculado ao hash de uma gravação e até dois pacotes comprimidos retidos por sessão. O PC faz conexões de saída e publica somente o segmento solicitado. share_stems.py requer a seleção explícita de uma gravação. O telefone precisa ter a cópia exata local. O frontend recebe apenas a capacidade temporária do convite. A rota depende da implantação desse backend. O pacote .gstem também pode ser aberto localmente sem o relay.

O Edge demonstrou os quatro starts no mesmo instante, alterações dos faders, pausa e retomada na versão precursora #165. No #170, a primeira tentativa automática reproduziu uma corrida entre leitura do navegador e substituição atômica no Windows. A correção reabre o arquivo antes de tentar novamente e mantém a validação de hash. Consultar o resultado do último ensaio no relatório da sessão. A suíte executada passou em 788 testes Web, 76 testes do PC Node, oito testes do laboratório e dois testes do relay. Os números se referem às suítes executadas, não ao CI de todas as branches.

## Próxima validação

1. Medir TDR pareado, deriva no dispositivo de saída, underruns e LEDs por fonte com o mesmo arquivo e alternância de track, seek e efeitos. O teste automatizado de navegador usa saída silenciada.
2. Homologar o relay em backend de preview autorizado e em Safari/iPhone físico, incluindo expiração, perda de rede e retomada. Validar Chrome Windows separadamente.
3. Repetir 180 s em condições controladas e medir CPU/GPU e memória compartilhada. O alvo de 30 s continua em aberto. Não atribuir ao GPU o consumo total do navegador.
4. Avaliar outros motores somente com pesos licenciados, runtime isolado e as mesmas referências. Demucs, MDX-Net, Open-Unmix, RoFormer, Windows ML/OpenVINO e DirectML não têm benchmark comparável neste PC.
## Resultado do reteste do preview

O Edge executou o build ed04651 em https://ae561c43.gnarly-web-pages.pages.dev com o sidecar f750f60 instalado. Após parear a pasta e selecionar a gravação, o player iniciou a solicitação automaticamente. Os quatro stems ficaram disponíveis 1,742 s após observar a solicitação e 5,573 s após iniciar a importação. O cache já continha trechos dessa gravação. O ensaio confirmou as quatro barras em zero após Home, medição pós-fader ativa, pausa, retomada e cancelamento. O navegador registrou grupos de quatro partidas agendadas no mesmo AudioContext e nenhum erro JavaScript não tratado. A saída estava silenciada. Continuam pendentes escuta, TDR comparativo, teste físico do iPhone e deploy do relay Render. O CI do Worker deve ser investigado antes de produção; o preview Pages foi servido e testado.

## Revisão de fidelidade, desempenho e mobilidade de 29/11/2026

O preview de aplicação testado é https://a19bac93.gnarly-web-pages.pages.dev. O PR Web #170 integra os commits b212ca4 e 9dd2694 da carcaça opaca do #166. O último commit visual encontrado no #166 foi 9dd2694. O #170 continua empilhado no #169. O #210 continua sobre o #209. Nenhum merge em main. O Workers Build precisava de configuração de preview com Durable Object isolado e de executar o build que gera dist. As alterações ficam em wrangler.jsonc. A branch de preview não recebe o bucket R2 de produção.

### O que aconteceu com o baixo

A avaliação local usou os mesmos três excertos estéreo MUSDB18 de 299.880 quadros a 44,1 kHz e as streams de referência 4, 1, 2 e 3 (voz, bateria, baixo e outros). Os quatro modelos têm a identidade conferida por SHA-256. Uma STFT periódica de Hann é compartilhada. A entrada tem eixos canal, split, tempo e frequência. As estimativas reais de magnitude geram máscaras de potência sobre a fase original do mix. Não há estimativa de fase pelo modelo. A comparação independente usou somente a rede de baixo KUIELab MDX-Net leaderboard A, FFT 16384, hop 1024, sem Mixer e sem ensemble Demucs. Os valores são SI-SDR estéreo global em dB.

| Excerto | Voz GNARLY | Bateria GNARLY | Baixo GNARLY | Outros GNARLY | Baixo Spleeter FP32 | Baixo MDX |
|---|---:|---:|---:|---:|---:|---:|
| The Districts – Vermont | 5,10 | 0,59 | −14,77 | 6,75 | −14,78 | −4,49 |
| ANiMAL – Clinic A | 4,24 | −3,65 | 7,94 | −1,16 | 7,94 | 12,97 |
| Cristina Vane – So Easy | 13,14 | 10,35 | −2,67 | 0,93 | −2,67 | −0,05 |

Em Vermont, o baixo de referência tem −51,04 dBFS RMS e a estimativa −76,14 dBFS. O ganho projetado na referência é 0,010. A defasagem de pico na faixa de ±1024 amostras foi de 5 amostras. Em Clinic A o ganho foi 0,866 e a defasagem foi zero. Os três comparativos apontam supressão excessiva pelo separador em material difícil. A precisão FP32 sozinha preservou o problema. A avaliação de seis segundos por música é sensível à atividade de cada instrumento. Os arquivos rc-quality-*.json em outputs contêm SDR, SI-SDR, SI-SIR instantâneo por projeção, coeficientes de vazamento e RMS por fonte. Essa projeção não implementa os filtros temporais do BSS Eval. rc-alignment.json isola a banda até 160 Hz. Os sete WAVs FLOAT em listening/<faixa>/fp16 têm ganho comum. A mixagem recombinada é a soma dos quatro resultados. Não publicar o áudio de avaliação nos repositórios.

### Falha numérica corrigida

A janela problemática apresentou 64.568 valores inválidos no baixo. Na recuperação anterior, mesmo com a mixagem reconstruída, a energia da diferença relativa ao FP32 foi −0,016 dB na bateria e −2,99 dB no baixo. A revisão v4 libera as sessões FP16 e repete todos os modelos no ganho original, com pesos FP32 da mesma revisão, hash conferido e apenas uma sessão de recuperação por vez. Na janela afetada, as quatro saídas coincidiram amostra por amostra com FP32. Uma segunda saída inválida ou um peso divergente interrompe a publicação. A chave v4 isola os caches gerados com o algoritmo anterior. rc-recovery-fp32.json documenta o desvio anterior e rc-recovery-v4.json documenta a correção. O campo fp16 nesse último relatório designa a chamada iniciada em FP16. Seu campo interno precision registra o fallback efetivo.

### Desempenho e uso

Os valores de 60,36 s e 323 ms acima são históricos. O novo baseline CPU v3 processou 180 s em 114,17 s, com 6,06 s até a primeira publicação, 374,74 MiB de pico e cache completo em 567 ms. A máquina compartilhava recursos com outras tarefas e não forneceu temperatura controlada. A execução v4 com pressão retomou um cache parcial (9 das 20 janelas no último passe). Não contabilizar os 72,32 s desse passe como uma separação integral fria. O comparativo isolado usa ONNX Runtime DirectML 1.24.4 para os dois providers, 2 threads e cache descartado entre processos. Os pesos FP32 são usados em recuperação. O runtime instalado do Guardian continua em CPU. O arquivo benchmark_provider.py do NightcoreLab aceita uma gravação, --provider cpu ou dml e --report apontando para um arquivo novo. Ele cria o cache em pasta temporária e exclui essa pasta ao terminar.

O teste de compressão FLAC em Clinic A confirmou PCM decodificado idêntico para os quatro níveis. O nível 0,4 reduziu o tempo mediano de escrita das quatro fontes de 315 para 185 ms e aumentou o total de 4.376.232 para 4.489.716 bytes. O worker usa esse nível quando a versão de soundfile o suporta e verifica o PCM após decodificar. A tentativa de compartilhar o vetor de normalização de overlap na iSTFT produziu áudio idêntico, mas foi mais lenta no ensaio alternado e ficou fora do worker. rc-dsp.json e rc-flac-level.json preservam as amostras de tempo.

O PC prepara somente o primeiro segmento da próxima gravação offline quando ela também existe na biblioteca local do Guardian, a faixa atual foi concluída, há capacidade ociosa e o worker continua residente. O navegador envia hash e tamanho da próxima gravação. O worker não expulsa outras gravações para fazer prefetch. O próximo pedido normal usa a mesma identidade e retoma a janela 1. Alterações da fila e da reprodução invalidam a indicação. A queda de RAM precisa durar dois segundos para retirar um worker residente ocioso, exceto abaixo de 128 MiB, e há espera de 30 s antes de nova tentativa residente após pressão. A pasta autorizada é lembrada em IndexedDB. No carregamento, o navegador consulta permissão e o heartbeat. O botão Conectar Guardian local permite reconectar quando o navegador exige gesto.

### Relay e iPhone

O Render My Workspace contém o serviço NightcoreLab em main e um preview de outro produto. Não havia backend GNARLY de preview. O ensaio integrado rodou as rotas FastAPI em loopback e o frontend Pages no Edge. O roteamento de teste substituiu somente o destino dos pedidos ao relay. Houve interrupção de rede injetada, reconexão, respostas 202 e 200, quatro partidas sincronizadas, pausa e seek. Convites são limitados ao hash exato, expiram em dez minutos e ficam vinculados ao primeiro navegador que os utiliza. O navegador mantém a prova de vinculação apenas em memória e volta a usá-la em reconexões. Revogar o convite remove o acesso. A primeira abertura de um convite vazado antes do destinatário continua sendo um risco de uma capacidade ao portador. Nenhum token real foi usado no ensaio.

O WebKit Playwright 27.2 no Windows abriu o preview e declarou suporte a FLAC, mas não expôs AudioContext. As verificações de quatro fontes nesse runtime ficaram bloqueadas. Não há homologação física. O teste de codecs no FFmpeg em Clinic A totalizou 4.419.189 bytes em FLAC24, 2.099.866 em FLAC16, 446.861 em AAC 128k e 509.888 em Opus 128k. Todos os quatro arquivos de cada formato decodificaram para o número esperado de amostras nesse decoder. Latência, sincronismo e decodificação em Safari real precisam ser medidos antes de mudar o transporte.

**Teste de até quatro minutos no iPhone.** Salve clinic-a.wav e clinic-a.gstem, da pasta de evidências iphone-local, no app Arquivos. Abra o preview no Safari, importe o WAV, escolha o Stem Player e toque em reproduzir. Em Música → Stems, use Abrir pacote Guardian e selecione o .gstem. Zere a voz, depois a bateria, e confira cada mudança ao ouvir. Busque a posição 11 s, pause, retome e bloqueie a tela por cinco segundos. Ao retornar, verifique posição, continuidade e reação dos quatro faders. O par contém o mesmo excerto repetido três vezes para atravessar duas fronteiras de segmento. Esse roteiro testa o pacote e o áudio no aparelho. Para testar entrega ao vivo ainda é necessário um backend de preview com token próprio, autenticação do PC e CORS do preview Web.

### Instalação, rollback e evidências

Use a branch feat/adaptive-onnx-guardian e os comandos de PowerShell da seção Instalação e retorno. A instalação confere os quatro pesos FP32 de recuperação (cerca de 157 MB no total) e obtém os ausentes na revisão fixada. Nesta máquina já estão disponíveis em GNARLY_StemLab/models. O rollback retorna à instalação imediatamente anterior. Para voltar a um commit específico, execute o instalador do checkout correspondente. O runtime do benchmark DirectML permanece em work/directml-isolated, separado da venv usada pelo sidecar.

Na pasta local da tarefa, outputs preserva os relatórios e work preserva os scripts rc-quality.py, rc-mdx.py, rc-alignment.py, rc-codecs.py, rc-tdr.cjs e rc-relay-e2e.py. Os arquivos de modelo não entram no Git. Nos relatórios, memória do processo é working set máximo e não inclui uma estimativa de VRAM. Não promover como RC até validar som e continuidade no aparelho, qualidade de baixo em mais gravações, pressões de recurso durante a reprodução e relay em preview público dedicado. Modos de velocidade diferente de 1 com preservação de tom continuam usando a gravação original.


### Comparativo no Ryzen e estado da promoção

Mesma gravação de 180 s, cache novo por processo, quatro sessões residentes e duas threads por sessão. Os números abaixo usam o mesmo runtime isolado 1.24.4 e o FLAC padrão anterior à mudança de nível. Cada execução começou com um ensaio de 30 s que aqueceu o motor. O cache integral foi consultado em seguida.

| Provider | 30 s, motor frio | Primeiro trecho frio | 180 s, motor quente | Primeiro trecho quente | RTF | Pico do processo | Cache de 180 s |
|---|---:|---:|---:|---:|---:|---:|---:|
| CPU | 24.06 s | 8.00 s | 140.75 s | 6.53 s | 0.782 | 375.0 MiB | 1605 ms |
| DirectML | 9.01 s | 4.27 s | 33.92 s | 2.61 s | 0.188 | 391.7 MiB | 343 ms |

No outro ensaio integral em DirectML foram 38,93 s para 180 s (2,26 s até o primeiro segmento). As três referências musicais mantiveram a mesma limitação de isolamento. O maior desvio no SI-SDR do baixo em relação ao CPU foi 0,11 dB. O profiler do modelo de baixo confirmou operadores no DmlExecutionProvider. A primeira tentativa em pressão ficou suspensa. A memória compartilhada da GPU não foi isolada. Nenhum dos ensaios estabelece p95, equivalência perceptual ou mudança segura do provider padrão.

No primeiro comparativo DirectML de 33,92 s, as somas foram 9,75 s de inferência, 9,88 s de síntese, 8,28 s de codificação mais verificação, 2,21 s de STFT e tensores, 1,50 s de escrita e 0,59 s de overlap. O restante inclui decodificação, identificação e outros custos. Os ensaios CPU com 1–4 threads e cache parcial estão em rc-threads.json. A última repetição foi interrompida sob pressão. O ensaio de TDR alternou as superfícies em quatro pares. Os trials Stem não agendaram fontes dentro dos 7,5 s observados sob pressão, então não é possível confirmar a meta de 100 ms com inferência ativa. Sem medição térmica, de saída física ou de custo do background animado. INT8, OpenVINO, Windows ML e preservação de pitch nas quatro fontes seguem experimentais sem validação comparável.

No Edge de desktop, o fixture de 20,4 s com cache completo ficou utilizável em 6,977 s após a importação, 3,534 s após playing e 1,600 s após a solicitação observada. Na tentativa anterior, sob pressão e com cache frio, a gravação chegou ao fim antes de os stems ficarem disponíveis. A tentativa de retomar no harness foi interrompida por uma pausa. Não contar esse caso como sucesso de latência. A reprodução do pacote móvel no Edge teve quatro fontes, seek e status de disponibilidade. O rollback real selecionou a versão anterior, a reinstalação retornou heartbeat e o hash do worker foi conferido (rc-rollback.json).

Verificação local: 790 testes Web, 76 testes na venv do PC Node, dez testes no StemLab e dois testes do relay. O workspace Render foi consultado sem provisionar serviços. A instalação do sidecar, os testes e os benchmarks não promoveram alterações em produção.
Após instalar o nível FLAC 0,4, uma execução adicional completa em DirectML processou 180 s em **33,20 s** (RTF 0,184), com primeiro trecho quente em **1,94 s**, pico de **369,32 MiB** e cache integral em **683 ms**. Os 30 s em processo frio levaram 9,68 s, com primeiro trecho em 5,73 s. A meta de 2 s ocorreu nessa execução. As metas de 30 s totais, 350 MiB e cache abaixo de 200 ms continuam abertas. O JSON é rc-final-dml.json. A diferença entre execuções inclui variabilidade do host e não mede isoladamente o efeito do FLAC.

## Integração progressiva do Guardian com a RC2

A branch `feat/guardian-pcm-integration` parte de `96316359` do PR #172. O PR #173 aponta para essa branch RC2. A implementação reaproveita o protocolo de pasta e relay do Web #170, a superfície opaca do #166 e o sidecar do NightcoreLab #210 (`68f8e159`). O fluxo de nuvem continua manual. Nenhum teste desta integração solicitou separação ao Hugging Face.

### Reprodução e pareamento

No preview, use `?audio-v2=1`, escolha o Stem Player e, em Música, clique em **Conectar Guardian local**. No Edge ou Chrome, autorize a pasta `GNARLY_StemLab/Guardian Stems`. Importe um arquivo local ou selecione uma cópia offline. O navegador lembra o handle em IndexedDB e reconsulta a permissão. Uma gravação correspondente no PC evita recopiar o original. O teste no PC usou saída silenciada.

O elemento nativo inicia a faixa. O motor prepara o ring com o original na posição corrente. Depois de pré-carregar, pausa a saída nativa e adota a posição do elemento dentro do intervalo já residente. Há um único worklet e uma saída estéreo. O leitor assíncrono verifica o SHA-256 da gravação, timeline e hashes dos quatro FLACs. Entrega oito canais na ordem voz, bateria, baixo e outros. Se o segmento ainda não chegou, o leitor entrega o original. Uma máscara de transição no ring encaminha o sinal original fora dos faders e mantém inativos os medidores sem stems. O transporte aplica a mesma seleção de grãos WSOLA aos oito canais e usa o master DSP da RC2. O feeder respeita os créditos e a época de stream. A leitura em segundo plano mantém no máximo três segmentos decodificados e limita a antecedência da alimentação progressiva. A aba guarda apenas o identificador do seu pedido de pasta para recuperar o lease após reload. O relay mantém a prova do convite em memória e não recebe credenciais do PC no frontend.

A leitura direta do WAV a 44,1 kHz é incremental. Para outros sample rates e formatos comprimidos, a integração usa o decoder do navegador a 44,1 kHz com teto conservador de 32 MiB de entrada e 64 MiB de PCM decodificado. Divergências de tamanho ou duração deixam o original em reprodução. O caminho ao vivo herda as limitações da RC2 em segundo plano e na tela bloqueada. A persistência principal é o SQLite no PC. Não há cache persistente de segmentos de um convite no telefone.

### Resultados observados no Ryzen 5 5500U

| Medida | Resultado |
|---|---:|
| CPU instalado, arquivo de 30 s, motor frio, cache vazio | 23,38 s |
| Primeiro segmento frio de 30 s | 8,70 s |
| CPU instalado, faixa de 180 s, motor aquecido, cache vazio | 95,37 s |
| Primeiro segmento quente de 180 s | 7,07 s |
| RTF, pico de working set e leitura integral do cache de 180 s | 0,530 / 378,09 MiB / 390 ms |
| Edge com cache, primeiro RMS real após início nativo, quatro execuções | 4,64–8,71 s |
| TDR mediano original (importação até playing), superfície clássica / Stem | 312 ms / 221 ms |
| Diferença mediana pareada de TDR, quatro pares | −39 ms |

O maior aumento individual do TDR foi 1,75 s. O resultado não demonstra estabilidade do limite de 100 ms. O benchmark do worker mede até a publicação no cache; o de navegador inclui pareamento já concedido, handoff, leitura, SHA, decodificação e alimentação do ring. Não comparar diretamente com a disponibilidade de faders do mixer anterior. O teste de 180 s usou as 20 janelas e a estratégia v4, sem alteração do backend ONNX para esta integração. O ensaio experimental anterior de DirectML chegou a 33,20 s e permanece separado do runtime instalado. O pior SI-SDR do baixo, −14,77 dB, foi reproduzido em FP32 e melhorou para −4,49 dB com a rede de baixo MDX no mesmo excerto. A recuperação numérica v4 repetiu em FP32 as quatro fontes na janela problemática e coincidiu com a referência integral FP32.

No Edge com o Guardian local, houve RMS pós-fader real, mute independente do baixo, pausa, retomada, seek, Speed 1,25×, Bass 6 dB, Reverb 0,2 e troca para modo tape. A seleção da próxima faixa voltou a iniciar o original. Nenhum snapshot observado mostrou worklet em reprodução simultânea com o elemento nativo. O teste de cache frio curto registrou fallback original sob pressão. Um ensaio subsequente com cache vazio também encontrou a proteção de espaço livre do PC. O teste sintético verificou que o original permanece audível com os quatro faders em zero durante fallback, e que os stems permanecem mudos após a transição. O CI Chromium/WebKit exercitou FLAC real, worklet, ganho e entrega atrasada pelo leitor ao vivo. Isso não substitui escuta em Windows ou Safari físico.

O ensaio de relay usou o preview Web com interceptação de rede exclusivamente para o FastAPI de teste em loopback, autenticação de teste e interrupção induzida. O cliente recebeu 202 e depois 200 para os segmentos, retomou a entrega e recebeu 409 após trocar para gravação diferente. Não foi implantado backend em produção. Para o teste no iPhone, copie `clinic-a.wav` e `clinic-a.gstem` de `outputs/iphone-local` para Arquivos. Importe o WAV no Safari, abra Audio Engine 2.0 no painel Música, selecione o pacote e toque em Iniciar motor. Teste um fader por vez, busque 11 s e alterne Speed e Pitch. A entrega ao vivo pelo iPhone ainda requer um backend GNARLY de preview e validação física.

### Atualização, rollback e continuidade

Na branch `feat/adaptive-onnx-guardian` do NightcoreLab, execute como usuário:

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\pc-node\stem-engine\install-sidecar.ps1
~~~

Para retornar ao sidecar previamente instalado, use o mesmo comando com `-Rollback`. O teste de rollback selecionou a versão anterior e verificou heartbeat ao reinstalar. Para retornar ao player clássico, abra o site sem o parâmetro experimental e sem convite. Para reproduzir a RC2 isolada, use o preview do PR #172. Registros de medição estão em `outputs/integration-cpu.json`, `integration-edge-hit.json`, `integration-edge-miss.json`, `integration-tdr-final.json` e `integration-relay.json` no workspace de 28/11. O primeiro ensaio de TDR expôs o lease órfão após reload; seu reteste completou os oito trials. O benchmark pode ser repetido com `pc-node/stem-engine/benchmark_provider.py` do #210 e os scripts `work/integration-*.cjs`. O diretório `outputs/listening` contém os excertos e todas as fontes no mesmo ganho para escuta local.
