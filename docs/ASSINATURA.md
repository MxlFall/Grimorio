# Assinatura definitiva do Grimório

**Não execute a distribuição antes de validar os backups, as exportações, o Drive e o comportamento Android.** O repositório permanece privado. Esta rotina não cria chaves automaticamente.

## Identidade

- Identificador proposto: `com.mxlfall.grimorio`. Confirmar antes da primeira instalação assinada e do OAuth.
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

O workflow APK assinado do Grimório só é disparado manualmente, na main, com confirmação explícita e lockfile versionado. Compila sem expor a chave ao Gradle, assina em passo separado, verifica alinhamento, assinatura e certificado esperado, e disponibiliza o APK como artifact privado. Não publica release automaticamente.

## Google Drive

Ativar Google Drive API no projeto Google Cloud do proprietário; configurar consentimento OAuth e cliente Android com package com.mxlfall.grimorio e SHA-1 da chave definitiva. Não embutir segredo OAuth. Validar conta, consentimento, revogação e importação de backups antigos.

## Antes de instalar a primeira versão

Testar o APK assinado em dispositivo sem dados de produção; testar restauração e atualização assinada com versionCode maior antes de transferir a base real. Não instalar builds de depuração para dados que precisam permanecer em futuras atualizações.
