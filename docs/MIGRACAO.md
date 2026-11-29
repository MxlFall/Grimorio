# Migração de pré-lançamento

Branch de preparação baseada no rascunho web 580. Ainda não é um APK instalável.

## Concluído nesta etapa

- 34 arquivos públicos copiados, incluindo 6 recursos gráficos binários. Tamanho e SHA-256 das seis imagens de origem conferidos contra o manifesto publicado da versão 579 antes da transferência. Todos os caminhos do rascunho 580 presentes no GitHub.
- A distribuição não cria exemplos automaticamente e não inclui a cronologia pessoal embutida na versão web. Ela deve ser transferida por backup do usuário.
- Backup v6: exportação de nota, digest SHA-256, rejeição de arquivo alterado, restauração de nota formatada e de nota com original de imagem em sessões novas.
- Seleção restrita de texto testada em navegador móvel simulado.
- Rascunhos: prevenção de duplicação de cópia recuperada e localização de referências de mídia, inclusive capas, versões e rascunhos.
- Validação de publicação: sem erros ou avisos.

## Pendente antes do APK

- Restauração de backup v5 e de backup com imagens originalmente ausentes; os testes completos foram bloqueados pelo ambiente. Validar também rascunhos conflitantes, matrizes e fichas, exclusão de lixeira de Cronologia e desempenho com muitos dados.
- Fontes locais, integração Android/Capacitor, SAF Documents/Grimório, Drive nativo, assinatura permanente, teste de atualização e aparelho físico.
- Não gerar distribuição incompleta. Nenhum dado pessoal, backup de usuário ou chave de assinatura foi enviado.

A versão publicada permanece 579 no Hatchable enquanto os testes críticos não estiverem concluídos. A branch main não foi alterada.
