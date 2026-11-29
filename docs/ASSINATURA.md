# Assinatura definitiva do Grimório

**O primeiro APK assinado é exclusivamente beta, para validar no aparelho com dados fictícios. Não migre a base real antes de testar restauração e atualização.** O repositório permanece privado. Esta rotina não cria chaves automaticamente.

## Identidade

- Identificador adotado para o beta: `com.mxlfall.grimorio`. Manter nas próximas versões e no cliente OAuth Android.
- Chave única de release sob responsabilidade do proprietário.
- Alias `grimorio`, arquivo PKCS12, senha forte.
- Origem WebView `https://localhost` permanece estável.
- A rotina release usa versionCode 580 + número crescente de execução do próprio workflow. Não substituir o workflow ou reduzir o código; conferir o número antes de distribuir cada atualização. Reexecução do mesmo workflow mantém o versionCode.

## Gerar a chave uma única vez

Em computador confiável com JDK, fora do repositório:

```sh
keytool -genkeypair -v -keystore grimorio-release.p12 -storetype PKCS12 -alias grimorio -keyalg RSA -keysize 3072 -validity 10000
keytool -list -v -keystore grimorio-release.p12 -alias grimorio
```

As senhas devem ser digitadas localmente, quando solicitadas. Guardar duas cópias criptografadas da chave e o registro de suas impressões digitais SHA-1 e SHA-256. Não enviar chave, senha ou Base64 para chats, commits, issues ou logs. Perder a chave pode impedir futuras atualizações compatíveis.

## GitHub

Depois da revisão do workflow e da migração validada para main, criar o ambiente android-release em Settings → Environments, com aprovação e restrição de branch se disponíveis no plano. Adicionar secrets GRIMORIO_KEYSTORE_B64 (conteúdo do arquivo PKCS12 codificado em Base64, sem quebras de linha) e GRIMORIO_KEYSTORE_PASSWORD. Adicionar a variável GRIMORIO_CERT_SHA256 com a impressão digital SHA-256 pública do certificado. Base64 não é criptografia: trate-o como a própria chave.

O workflow APK assinado do Grimório é disparado automaticamente por alterações de aplicação na main ou manualmente, com confirmação explícita. Exige lockfile versionado e mantém o ambiente android-release. Compila sem expor a chave ao Gradle, assina em passo separado, verifica alinhamento, assinatura e certificado esperado, e disponibiliza o APK como artifact privado. Não publica release automaticamente.

## Google Drive

Ativar Google Drive API no projeto Google Cloud do proprietário; configurar consentimento OAuth e cliente Android com package com.mxlfall.grimorio e SHA-1 da chave definitiva. Não embutir segredo OAuth. Validar conta, consentimento, revogação e importação de backups antigos.

## Antes de instalar a primeira versão

Testar o APK assinado em dispositivo sem dados de produção; testar restauração e atualização assinada com versionCode maior antes de transferir a base real. Não instalar builds de depuração para dados que precisam permanecer em futuras atualizações.

## Primeira compilação beta

Os Secrets do repositório e a variável pública de certificado são cadastrados pelo proprietário. O workflow roda automaticamente quando arquivos da aplicação, compilação ou testes são alterados na main; também aceita execução manual com confirmação de teste beta. Reinstala as dependências fixadas, repete os testes automatizados e confere assinatura, identificador e versionCode. Para execução manual opcional, em Actions → APK assinado do Grimório → Run workflow, selecione main, marque a confirmação de beta e execute. O artefato privado grimorio-apk-assinado contém o APK beta, impressões digitais e hashes. O ambiente android-release pode exigir aprovação, conforme configuração do proprietário. Não usar dados reais nesta fase.
