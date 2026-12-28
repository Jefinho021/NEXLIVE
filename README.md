# NEXLIVE
**STREAM WITHOUT LIMITS.**

Primeira interface demonstrativa da plataforma NEXLIVE para criadores e streamers gamers.

## Rodar
Abra o arquivo `index.html` no navegador. Não precisa instalar dependências.

## O que já existe nesta versão
- Painel responsivo com identidade visual NEXLIVE.
- Campos de configuração RTMP (validação visual, sem transmissão real).
- Seletor visual de destinos: Kick, Twitch, YouTube Live, TikTok LIVE, Facebook Live, Instagram Live, X, Rumble, Trovo, LinkedIn Live, Telegram e Bilibili.
- Cadastro local de destinos RTMP/RTMPS personalizados (não envia vídeo e não persiste chaves).
- Estúdio NEXLIVE Capture com captura de tela via APIs do navegador quando suportadas, pausa/finalização, download WebM e biblioteca persistente local (IndexedDB) com exclusão de gravações.
- NEX Pix com painel demonstrativo de carteira, saldo pendente/disponível, taxas e fluxo de saque (sem movimentação real).
- Prévia do NEX AI com sugestões fixas.
- Seletor visual do NEX PET.

## Importante
Esta é uma **interface MVP**, não um serviço de streaming em produção. Ainda não há ingestão/retransmissão RTMP, integração com plataformas, captura nativa Android por MediaProjection, IA conectada, pagamentos Pix, split ou saques. A gravação WebM do painel depende do suporte do navegador e da permissão de compartilhamento de tela; a biblioteca local usa armazenamento do navegador e pode ser apagada pelo sistema. Isso não substitui a captura nativa no APK. Não coloque chaves reais no site.

## Próximas etapas técnicas
1. Backend seguro para contas e chaves RTMP.
2. Servidor de ingestão e retransmissão de vídeo.
3. Aplicativo/encoder para captura de gameplay Android; para PC, integração inicial com OBS.
4. Multistream: implementar relay de saída por destino, gestão segura de chaves no backend, monitoramento por plataforma e integrações oficiais/RTMP respeitando permissões e elegibilidade de cada conta.
5. Integração NEX Pix com provedor, webhooks assinados, KYC, conciliação, saldo por streamer e saques protegidos. A documentação atual da Pagnovo descreve subcontas: o saldo é individual, a plataforma opera a API e a margem da plataforma é separada. Saque de subconta padrão é restrito à chave Pix do próprio CPF/CNPJ do streamer; não aceita chave de terceiros. O cadastro de pessoa física exige data de nascimento de 18 anos ou mais. As taxas comerciais precisam ser negociadas e confirmadas antes de ativar produção.
6. Aplicativo desktop opcional para o overlay animado NEX PET e captura de teclado com consentimento.

## Regra de taxa NEXLIVE (definida, ainda não ativa em produção)
- Todos os apoios: 2% NEXLIVE, calculados em centavos e arredondados ao centavo mais próximo. Margem líquida sujeita ao custo do provedor.
A viabilidade depende das tarifas do provedor, custos, tributos, chargebacks e regras de pagamento.

Projeto em desenvolvimento.

## NEXLINK — dois celulares (primeira etapa)
A interface WebRTC foi adicionada para parear um celular principal e um segundo aparelho por código de 6 caracteres. O segundo aparelho pode tentar enviar câmera/microfone ou compartilhamento de tela ao principal.

### Servidor de sinalização
1. Entre na pasta `server` e execute `npm install`.
2. Defina `PORT` (opcional; padrão 8080) e publique o serviço em uma hospedagem Node que ofereça WebSocket/TLS.
3. No painel, informe a URL `wss://...` do servidor publicado.
4. No primeiro celular, toque em **Criar conexão**. No segundo, informe o mesmo código e toque em **Conectar segundo celular**.

O servidor apenas encaminha mensagens de sinalização; o vídeo é ponto a ponto via WebRTC. Em redes restritas, pode ser necessário configurar TURN. Não há ainda composição dessa fonte no encoder/RTMP, captura de tela garantida em Android, autenticação de conta ou gravação. O botão de tela depende do suporte do navegador; a versão Android robusta precisará de MediaProjection nativo.


## Publicar o servidor NEXLINK no Render

O repositório inclui `render.yaml` para configurar o servidor de sinalização.

1. Entre em https://render.com e conecte sua conta GitHub.
2. Escolha **New → Blueprint** e selecione o repositório `Jefinho021/NEXLIVE`.
3. O Render deve identificar o arquivo `render.yaml`. Revise e crie o serviço `nexlive-nexlink`.
4. Aguarde o deploy terminar. Abra o endereço HTTPS gerado pelo Render e confirme que `/health` mostra o serviço como online.
5. No NEXLIVE, converta o endereço HTTPS do serviço para WSS: troque `https://` por `wss://` e informe esse endereço no campo Servidor de conexão seguro.

Observações:
- O endereço público só existe depois que você criar o serviço na sua conta Render; não há URL pré-criada neste repositório.
- O plano gratuito, se disponível para sua conta/região, pode suspender serviços ociosos e ter limites. Para uso contínuo, confira os preços e limites atuais do Render.
- O servidor encaminha apenas sinalização WebRTC; não recebe nem retransmite o vídeo para Kick/Twitch.
- Esta etapa não configura TURN, autenticação de usuários ou integração do vídeo com o encoder. Não use para produção pública sem essas proteções.


### Controle remoto NEXLINK (beta)
Depois que o segundo celular conectar e iniciar o envio de câmera/tela, o canal de dados WebRTC libera os botões de controle remoto. O segundo aparelho pode trocar a cena do estúdio principal entre Gameplay, Começando, Conversando e Já volto. O comando altera a prévia de cena no painel; ele ainda não controla um encoder de transmissão real.


## Publicar a versão instalável (PWA) no GitHub Pages

O workflow `.github/workflows/deploy-pages.yml` publica somente os arquivos da interface (não publica o servidor nem segredos).

1. No GitHub, abra **Settings → Pages**.
2. Em **Build and deployment → Source**, selecione **GitHub Actions**.
3. Abra **Actions** e execute **Publicar NEXLIVE no GitHub Pages**, ou faça um novo commit na branch `main`.
4. Quando o deploy terminar, abra o endereço exibido no job de publicação.
5. No Android/Chrome, abra o endereço, toque no menu ⋮ e escolha **Instalar app** ou **Adicionar à tela inicial**.

A versão PWA instala a interface e mantém os arquivos públicos em cache. Ela não ativa transmissões RTMP, pagamentos Pix reais, login de usuários ou saques.


## NEXLINK Wi-Fi e multistream Android (beta)

- Para câmera remota, conecte dois Android à mesma rede Wi-Fi privada. Gere o código no celular principal, ative NEXLINK e inicie a live; no segundo, cole o código e envie a câmera, mantendo o app aberto. A conexão local usa código aleatório de 128 bits, autenticação por HMAC e quadros JPEG protegidos por AES-GCM. Não é um serviço de internet/TURN; redes com isolamento de clientes podem impedir a conexão. Vídeo de baixa taxa (~8 FPS), sem áudio remoto; posição é controlada pelo painel de facecam. Câmera local e remota são mutuamente exclusivas. O código não é persistido.
- Multistream nativo: endereço principal mais até dois RTMP/RTMPS personalizados. O encoder de hardware é compartilhado; o bitrate de envio total cresce com o número de destinos. Cada destino tem estado/reconexão individual. As chaves ficam na memória da sessão. As caixas de plataforma são apenas planejamento, não substituem credenciais/destinos.
- Ambas as integrações precisam de validação com aparelhos físicos e destinos de teste. O NEXLINK WebRTC avançado continua dependendo de WSS externo. Não foi habilitado Pagnovo em produção nem saque real.

## Atualização do estúdio — gravação e desempenho
- Android: controles de pausa/retomada, silenciar/reativar microfone e finalizar na notificação do serviço de captura. Isso não é uma bolha sobre o jogo; não acrescenta marca-d'água. O cronômetro desconta as pausas. A cópia para Filmes/NEXLIVE mantém a notificação de salvamento ativa; se a publicação na galeria falhar, o MP4 continua no armazenamento privado.
- Perfis de gravação e live: Leve (480p30), Equilibrado (720p30), Fluido (720p60) e Alta qualidade (1080p30), com bitrate personalizável. São metas de codificação, não FPS do jogo. Comece pelo Leve em aparelhos modestos.
- Monitor: FPS do encoder, resolução, bitrate, descarte de quadros e estado térmico reportado pelo Android 10+. Não mede a temperatura específica da CPU nem promete 120 FPS.
- Mixer da gravação Android compartilhado com o mixer de live. No navegador, duas fontes de áudio autorizadas são mescladas em uma pista quando possível; sem autorização, o painel avisa o que está indisponível.
- Otimização: uma única consulta de status ao plugin, sem consultas recorrentes em segundo plano; menos redimensionamentos do canvas NEXLINK; menos gravações síncronas da configuração de cenas; cache PWA versionado e restrito aos arquivos públicos. A economia real varia por aparelho.
- RTMP, câmera física, áudio interno, NEXLINK e desempenho em jogo ainda exigem testes em Android real e destinos autorizados. Nenhuma alteração na integração financeira ou nas taxas nesta atualização.

## Áreas do estúdio
O menu possui onze áreas independentes: Gravação (incluindo biblioteca), Lives (RTMP/RTMPS, multistream e iniciar/parar), NEXPIX, Cenas (layout, fontes, facecam, overlays e alertas), NEXLINK (Wi-Fi e WebRTC), Áudio e monitor (mixer e telemetria), Chat da live, Comunidade, Ferramentas, NEX PET e NEX AI. A navegação conserva os elementos da interface no DOM, sem reiniciar uma gravação ou live ao trocar de área. Os atalhos interligam os controles relacionados. O cabeçalho tem o atalho Áreas para voltar rapidamente ao menu.

## Painel de gravação sobre o jogo (Android, beta)
Na área Gravação, **Mostrar painel sobre o jogo** vem marcado por padrão e pode ser desativado. Toque em Autorizar sobreposição, selecione NEXLIVE nas configurações e retorne ao app. Use Testar painel para conferir uma janela temporária de 15 segundos sem gravar. O Android é consultado novamente ao retornar da autorização; durante uma gravação, Mostrar painel ativo e a notificação também permitem reabrir a janela mesmo se não foi solicitada inicialmente. Autorize a facecam antes de iniciar se quiser ligá-la durante uma sessão. Prepare a captura e toque em Gravar. O painel compacto expande com ⋯; a alça arrasta e Bloquear trava apenas a posição. Ocultar remove a janela; reabra com Painel na notificação ou Mostrar painel ativo no estúdio. O aplicativo não usa serviço de acessibilidade nem monitora entradas de outros apps.
- Pausa, cronômetro, finalização, controle do volume do jogo/microfone, facecam previamente autorizada, print PNG, desenho temporário, Bongo (modelo NEXLIVE provisório), modo leve e atalhos de configuração. O painel e desenhos podem aparecer em capturas de tela inteira; a janela é opcional, e não há marca-d'água compulsória. Alguns apps ou aparelhos podem impedir sobreposições. O modo leve desativa efeitos opcionais, não aumenta artificialmente FPS. Resolução, FPS e bitrate continuam configuráveis antes da captura.
- Replay beta: marca até cinco clipes de aproximadamente 15 segundos durante uma gravação, que são extraídos do MP4 por remux ao finalizar. O início é alinhado a um quadro-chave (a duração pode variar). Não é um buffer de replay instantâneo; a gravação precisa ser finalizada. Android 10+ tenta publicar na galeria e preserva arquivos privados se necessário.
- A aba Bongo Cat substitui a seleção anterior do NEX PET. O NEX Bongo é um modelo original e independente; não é o personagem oficial. O Bongo Cat da Steam e a arte original do meme não foram copiados. A integração de ativos oficiais fica pendente de autorização de redistribuição.
- Testes locais verificam a ligação de controles e gerador; a compilação e o teste físico no Android ainda são necessários para validar reprodução, permissões, janelas e desempenho.


### Primeira transmissão de teste no YouTube
1. Em Lives, selecione YouTube · primeira live (teste privado). O servidor RTMPS fica predefinido (confira o endereço exibido no Studio), e o perfil 720p30, 3.000 kbps tem prioridade de teste; reduza para 480p30 se a conexão ou aparelho não sustentar o alvo.
2. No YouTube Studio, habilite transmissão por codificador, crie uma live Privada, confira a URL RTMPS e copie a chave. A habilitação inicial pode demorar. Não compartilhe a chave, e não abra o Studio no aparelho enquanto captura a tela.
3. Cole a chave no aplicativo, confirme a privacidade e inicie. Dê as permissões necessárias. O botão Testar conexão verifica apenas TLS no servidor principal, sem publicar ou transmitir a chave. A chave fica somente na memória e o campo é limpo ao solicitar a captura.
4. Aguarde RTMP CONECTADO e confira o vídeo/áudio no Studio, de preferência em outro aparelho. A conexão do encoder não comprova publicação nem visibilidade. Finalize pelo aplicativo ou notificação e encerre no Studio, se necessário.
5. Por segurança e desempenho, o modo de teste usa um destino e não aplica facecam/mascote/cenas personalizadas/NEXLINK nem gravação simultânea. Para usar as outras funções, escolha Configuração manual. As cenas existentes são preservadas.

## NEXPIX — financeiro (Sandbox)
- Regra confirmada: 2% em todos os apoios, inclusive R$ 5,00 e valores inferiores; arredondamento ao centavo mais próximo. A taxa do vendedor não é necessariamente a margem líquida da plataforma após o custo Pagnovo. A carteira local é uma simulação sem movimentação real, com apoios e saques em centavos, sem dados bancários.
- No app autenticado: abra NEXPIX, toque em Verificar integração, confira a taxa retornada pela Pagnovo e use Aplicar 2% no Sandbox quando necessário. A função aplica somente PIX 2%, valor fixo zero, na subconta de teste vinculada ao usuário; exige a permissão Pagnovo `manageSubAccount`. Não altera taxas de saque nem produção.
- Consulte saldo disponível, pendente, bloqueado e reserva, cobranças e extrato dos últimos 31 dias (20 registros/página); nenhum nome/documento de pagador é retornado ao cliente. Uma referência não secreta de cobrança de teste por usuário permanece no aparelho para recuperação; nenhum QR ou código Pix é persistido por NEXPIX. Novos testes exigem novo identificador, e iniciar outro não cancela o anterior.
- A Pagnovo havia informado Pix indisponível na subconta de teste. É preciso habilitar com o suporte e validar de ponta a ponta; criação de link público, cobranças e saques de produção continuam bloqueados. A habilitação de produção exige aprovação do provedor, tarifas efetivas, checkout público, conciliação, webhooks e segurança de saque. Não use chaves reais de pagamento para testar.
- Testes locais: `node scripts/test-nexpix.js` (Node 24 para API mockada). Nenhum pagamento real ou acesso de teste ao provedor é feito por esse script.


## Comunidade NEXLIVE
- Comunidade: salas Geral, Dicas e ajuda, Procurar squad. As conversas são compartilhadas entre contas NEXLIVE autenticadas, armazenadas no Supabase e sincronizadas por Realtime com consulta de recuperação a cada 30 s somente enquanto a aba está visível. A tela mostra até 60 mensagens recentes por sala; não há histórico ilimitado no cliente.
- Mensagens de texto de até 500 caracteres, limite de envio no servidor (2 segundos entre mensagens e 15/minuto), nomes de exibição sem e-mail como fallback, remoção da própria mensagem, silenciamento local por conta e denúncia privada. A equipe pode revisar `public.community_reports` no painel administrativo Supabase; a versão ainda não possui painel de moderação no APK. Nenhuma mensagem é inventada quando não há conexão.
- App gratuito, sem planos ou selos de assinatura. O selo azul indica verificação administrativa sem cobrança. A tabela histórica `community_memberships` continua no banco por compatibilidade, mas o cliente consulta somente a verificação. Nenhuma cobrança de assinatura é realizada.
- Migrações em `supabase/migrations/` habilitam RLS, índices, validações de servidor e Realtime. Aplicadas no projeto conectado. Teste local: `node scripts/test-community.js` (cliente simulado); teste transacional no banco validou criação e remoção, espera antispam e bloqueio de autoativação de plano. É necessário validar o chat com duas contas reais.


## Ferramentas do criador — beta gratuito
- Perfis por jogo: até 12 por conta/aparelho; salve e restaure qualidade, FPS alvo, bitrate, orientação e modo de áudio para live e gravação. O destino, chave RTMP, tokens, Pix e dados pessoais de pagamento ficam fora dos perfis. A aplicação é bloqueada durante a captura. O backup JSON aceita somente o formato e campos previstos; importação preserva nomes existentes. Backup é manual/local, não em nuvem.
- Kit de cenas: quatro layouts originais (Foco competitivo, Facecam destaque, Neon inicial e Pausa noturna) editáveis, criados como novas cenas até o limite existente de oito. Nenhuma câmera ou live é acionada pelo modelo. Para transmitir as cenas, use a configuração manual da live.
- Checklist pré-live: validação de formato do destino/chave sem enviar dados, qualidade, estimativa de upload com margem de 50% para até três destinos, confirmação do teste privado YouTube e conflitos de câmera. Não mede a velocidade, não confirma credenciais ou permissões e não inicia uma transmissão.
- Relatórios: a rotina nativa de métricas existente acumula amostras de FPS codificados, bitrate enviado, pico de descarte e pico térmico a cada sessão RTMP, inclusive enquanto o estúdio está em segundo plano. Sem outro timer, sem upload de telemetria. O app salva até 20 sessões concluídas no aparelho, vinculadas à conta que solicitou o início. Média de bitrate usa amostras conectadas com bitrate informado, e FPS não mede o jogo. Sessões muito curtas podem não ter amostras; se o serviço/processo for encerrado antes de o relatório ser consultado, ele pode não ser recuperado. Nenhuma métrica de espectadores é coletada.
- Todas as ferramentas são gratuitas. Backup em nuvem e automações ainda não disponíveis. Não foram retiradas funções gratuitas.
- Testes: `node scripts/test-creator.js` valida perfis, importação, bloqueio de captura ativa, modelos, checklist, agregação nativa e separação dos relatórios entre contas usando ponte simulada.

### Catálogo de fontes de cena
Na área Cenas, **Adicionar fonte** permite selecionar e mostrar fontes já disponíveis. A nova fonte Cor é uma camada retangular opaca com posição, dimensões e cor próprias por orientação; é composta no Android junto com imagem e texto, sem temporizador ou processamento contínuo adicional. A seleção de câmera não concede permissões nem inicia a captura; use as opções da facecam ou NEXLINK. O catálogo ainda não oferece fontes de navegador, vídeo/GIF, VTuber, chat ou speedrun.
