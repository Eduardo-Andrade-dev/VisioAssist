import { fetch } from 'expo/fetch';
import { File } from 'expo-file-system';
import { CAMPO_IMAGEM, TEMPO_LIMITE_MS, WEBHOOK_URL } from './config';

export const MSG_SEM_DESCRICAO = 'A imagem foi processada, mas não encontrei uma descrição.';

// Mesma logica da funcao extrairDescricao() de Frontend/index.html.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function extrairDescricao(resposta: any): string {
  const resultado = Array.isArray(resposta) ? resposta[0] : resposta;

  if (resultado && typeof resultado.descricao === 'string') {
    return resultado.descricao;
  }

  // Caso o n8n devolva a descricao dentro de outro objeto
  if (resultado && resultado.body) {
    const body = typeof resultado.body === 'string' ? JSON.parse(resultado.body) : resultado.body;
    if (body.descricao) return body.descricao;
    if (Array.isArray(body) && body[0]?.descricao) return body[0].descricao;
  }

  return MSG_SEM_DESCRICAO;
}

// Envia a foto ao webhook do n8n e devolve o texto da descricao.
// Os erros carregam o motivo real (status HTTP + trecho da resposta, ou falha de rede),
// para o app poder mostrar na tela onde a cadeia app -> n8n -> API quebrou.
export async function enviarFoto(uri: string): Promise<string> {
  const form = new FormData();
  // Expo SDK 58: o fetch (expo/fetch) NAO aceita o formato antigo { uri, name, type } no FormData
  // ("Unsupported FormDataPart implementation"). O arquivo deve ser um File do expo-file-system,
  // que ja traz nome e tipo (image/jpeg) a partir do caminho da foto.
  form.append(CAMPO_IMAGEM, new File(uri) as unknown as Blob);

  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), TEMPO_LIMITE_MS);
  try {
    // Nao definir Content-Type: o fetch coloca o boundary do multipart sozinho.
    const resposta = await fetch(WEBHOOK_URL, { method: 'POST', body: form, signal: controlador.signal });
    if (!resposta.ok) {
      const corpo = await resposta.text().catch(() => '');
      throw new Error(`Erro HTTP ${resposta.status}: ${corpo.slice(0, 200)}`);
    }
    return extrairDescricao(await resposta.json());
  } catch (erro) {
    if (erro instanceof Error && erro.name === 'AbortError') {
      throw new Error(`Tempo esgotado (${TEMPO_LIMITE_MS / 1000} s) sem resposta do webhook.`);
    }
    throw erro;
  } finally {
    clearTimeout(timer);
  }
}
