import type { AssistantUIAction, GovernanceSnapshot } from "../../shared/governanceTypes";

export interface LiveVoiceCallbacks {
  onReady?: () => void;
  onInputTranscript?: (chunk: string) => void;
  onOutputTranscript?: (chunk: string) => void;
  onSpeakingChange?: (speaking: boolean) => void;
  onTurnComplete?: () => void;
  onInterrupted?: () => void;
  onGovernanceUpdate?: (governance: GovernanceSnapshot, uiAction?: AssistantUIAction) => void;
  onError?: (message: string) => void;
  onClose?: () => void;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function downsampleTo16kHz(samples: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === 16000) return samples;
  const ratio = inputSampleRate / 16000;
  const newLength = Math.floor(samples.length / ratio);
  const result = new Float32Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = samples[idx] ?? 0;
    const s1 = samples[idx + 1] ?? s0;
    result[i] = s0 + (s1 - s0) * frac;
  }
  return result;
}

function float32ToPcm16Base64(samples: Float32Array, inputSampleRate: number): string {
  const resampled = downsampleTo16kHz(samples, inputSampleRate);
  const buffer = new ArrayBuffer(resampled.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < resampled.length; i++) {
    const clamped = Math.max(-1, Math.min(1, resampled[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  return arrayBufferToBase64(buffer);
}

export class GeminiLiveVoiceClient {
  private ws: WebSocket | null = null;
  private connectPromise: Promise<void> | null = null;
  private isReady = false;
  private activeVoice = "Kore";

  private inputAudioCtx: AudioContext | null = null;
  private outputAudioCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private mediaSource: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;

  private isStreamingMic = false;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private callbacks: LiveVoiceCallbacks;

  constructor(callbacks: LiveVoiceCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public setCallbacks(callbacks: LiveVoiceCallbacks) {
    this.callbacks = callbacks;
  }

  private getOutputContext(): AudioContext {
    if (!this.outputAudioCtx || this.outputAudioCtx.state === "closed") {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.outputAudioCtx = new AudioCtx({ sampleRate: 24000 });
    }
    return this.outputAudioCtx;
  }

  public async unlockAudio(): Promise<void> {
    const outCtx = this.getOutputContext();
    if (outCtx.state === "suspended") {
      await outCtx.resume();
    }
  }

  public async ensureConnected(voice: string, systemInstruction: string): Promise<void> {
    if (
      this.ws &&
      this.ws.readyState === WebSocket.OPEN &&
      this.isReady &&
      this.activeVoice === voice
    ) {
      return;
    }

    if (this.connectPromise && this.activeVoice === voice) {
      return this.connectPromise;
    }

    this.disconnectSocket();
    this.activeVoice = voice;

    this.connectPromise = new Promise<void>((resolve, reject) => {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
      this.ws = ws;

      let settled = false;
      const fail = (message: string) => {
        if (!settled) {
          settled = true;
          this.connectPromise = null;
          reject(new Error(message));
        }
      };

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "setup",
            voice,
            systemInstruction,
          })
        );
      };

      ws.onmessage = (event: MessageEvent) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            data?: string;
            text?: string;
            message?: string;
            governance?: GovernanceSnapshot;
            uiAction?: AssistantUIAction;
          };

          if (msg.type === "ready") {
            this.isReady = true;
            if (!settled) {
              settled = true;
              this.connectPromise = null;
              resolve();
            }
            this.callbacks.onReady?.();
            return;
          }

          if (msg.type === "governance_update" && msg.governance) {
            this.callbacks.onGovernanceUpdate?.(msg.governance, msg.uiAction);
            return;
          }

          if (msg.type === "audio" && msg.data) {
            this.playPcm24kChunk(msg.data);
            return;
          }

          if (msg.type === "input_transcript" && msg.text) {
            this.callbacks.onInputTranscript?.(msg.text);
            return;
          }

          if (msg.type === "output_transcript" && msg.text) {
            this.callbacks.onOutputTranscript?.(msg.text);
            return;
          }

          if (msg.type === "interrupted") {
            this.stopPlayback();
            this.callbacks.onInterrupted?.();
            return;
          }

          if (msg.type === "turn_complete") {
            this.callbacks.onTurnComplete?.();
            return;
          }

          if (msg.type === "error") {
            const errMsg = msg.message || "Gemini Live connection error.";
            this.callbacks.onError?.(errMsg);
            fail(errMsg);
            return;
          }

          if (msg.type === "closed") {
            this.isReady = false;
            this.callbacks.onClose?.();
          }
        } catch (err) {
          console.error("Failed to parse Live message:", err);
        }
      };

      ws.onerror = () => {
        const errMsg = "Unable to connect to Gemini Live voice server.";
        this.callbacks.onError?.(errMsg);
        fail(errMsg);
      };

      ws.onclose = () => {
        if (this.ws === ws) {
          this.ws = null;
          this.isReady = false;
          this.connectPromise = null;
        }
        fail("Gemini Live connection closed.");
        this.callbacks.onClose?.();
      };
    });

    return this.connectPromise;
  }

  public updateContext(systemInstruction: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.isReady) {
      this.ws.send(JSON.stringify({ type: "context_update", systemInstruction }));
    }
  }

  public async startPushToTalk(voice: string, systemInstruction: string): Promise<void> {
    await this.unlockAudio();
    this.stopPlayback();

    const [, micReady] = await Promise.all([
      this.ensureConnected(voice, systemInstruction),
      this.ensureMicrophone(),
    ]);

    if (!micReady) {
      throw new Error("Microphone unavailable.");
    }

    if (this.inputAudioCtx && this.inputAudioCtx.state === "suspended") {
      await this.inputAudioCtx.resume();
    }

    this.isStreamingMic = true;
  }

  public stopPushToTalk() {
    if (!this.isStreamingMic) return;
    this.isStreamingMic = false;

    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.isReady) {
      this.ws.send(JSON.stringify({ type: "audio_end" }));
    }
  }

  private async ensureMicrophone(): Promise<boolean> {
    if (this.mediaStream && this.inputAudioCtx && this.processor) {
      return true;
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    this.mediaStream = stream;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const inputCtx = new AudioCtx({ sampleRate: 16000 });
    this.inputAudioCtx = inputCtx;

    const source = inputCtx.createMediaStreamSource(stream);
    const processor = inputCtx.createScriptProcessor(4096, 1, 1);
    const silentGain = inputCtx.createGain();
    silentGain.gain.value = 0;

    processor.onaudioprocess = (event: AudioProcessingEvent) => {
      if (!this.isStreamingMic) return;
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isReady) return;

      const channelData = event.inputBuffer.getChannelData(0);
      const base64 = float32ToPcm16Base64(channelData, inputCtx.sampleRate);
      this.ws.send(JSON.stringify({ type: "audio", data: base64 }));
    };

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(inputCtx.destination);

    this.mediaSource = source;
    this.processor = processor;
    this.silentGain = silentGain;
    return true;
  }

  private playPcm24kChunk(base64Pcm: string) {
    const ctx = this.getOutputContext();
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const bytes = base64ToUint8Array(base64Pcm);
    const sampleCount = Math.floor(bytes.byteLength / 2);
    if (sampleCount === 0) return;

    const audioBuffer = ctx.createBuffer(1, sampleCount, 24000);
    const channelData = audioBuffer.getChannelData(0);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = 0; i < sampleCount; i++) {
      channelData[i] = view.getInt16(i * 2, true) / 32768;
    }

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.01, this.nextStartTime);
    this.nextStartTime = startAt + audioBuffer.duration;

    const wasEmpty = this.activeSources.size === 0;
    this.activeSources.add(source);
    if (wasEmpty) {
      this.callbacks.onSpeakingChange?.(true);
    }

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0) {
        this.nextStartTime = 0;
        this.callbacks.onSpeakingChange?.(false);
      }
    };

    source.start(startAt);
  }

  public async playWavBase64(base64Wav: string): Promise<void> {
    await this.unlockAudio();
    this.stopPlayback();

    const ctx = this.getOutputContext();
    const bytes = base64ToUint8Array(base64Wav);
    const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

    return new Promise<void>((resolve) => {
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      this.activeSources.add(source);
      this.callbacks.onSpeakingChange?.(true);

      source.onended = () => {
        this.activeSources.delete(source);
        if (this.activeSources.size === 0) {
          this.nextStartTime = 0;
          this.callbacks.onSpeakingChange?.(false);
        }
        resolve();
      };

      source.start();
    });
  }

  public stopPlayback() {
    for (const source of this.activeSources) {
      try {
        source.onended = null;
        source.stop();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeSources.clear();
    this.nextStartTime = 0;
    this.callbacks.onSpeakingChange?.(false);
  }

  public disconnectSocket() {
    this.isStreamingMic = false;
    this.isReady = false;
    this.connectPromise = null;
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.onmessage = null;
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }

  public dispose() {
    this.disconnectSocket();
    this.stopPlayback();

    if (this.processor) {
      this.processor.disconnect();
      this.processor.onaudioprocess = null;
      this.processor = null;
    }
    if (this.mediaSource) {
      this.mediaSource.disconnect();
      this.mediaSource = null;
    }
    if (this.silentGain) {
      this.silentGain.disconnect();
      this.silentGain = null;
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
    if (this.inputAudioCtx) {
      void this.inputAudioCtx.close();
      this.inputAudioCtx = null;
    }
    if (this.outputAudioCtx) {
      void this.outputAudioCtx.close();
      this.outputAudioCtx = null;
    }
  }
}

export async function requestGeminiTTS(text: string, voice: string): Promise<string> {
  const response = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice }),
  });

  const data = (await response.json()) as { audio?: string; error?: string };
  if (!response.ok || !data.audio) {
    throw new Error(data.error || "Failed to generate Gemini speech.");
  }
  return data.audio;
}

export async function requestGeminiChat(
  message: string,
  history: Array<{ role: "user" | "agent"; text: string }>,
  systemInstruction: string
): Promise<{
  text: string;
  uiActions: AssistantUIAction[];
  governance?: GovernanceSnapshot;
}> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history, systemInstruction }),
  });

  const data = (await response.json()) as {
    text?: string;
    uiActions?: AssistantUIAction[];
    governance?: GovernanceSnapshot;
    error?: string;
  };
  if (!response.ok || !data.text) {
    throw new Error(data.error || "Failed to get Gemini response.");
  }
  return {
    text: data.text,
    uiActions: Array.isArray(data.uiActions) ? data.uiActions : [],
    governance: data.governance,
  };
}
