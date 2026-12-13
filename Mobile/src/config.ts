// URL do webhook configurada em tempo de build (Web) ou no ambiente Expo (Android/iOS).
// Para uso local no notebook, o padrão aponta para o n8n do Docker.
export const WEBHOOK_URL: string =
  process.env.EXPO_PUBLIC_WEBHOOK_URL ??
  'http://localhost:5678/webhook/SEU-ID-DO-WEBHOOK';

// O fluxo n8n recebe o arquivo neste campo e o encaminha à API como "imagem".
export const CAMPO_IMAGEM = 'data';
export const TEMPO_LIMITE_MS = 60000;
export const QUALIDADE_FOTO = 0.5;
