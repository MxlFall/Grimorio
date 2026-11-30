# Vistoria final — migração Android

Referência examinada: projeto Grimório no Hatchable, publicação 579, arquivos de trabalho do projeto disponíveis em 30/11/2026; versão Android examinada: commit e363d829b44042f5fb16661f4535b9dc3be351ce, validação 46480833467 (sucesso). O Hatchable permanece inalterado.

## Comparação de código

- 26 arquivos textuais comparados diretamente: app.js, index.html, os oito demais módulos JS originais e 16 arquivos de estilos/manifesto. 14 dos 26 coincidem após normalização de espaços finais; os demais foram adaptados ou ampliados. A comparação de declarações de funções não encontrou funções antigas removidas dos módulos de aplicação, exceto a cronologia pessoal de exemplo (lacosDaTerra), removida intencionalmente na migração.
- As duas imagens WebP originais da marca foram substituídas pelos novos SVGs; os recursos PNG e demais arquivos originais permanecem presentes. A igualdade binária de todos os gráficos não foi revalidada nesta vistoria.
- As ferramentas de editor, matrizes, fichas, vínculos, cronologia, galeria, calendário, calculadora, dados, exportação e seleção permanecem no código. Roleta, tema Grafite, transporte Android e backup automático são acréscimos.
- A versão Android opera localmente; a aplicação Hatchable examinada não tem tabelas de banco de dados ou funções de backend. Não é necessário migrar um banco de dados de servidor.
- A revisão de código não equivale a testar todas as ações da interface nem todas as combinações de dados.

## Segurança e compilação

A execução 46480833467 concluiu todos os passos: dependências fixadas, testes web offline, transporte simulado, Gradle, assinatura, verificação de certificado e disponibilização privada. O workflow automático da main verifica SHA-256 do certificado, nome de pacote e versionCode crescente. A assinatura e o ambiente de distribuição permanecem os mesmos. A transferência local usa a pasta autorizada por SAF; a autorização OAuth usa drive.file e confirma a identidade da conta antes de utilizar o token. Backup v6 verifica integridade e a restauração mescla conteúdo. Nenhuma chave privada, conta pessoal ou backup real foi incluído nesta auditoria.

## Ajustes resultantes

- O botão Voltar fecha primeiro o menu lateral que estiver sobre a tela de backup.
- Voltar durante seleção na Lixeira/Arquivados cancela a seleção, sem trocar de tela.
- Novos testes automatizados para esses fluxos e para importar roletas preservando modelos locais, cores, porcentagens e exclusões. Resultado depende do CI deste commit.

## Pendências de aceite físico

- Confirmar a versão mais recente no Android: navegação, seleção, roleta, teclado e aparência dos quatro temas.
- Confirmar importação/mesclagem de uma cópia de teste, exclusão local e Drive de uma cópia descartável e exportações PDF/DOCX/TXT/HTML e gráficos de Vínculos/Cronologia.
- Confirmar o backup diário ao retornar ao app após o prazo, e renovação/autorização de conta. O backup automático não executa com o aplicativo totalmente fechado; o usuário controla o agendamento e as cópias são mantidas.
- Medir tempo de abertura e memória em dispositivo com grande quantidade de imagens. Verificar instalação por cima do APK anterior mantendo notas e mídia.
- A distribuição continua beta privada. A vistoria não certifica ausência de defeitos nem substitui os testes físicos. Não há mudança de assinatura ou formato de backup.

APK validado antes desta revisão: https://github.com/MxlFall/Grimorio/actions/runs/46480833467
