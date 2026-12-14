export interface AudioInput {
  context: AudioContext;
  analyser: AnalyserNode;
  stop: () => void;
}

export async function startMicrophone(fftSize = 4096): Promise<AudioInput> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });

  const context = new AudioContext();
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = fftSize; // time-domain buffer length; 4096 covers ~40 Hz at 48 kHz
  analyser.smoothingTimeConstant = 0;
  source.connect(analyser);

  return {
    context,
    analyser,
    stop: () => {
      stream.getTracks().forEach((t) => t.stop());
      source.disconnect();
      void context.close();
    },
  };
}
