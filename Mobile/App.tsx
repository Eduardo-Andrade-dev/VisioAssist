import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { QUALIDADE_FOTO, WEBHOOK_URL } from './src/config';
import { falar } from './src/speech';
import { enviarFoto } from './src/webhook';

const TEXTO_BOTAO = 'Toque para Analisar o Ambiente';

function motivoDoErro(erro: unknown): string {
  return erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro);
}

export default function App() {
  const camera = useRef<CameraView>(null);
  const [permissao, pedirPermissao] = useCameraPermissions();
  const [cameraPronta, setCameraPronta] = useState(false);
  const [analisando, setAnalisando] = useState(false);
  const [descricao, setDescricao] = useState<string | null>(null);
  const [detalheErro, setDetalheErro] = useState<string | null>(null);
  const jaPediu = useRef(false);

  // Pede a permissao da camera uma vez, ao abrir (no navegador isso acontecia no primeiro toque).
  useEffect(() => {
    if (permissao && !permissao.granted && permissao.canAskAgain && !jaPediu.current) {
      jaPediu.current = true;
      pedirPermissao();
    }
  }, [permissao, pedirPermissao]);

  async function analisar() {
    if (analisando || !camera.current) return;
    setAnalisando(true);
    setDescricao(null);
    setDetalheErro(null);
    try {
      falar('Capturando imagem.');

      let foto;
      try {
        // Sem skipProcessing: o Expo corrige a orientacao da foto (importante para esquerda/direita).
        foto = await camera.current.takePictureAsync({ quality: QUALIDADE_FOTO });
      } catch (erro) {
        console.error('Erro na câmera:', erro);
        setDetalheErro('Câmera: ' + motivoDoErro(erro));
        falar('Erro ao acessar a câmera.');
        return;
      }
      if (!foto?.uri) {
        setDetalheErro('Câmera: a foto voltou sem arquivo (uri).');
        falar('Não foi possível capturar a imagem.');
        return;
      }

      try {
        const texto = await enviarFoto(foto.uri);
        setDescricao(texto);
        falar(texto);
      } catch (erro) {
        console.error('Erro no processamento:', erro);
        setDetalheErro('Envio: ' + motivoDoErro(erro));
        falar('Erro ao processar a imagem. Tente novamente.');
      }
    } finally {
      setAnalisando(false);
    }
  }

  if (!permissao) {
    return <View style={styles.tela} />;
  }

  if (!permissao.granted) {
    return (
      <View style={[styles.tela, styles.centro]}>
        <StatusBar barStyle="light-content" />
        <Text style={styles.aviso}>Permita o acesso à câmera para analisar o ambiente.</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Permitir câmera"
          onPress={pedirPermissao}
          style={[styles.botao, styles.botaoPermissao]}
        >
          <Text style={styles.textoBotao}>Permitir câmera</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.tela}>
      <StatusBar barStyle="light-content" />

      {/* A camera precisa estar montada para tirar a foto; o botao azul cobre a tela (igual ao HTML, sem previa). */}
      <CameraView
        ref={camera}
        style={StyleSheet.absoluteFill}
        facing="back"
        onCameraReady={() => setCameraPronta(true)}
        onMountError={(e) => setDetalheErro('Falha ao iniciar a câmera: ' + e.message)}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />

      <View style={StyleSheet.absoluteFill}>
        {/* O botao nao depende mais de onCameraReady: se a camera ainda nao estiver pronta, o erro aparece abaixo. */}
        <Pressable
          onPress={analisar}
          disabled={analisando}
          accessibilityRole="button"
          accessibilityLabel={TEXTO_BOTAO}
          accessibilityState={{ disabled: analisando, busy: analisando }}
          style={[styles.botao, analisando && styles.botaoDesabilitado]}
        >
          <Text style={styles.textoBotao}>{analisando ? 'Analisando ambiente...' : TEXTO_BOTAO}</Text>
        </Pressable>

        <View style={styles.caixaInferior}>
          {descricao !== null && <Text style={styles.descricao}>{descricao}</Text>}
          {detalheErro !== null && <Text style={styles.erro}>{detalheErro}</Text>}
          <Text style={styles.diagnostico}>Câmera: {cameraPronta ? 'pronta' : 'aguardando'}</Text>
          <Text style={styles.diagnostico}>Webhook: {WEBHOOK_URL}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#000' },
  centro: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  aviso: { color: '#fff', fontSize: 22, textAlign: 'center', marginBottom: 24 },
  botao: { flex: 1, backgroundColor: '#0056b3', alignItems: 'center', justifyContent: 'center', padding: 20 },
  botaoPermissao: { flex: 0, alignSelf: 'stretch', minHeight: 80 },
  botaoDesabilitado: { backgroundColor: '#333' },
  textoBotao: { color: '#fff', fontSize: 36, textAlign: 'center' },
  caixaInferior: { backgroundColor: '#000', padding: 16, gap: 6 },
  descricao: { color: '#fff', fontSize: 20 },
  erro: { color: '#ff6b6b', fontSize: 16 },
  diagnostico: { color: '#9a9a9a', fontSize: 12 },
});
