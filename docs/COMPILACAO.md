# Compilação de verificação Android

Esta configuração prepara Capacitor 7, Node 22 e Java 21. As dependências usam a série principal 7/5; o primeiro CI deve resolver e produzir um lockfile antes de uma compilação de distribuição. A escolha é provisória até verificar versões e dependências de Android.

- `npm install --ignore-scripts` (primeira resolução) ou `npm ci --ignore-scripts` (após versionar lockfile).
- `npm run check`: presença dos arquivos e sintaxe JavaScript.
- `npm run prepare:android`: gera dist/web com fontes locais e respectivas licenças; cria/sincroniza o projeto Android; não usa servidor remoto.
- `npm run build:android`: compilação técnica sem assinatura de distribuição.

O workflow android-check verifica a compilação na branch de preparação. Não publica APK, não solicita chaves e não utiliza dados pessoais.

O login web do Google não é carregado na versão Android; a autenticação nativa do Drive será implementada separadamente. A ausência de rede não deve impedir o início. É necessário validar esse comportamento em Android, junto com backups, seleção, SAF, botões de navegação, permissões e exportações.

A aplicação não está pronta para distribuição. Não instalar builds com assinatura de depuração para dados que devem sobreviver a atualizações futuras. Não criar a chave definitiva até confirmar o identificador com.mxlfall.grimorio.
