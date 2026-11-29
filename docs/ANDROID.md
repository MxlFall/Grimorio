# Preparação Android

## Estado

A migração parte da versão web 579, com revisão 580 ainda em rascunho. Os arquivos de aplicação completos ainda precisam ser importados. O repositório não deve ser tratado como uma compilação instalável até a conclusão dos testes.

## Arquitetura proposta

Capacitor com os arquivos locais em public/ (sem server.url remoto). Identificador proposto: com.mxlfall.grimorio. Confirmar antes da primeira assinatura e nunca alterar depois. Manter a origem local do WebView estável para preservar localStorage e IndexedDB nas atualizações. Os recursos gráficos e fontes devem estar incluídos localmente, com suas licenças. Seleção, colagem e teclados devem ser testados em WebView real.

## Backup

- Incluir notas, matrizes, fichas, pastas, árvores, cronologias, marcadores, imagens ativas, arquivados, históricos, preferências e rascunhos.
- Excluir conteúdo das lixeiras. Registros mínimos de exclusão e originais ainda usados por conteúdo ativo podem permanecer para evitar inconsistências.
- Validar integridade SHA-256 e arquivos de imagem; indicar originais indisponíveis sem apagar referências.
- Testar exportação, importação em instalação vazia, mesclagem, versões conflitantes, falta de espaço, cancelamento e interrupção. Não sobrescrever dados de destino indiscriminadamente.

## Arquivos locais

Usar Storage Access Framework (ACTION_OPEN_DOCUMENT_TREE) para o usuário conceder acesso a Documents/Grimório. Persistir a permissão de URI. Criar a pasta se necessário e se permitido pelo provedor, validar o destino e informar quando a autorização for revogada. Importar JSON selecionado, verificar antes de mesclar; exportar por gravação segura e verificar o resultado. Não exigir MANAGE_EXTERNAL_STORAGE. Tratar Android sem acesso concedido, nomes repetidos, espaço insuficiente e exportações grandes.

## Google Drive direto

Configurar um projeto Google Cloud do proprietário, ativar Drive API, tela de consentimento e cliente OAuth Android apropriado à integração escolhida. Autenticação pelo sistema, nunca em WebView embutido. Usar o menor escopo possível (drive.file para arquivos criados ou escolhidos pelo app; prever seleção/autorização de backups criados por outra aplicação). Não enviar tokens nem backups ao Hatchable. Não incluir segredos OAuth no APK ou no Git. Validar login, logout, expiração de token, cancelamento, falta de internet e restauração de backups existentes.

## Assinatura

Gerar a chave de release uma única vez, sob controle do proprietário. Guardar duas cópias seguras, registrar o alias e a impressão digital SHA-256 do certificado. Nunca enviar a chave ou senha ao chat ou ao Git. Se necessário, configurar GitHub Actions Secrets pelo painel do GitHub, somente após a definição da estratégia de assinatura. Cada release exige o mesmo applicationId, certificado e versionCode crescente. A primeira instalação de teste já deve usar a chave definitiva se houver dados que se deseja preservar. Verificar APK com apksigner e testar atualização sobre a versão anterior.

## Critérios para liberar APK

- [ ] Todos os arquivos e imagens da versão revisada copiados e comparados.
- [ ] Dependências e versões do SDK verificadas e lockfile versionado.
- [ ] Backups de versão anterior e nova restaurados em instalação limpa, sem lixeiras.
- [ ] Dados mantidos durante atualização assinada, sem reinstalação.
- [ ] Editor de notas, matrizes e fichas, vínculos, cronologia, calendário, galeria, calculadora e dados testados.
- [ ] Seleção restrita às áreas editáveis confirmada no Android.
- [ ] Todas as utilidades iniciam offline; falhas de Drive não bloqueiam a inicialização.
- [ ] Seletor de arquivos, exportação PDF/DOCX/imagem, compartilhamento, pasta Documents/Grimório e botão Voltar testados.
- [ ] Drive OAuth validado com conta real, incluindo restauração de backup antigo.
- [ ] APK release assinado e certificado conferido.
