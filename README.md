# Mobile
## APK (Android)

O APK é gerado pelo workflow **APK** (`.github/workflows/apk.yml`), que roda o EAS Build com o perfil `apk` do `Projeto/eas.json` (API de produção). Não é preciso buildar na mão.

- **Release:** crie e envie uma tag (`git tag v1.0.0 && git push origin v1.0.0`). Quando o build terminar, o APK aparece na página de Releases do repositório.
- **Manual:** Actions > APK > Run workflow. O APK fica como artefato do run.

Configuração única: crie um token em expo.dev (Account settings > Access tokens) e salve como secret `EXPO_TOKEN` em Settings > Secrets and variables > Actions do repositório.

Para buildar na mão, como antes: `cd Projeto && npx eas build -p android --profile apk`.
