import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { WEBHOOK_URL, CAMPO_IMAGEM, TEMPO_LIMITE_MS } from './src/config';

const TITULO_BOTAO = 'Toque para Analisar o Ambiente';
const MENSAGEM_SEM_DESCRICAO = 'A imagem foi processada, mas não encontrei uma descrição.';

function falar(texto: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const fala = new SpeechSynthesisUtterance(texto);
  fala.lang = 'pt-BR';
  fala.rate = 1;
  fala.pitch = 1;
  window.speechSynthesis.speak(fala);
}

function extrairDescricao(resposta: any): string {
  const resultado = Array.isArray(resposta) ? resposta[0] : resposta;
  if (resultado && typeof resultado.descricao === 'string') return resultado.descricao;
  if (resultado?.body) {
    const body = typeof resultado.body === 'string' ? JSON.parse(resultado.body) : resultado.body;
    if (typeof body?.descricao === 'string') return body.descricao;
    if (Array.isArray(body) && typeof body[0]?.descricao === 'string') return body[0].descricao;
  }
  return MENSAGEM_SEM_DESCRICAO;
}

function aguardarVideo(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= HTMLMediaElement.HAVE_METADATA) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('A câmera demorou para iniciar. Tente novamente.')), 10000);
    video.onloadedmetadata = () => { window.clearTimeout(timeout); resolve(); };
    video.onerror = () => { window.clearTimeout(timeout); reject(new Error('Não foi possível iniciar o vídeo da câmera.')); };
  });
}

function capturarFrame(video: HTMLVideoElement): Promise<Blob> {
  const larguraOriginal = video.videoWidth;
  const alturaOriginal = video.videoHeight;
  if (!larguraOriginal || !alturaOriginal) return Promise.reject(new Error('A câmera ainda não disponibilizou uma imagem.'));

  const limite = 1600;
  const escala = Math.min(1, limite / Math.max(larguraOriginal, alturaOriginal));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(larguraOriginal * escala);
  canvas.height = Math.round(alturaOriginal * escala);
  const contexto = canvas.getContext('2d');
  if (!contexto) return Promise.reject(new Error('Não foi possível preparar a imagem.'));
  contexto.drawImage(video, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Não foi possível gerar o arquivo da imagem.'));
    }, 'image/jpeg', 0.72);
  });
}

export default function AppWeb() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [analisando, setAnalisando] = useState(false);
  const [descricao, setDescricao] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [cameraDisponivel, setCameraDisponivel] = useState(false);

  useEffect(() => {
    const video = document.createElement('video');
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('aria-hidden', 'true');
    video.style.position = 'fixed';
    video.style.width = '1px';
    video.style.height = '1px';
    video.style.opacity = '0';
    video.style.pointerEvents = 'none';
    video.style.left = '-10px';
    video.style.top = '-10px';
    document.body.appendChild(video);
    videoRef.current = video;

    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      video.srcObject = null;
      video.remove();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  async function analisarAmbiente() {
    if (analisando) return;
    setAnalisando(true);
    setDescricao(null);
    setErro(null);
    falar('Capturando imagem.');

    let stream: MediaStream | null = null;
    try {
      if (!WEBHOOK_URL || WEBHOOK_URL.includes('COLOQUE_A_URL')) {
        throw new Error('Configure a variável EXPO_PUBLIC_WEBHOOK_URL com o endereço do webhook do n8n.');
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Este navegador não disponibiliza câmera. Acesse por HTTPS ou localhost e permita o uso da câmera.');
      }

      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error('Não foi possível preparar a câmera.');
      video.srcObject = stream;
      await video.play();
      await aguardarVideo(video);
      await new Promise((resolve) => window.setTimeout(resolve, 250));
      setCameraDisponivel(true);

      const imagem = await capturarFrame(video);
      if (imagem.size > 5 * 1024 * 1024) throw new Error('A imagem ficou maior que 5 MB. Tente novamente.');

      const formulario = new FormData();
      formulario.append(CAMPO_IMAGEM, imagem, 'visioassist.jpg');
      const controlador = new AbortController();
      const timeout = window.setTimeout(() => controlador.abort(), TEMPO_LIMITE_MS);
      try {
        const resposta = await fetch(WEBHOOK_URL, { method: 'POST', body: formulario, signal: controlador.signal });
        if (!resposta.ok) {
          const corpo = await resposta.text().catch(() => '');
          throw new Error(`Erro HTTP ${resposta.status}: ${corpo.slice(0, 180)}`);
        }
        const texto = extrairDescricao(await resposta.json());
        setDescricao(texto);
        falar(texto);
      } finally {
        window.clearTimeout(timeout);
      }
    } catch (motivo) {
      const mensagem = motivo instanceof Error
        ? (motivo.name === 'AbortError' ? `Tempo esgotado (${TEMPO_LIMITE_MS / 1000} segundos) aguardando o n8n.` : motivo.message)
        : String(motivo);
      setErro(mensagem);
      falar('Não foi possível analisar o ambiente. ' + mensagem);
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setAnalisando(false);
    }
  }

  return (
    <View style={styles.page}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.content}>
        <Text style={styles.brand}>VISIOASSIST</Text>
        <Text style={styles.heading}>Entenda o ambiente ao seu redor</Text>
        <Text style={styles.instruction}>Toque no botão para capturar uma imagem. O VisioAssist identificará os objetos e falará a descrição.</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={TITULO_BOTAO}
          accessibilityHint="Ativa a câmera traseira, captura uma imagem e envia para análise."
          accessibilityState={{ disabled: analisando, busy: analisando }}
          disabled={analisando}
          onPress={analisarAmbiente}
          style={({ pressed }) => [styles.mainButton, analisando && styles.disabledButton, pressed && !analisando && styles.pressedButton]}
        >
          <Text style={styles.buttonIcon}>{analisando ? '…' : '◎'}</Text>
          <Text style={styles.buttonText}>{analisando ? 'ANALISANDO AMBIENTE…' : TITULO_BOTAO}</Text>
          <Text style={styles.buttonSubtext}>{analisando ? 'Aguarde a descrição por voz' : 'A câmera será ativada ao tocar'}</Text>
        </Pressable>

        {descricao !== null && (
          <View style={styles.resultCard} accessibilityLiveRegion="polite">
            <Text style={styles.resultTitle}>DESCRIÇÃO DO AMBIENTE</Text>
            <Text style={styles.resultText}>{descricao}</Text>
            <Pressable accessibilityRole="button" onPress={() => falar(descricao)} style={styles.secondaryButton}>
              <Text style={styles.secondaryButtonText}>▶  Ouvir novamente</Text>
            </Pressable>
          </View>
        )}

        {erro !== null && (
          <View style={styles.errorCard} accessibilityLiveRegion="assertive">
            <Text style={styles.errorTitle}>Não foi possível concluir</Text>
            <Text style={styles.errorText}>{erro}</Text>
          </View>
        )}

        <Text style={styles.footer}>Tecnologia assistiva • Detecção de objetos com YOLO</Text>
        <Text style={styles.cameraNote}>{cameraDisponivel ? 'A câmera foi utilizada e já está desligada.' : 'A câmera só é ativada quando você solicita uma análise.'}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, minHeight: 600, backgroundColor: '#f3f6fb', alignItems: 'center', justifyContent: 'center', padding: 20 },
  content: { width: '100%', maxWidth: 760, alignItems: 'center', justifyContent: 'center', paddingVertical: 28 },
  brand: { color: '#1455a3', fontSize: 14, fontWeight: '800', letterSpacing: 4, marginBottom: 14 },
  heading: { color: '#10243e', fontSize: 30, lineHeight: 38, fontWeight: '800', textAlign: 'center', marginBottom: 12 },
  instruction: { color: '#40536b', fontSize: 17, lineHeight: 26, textAlign: 'center', maxWidth: 600, marginBottom: 28 },
  mainButton: { width: '100%', minHeight: 230, borderRadius: 24, backgroundColor: '#0756ad', alignItems: 'center', justifyContent: 'center', padding: 24, shadowColor: '#12345a', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  disabledButton: { backgroundColor: '#52677f' },
  pressedButton: { opacity: 0.88 },
  buttonIcon: { color: '#fff', fontSize: 48, fontWeight: '300', marginBottom: 10 },
  buttonText: { color: '#fff', fontSize: 25, lineHeight: 32, fontWeight: '800', textAlign: 'center' },
  buttonSubtext: { color: '#e3efff', fontSize: 15, marginTop: 12, textAlign: 'center' },
  resultCard: { width: '100%', backgroundColor: '#fff', borderRadius: 18, padding: 22, marginTop: 20, borderWidth: 1, borderColor: '#dce5f0' },
  resultTitle: { color: '#1455a3', fontSize: 13, fontWeight: '800', letterSpacing: 1.2, marginBottom: 10 },
  resultText: { color: '#172b45', fontSize: 21, lineHeight: 30 },
  secondaryButton: { alignSelf: 'flex-start', backgroundColor: '#e8f1fc', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 13, marginTop: 18 },
  secondaryButtonText: { color: '#124d91', fontSize: 16, fontWeight: '700' },
  errorCard: { width: '100%', backgroundColor: '#fff1f0', borderColor: '#ffc9c4', borderWidth: 1, borderRadius: 14, padding: 18, marginTop: 18 },
  errorTitle: { color: '#9e241b', fontSize: 17, fontWeight: '800', marginBottom: 6 },
  errorText: { color: '#76251f', fontSize: 15, lineHeight: 22 },
  footer: { color: '#52677f', fontSize: 13, textAlign: 'center', marginTop: 26 },
  cameraNote: { color: '#738398', fontSize: 12, textAlign: 'center', marginTop: 8 },
});
