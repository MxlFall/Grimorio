# Grimório

Aplicativo de escrita, organização criativa e worldbuilding: Pergaminhos, matrizes e fichas, Vínculos, Cronologia, Calendário, Galeria, Calculadora e Dados.

## Estado da migração

Repositório oficial da versão atual. A versão web estável de referência é a 579; a revisão de pré-lançamento 580 ainda está em validação. Este repositório começa com a preparação da distribuição Android, não com um APK pronto. Não usar a versão antiga do repositório grimorio-android.

## Requisitos obrigatórios

- Aplicativo Android autônomo, com os recursos web incluídos no APK, sem servidor Hatchable em tempo de execução.
- Backup e restauração de dados ativos, arquivados, históricos, configurações e rascunhos; sem conteúdo das lixeiras.
- Referências de imagens ausentes preservadas e claramente informadas.
- Backup local em Documents/Grimório, via Storage Access Framework com consentimento do usuário.
- Google Drive direto via API oficial, autenticação nativa pelo navegador do sistema e sem segredo OAuth no código.
- Seleção de texto somente em controles editáveis.
- Atualizações sobre a versão instalada: mesmo applicationId, mesma chave de assinatura e versionCode sempre crescente.
- Sem dados pessoais, arquivos de backup ou chaves privadas no Git.

Consulte docs/ANDROID.md para a preparação e os critérios de lançamento. O APK só será disponibilizado depois da migração integral, da validação dos backups e dos testes em Android.
