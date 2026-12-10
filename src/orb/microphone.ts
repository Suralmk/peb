import workletUrl from "./capture-worklet.ts?worker&url";
import { SAMPLE_RATE } from "../shared/voice";

export type Microphone = { close: () => void };

// Opens the microphone (audio only) and hands over 30 ms frames of 16 kHz samples in -1..1.
// Chromium resamples the microphone to the context's 16 kHz.
export async function openMicrophone(onFrame: (frame: Float32Array) => void): Promise<Microphone> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
    video: false,
  });
  const context = new AudioContext({ sampleRate: SAMPLE_RATE });
  try {
    await context.audioWorklet.addModule(workletUrl);
    const source = context.createMediaStreamSource(stream);
    const capture = new AudioWorkletNode(context, "peb-capture");
    capture.port.onmessage = (event: MessageEvent<Float32Array>) => {
      onFrame(event.data);
    };
    // Connected through to the output so the audio thread keeps pulling it; it outputs silence.
    source.connect(capture).connect(context.destination);
  } catch (error) {
    stream.getTracks().forEach((t) => {
      t.stop();
    });
    void context.close();
    throw error;
  }
  return {
    close: () => {
      stream.getTracks().forEach((t) => {
        t.stop();
      });
      void context.close();
    },
  };
}
