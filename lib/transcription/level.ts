/** RMS amplitude of the microphone signal, not synthetic animation. */
export function microphoneLevel(samples: Uint8Array): number {
  if (!samples.length) return 0;
  let energy = 0;
  for (const sample of samples) energy += ((sample - 128) / 128) ** 2;
  return Math.min(1, Math.sqrt(energy / samples.length) * 5);
}
export class MicrophoneMeter {
  private context: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;
  async start(stream: MediaStream, update: (level: number | null) => void) {
    try {
      this.context = new AudioContext();
      await this.context.resume();
      if (this.stopped) return;
      const analyser = this.context.createAnalyser(); analyser.fftSize = 256;
      this.source = this.context.createMediaStreamSource(stream); this.source.connect(analyser);
      // Never connect to speakers: avoid microphone feedback.
      const samples = new Uint8Array(analyser.fftSize);
      this.timer = setInterval(() => {
        if (this.context?.state !== 'running') { update(null); return; }
        analyser.getByteTimeDomainData(samples); update(microphoneLevel(samples));
      }, 100);
    } catch { this.stop(); update(null); }
  }
  stop() {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    this.source?.disconnect();
    if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {});
  }
}
