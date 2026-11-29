# Compilação de verificação Android

Esta configuração prepara Capacitor 7, Node 22 e Java 21. As dependências usam a série principal 7/5; o primeiro CI deve resolver e produzir um lockfile antes de uma compilação de distribuição. A escolha é provisória até verificar versões e dependências de Android.

- `npm install --ignore-scripts` (primeira resolução) ou `npm ci --ignore-scripts` (após versionar lockfile).
- `npm run check`: presença dos arquivos e sintaxe JavaScript.
- `npm run prepare:android`: gera dist/web com fontes locais e respectivas licenças; cria/sincroniza o projeto Android; não usa servidor remoto.
- `npm run build:android`: compilação técnica sem assinatura de distribuição.

O workflow android-check verifica a compilação na branch de preparação. Não publica APK, não solicita chaves e não utiliza dados pessoais.

O login web do Google não é carregado na versão Android; a autenticação nativa do Drive será implementada separadamente. A ausência de rede não deve impedir o início. É necessário validar esse comportamento em Android, junto com backups, seleção, SAF, botões de navegação, permissões e exportações.

A aplicação não está pronta para distribuição. Não instalar builds com assinatura de depuração para dados que devem sobreviver a atualizações futuras. Não criar a chave definitiva até confirmar o identificador com.mxlfall.grimorio.

## Backup local nativo (em validação)

A integração SAF está em native/android/GrimorioFilesPlugin.java, com transporte em public/android-files.js. O primeiro uso solicita autorização persistente exclusivamente para o diretório primário Documents/Grimório, através do seletor de pasta do Android. O usuário deve criar a pasta no seletor se não existir. Pastas diferentes são recusadas. Importação lista os JSON da pasta, exportação grava em blocos, verifica tamanho e SHA-256 do arquivo gravado e só depois finaliza o nome .json. Cancelamento não modifica backups existentes. Não há permissão MANAGE_EXTERNAL_STORAGE. O fluxo de validação e mesclagem do backup permanece no código web. Testar seletor e persistência da permissão em Android real, pastas ausentes, cancelamento, arquivos grandes, armazenamento cheio e restauração antes de distribuir.

## Google Drive Android (em validação)

AuthorizationClient do Google Play Services solicita drive.file nativamente. As chamadas REST usam diretamente googleapis.com, sem servidor Hatchable. O token fica apenas em memória durante a sessão e é descartado ao desconectar; a autorização Google pode permanecer e deve ser revogada na conta Google se desejado. O proprietário precisa configurar Drive API, consentimento e cliente OAuth Android com package com.mxlfall.grimorio e SHA-1 do certificado definitivo. Não colocar segredo de cliente no app. O escopo drive.file lista apenas arquivos autorizados a este cliente; para cópias antigas, o botão Selecionar backup existente no Drive abre o seletor do Android, onde o usuário escolhe o provedor Google Drive se disponível. O seletor também pode oferecer outros provedores. Todos os arquivos passam pela validação e mesclagem existente. Teste de conta, consentimento, troca de conta, expiração e recuperação de backups antigos ainda pendente.
## Botão Voltar (em validação)

O evento backButton do Capacitor reutiliza o botão de salvar/voltar da nota, os fechamentos de diálogos e os caminhos de navegação das utilidades. Vínculos passou a fechar a ficha/overlay antes de voltar pela árvore. Na tela inicial, minimiza o aplicativo sem encerrar deliberadamente o WebView. Testar teclado, modais, edição não salva, confirmação, árvore e cronologia em Android físico; a compilação não comprova a execução desses fluxos.

## Exportações nativas (em validação)

Notas (PDF, DOCX, TXT, HTML e JSON), Vínculos e Cronologia usam o transporte SAF de arquivos, com a subpasta Documents/Grimório/Exportações criada quando necessário. Backups completos permanecem no diretório principal. O PDF direto substitui a impressão web no Android. A rotina de recuperação bruta também usa o transporte nativo. É necessário verificar cada formato no aparelho.

## Distribuição assinada

O workflow android-release é manual, restrito à main e ao ambiente android-release. Consulte docs/ASSINATURA.md. Não há chave criada nem APK de distribuição disponível; o lockfile ainda precisa ser incorporado ao repositório.

## Testes de regressão

O CI executa testes unitários com um simulador do transporte nativo (blocos, cancelamento e erros) e Chromium em contexto isolado, com tráfego externo bloqueado. Valida backup v5/v6, imagem original presente/ausente, lixeiras, rascunho e integridade. Somente após compilação e testes aprovados, um job separado pode registrar o package-lock.json validado, com permissão de escrita limitada a esse job e sem push forçado. Não substitui testes físicos Android nem validação do OAuth real.

## Liberação de beta privado

A validação 46304608774 aprovou os cinco testes de transporte, abertura offline, integridade e restauração de backup v5, v6 e v6 com original ausente; a compilação Gradle e o registro do lockfile também passaram. A main recebe esta base validada e o workflow manual de beta, que repete os testes antes da assinatura. A autorização real do Drive, os testes físicos de exportação/armazenamento e a atualização de um APK assinado para outro permanecem pendentes. Não publicar nem migrar dados reais antes de concluir esses testes.
