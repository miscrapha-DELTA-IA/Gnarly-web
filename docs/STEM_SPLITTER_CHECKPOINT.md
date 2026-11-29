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
