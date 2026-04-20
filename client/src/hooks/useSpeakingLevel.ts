import { useEffect, useState } from "react";

/**
 * Cheap RMS-based voice activity from a MediaStream (local or remote).
 * Runs analysis on a separate AudioContext graph; disconnect on cleanup.
 */
export function useSpeakingLevel(stream: MediaStream | null, muted: boolean): number {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (!stream || muted) {
      setLevel(0);
      return;
    }

    const audio = stream.getAudioTracks()[0];
    if (!audio || !audio.enabled) {
      setLevel(0);
      return;
    }

    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.35;
    source.connect(analyser);

    const data = new Float32Array(analyser.fftSize);
    let raf = 0;

    const tick = () => {
      analyser.getFloatTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = data[i] ?? 0;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      // Map to ~0..1 for UI glow
      const normalized = Math.min(1, rms * 8);
      setLevel(normalized);
      raf = requestAnimationFrame(tick);
    };

    void ctx.resume();
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      source.disconnect();
      analyser.disconnect();
      void ctx.close();
    };
  }, [stream, muted]);

  return level;
}
