import * as Speech from 'expo-speech';

// Equivalente da funcao falar() do HTML (speechSynthesis, pt-BR, rate 1, pitch 1).
export function falar(texto: string): void {
  Speech.stop();
  Speech.speak(texto, { language: 'pt-BR', rate: 1, pitch: 1 });
}
