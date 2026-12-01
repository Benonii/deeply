export const REALTIME_SAMPLE_RATE = 24_000;

const PUMP_PROCESSOR_NAME = 'deeply-pcm-pump';

const PUMP_PROCESSOR_SOURCE = `registerProcessor('${PUMP_PROCESSOR_NAME}', class extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) this.port.postMessage(channel.slice(0));
    return true;
  }
});`;

const SEND_EVERY_MILLISECONDS = 100;

export function resampleToPcm16(samples: Float32Array, fromRate: number, toRate: number): Int16Array {
  const ratio = fromRate / toRate;
  const outputLength = Math.floor(samples.length / ratio);
  const pcmSamples = new Int16Array(outputLength);
  for (let outputIndex = 0; outputIndex < outputLength; outputIndex += 1) {
    const position = outputIndex * ratio;
    const lower = Math.floor(position);
    const upper = Math.min(lower + 1, samples.length - 1);
    const sample = (samples[lower] ?? 0) + ((samples[upper] ?? 0) - (samples[lower] ?? 0)) * (position - lower);
    pcmSamples[outputIndex] = Math.round(Math.max(-1, Math.min(1, sample)) * 0x7fff);
  }
  return pcmSamples;
}

export function encodeBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function joinChunks(chunks: Float32Array[]): Float32Array {
  const joined = new Float32Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.length;
  }
  return joined;
}

export async function pumpPcmAudio(stream: MediaStream, onAudio: (base64Audio: string) => void) {
  const audioContext = new AudioContext();
  const moduleURL = URL.createObjectURL(new Blob([PUMP_PROCESSOR_SOURCE], { type: 'text/javascript' }));
  await audioContext.audioWorklet.addModule(moduleURL);
  URL.revokeObjectURL(moduleURL);
  const pump = new AudioWorkletNode(audioContext, PUMP_PROCESSOR_NAME);
  const chunksPerSend = Math.ceil((audioContext.sampleRate * SEND_EVERY_MILLISECONDS) / 1000 / 128);
  let chunks: Float32Array[] = [];
  pump.port.onmessage = (event: MessageEvent<Float32Array>) => {
    chunks.push(event.data);
    if (chunks.length < chunksPerSend) return;
    const samples = joinChunks(chunks);
    chunks = [];
    onAudio(encodeBase64(resampleToPcm16(samples, audioContext.sampleRate, REALTIME_SAMPLE_RATE)));
  };
  audioContext.createMediaStreamSource(stream).connect(pump);
  await audioContext.resume().catch(() => {});
  return () => {
    pump.port.onmessage = null;
    audioContext.close().catch(() => {});
  };
}
