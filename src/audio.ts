import type { SampleSource } from './tunerSession';

/** Production SampleSource adapter: the user's microphone via Web Audio. */
export async function openMicrophone(fftSize = 4096): Promise<SampleSource> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });

  try {
    return connectAnalyser(stream, fftSize);
  } catch (err) {
    // Don't leave the mic (and the browser's recording indicator) on if the graph can't be built
    stream.getTracks().forEach((t) => t.stop());
    throw err;
  }
}

function connectAnalyser(stream: MediaStream, fftSize: number): SampleSource {
  const context = new AudioContext();
  // Created after awaiting mic permission, so autoplay rules may have started it suspended.
  // Not awaited: without user activation the promise stays pending until the next gesture.
  if (context.state === 'suspended') void context.resume();
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = fftSize; // time-domain buffer length; 4096 covers ~40 Hz at 48 kHz
  analyser.smoothingTimeConstant = 0;
  source.connect(analyser);

  return {
    sampleRate: context.sampleRate,
    bufferSize: analyser.fftSize,
    read: (buffer) => analyser.getFloatTimeDomainData(buffer as Float32Array<ArrayBuffer>),
    stop: () => {
      stream.getTracks().forEach((t) => t.stop());
      source.disconnect();
      void context.close();
    },
  };
}
