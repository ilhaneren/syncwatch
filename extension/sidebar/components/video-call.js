// Video Call component - manages WebRTC peer connections
// Main WebRTC logic is integrated in sidebar.js
// This file provides audio level visualization

const AudioLevelMeter = {
  create(stream) {
    const audioCtx = new AudioContext();
    const analyser = audioCtx.createAnalyser();
    const source = audioCtx.createMediaStreamSource(stream);
    source.connect(analyser);
    analyser.fftSize = 256;

    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    return {
      getLevel() {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        return sum / dataArray.length / 255; // 0-1
      },
      destroy() {
        source.disconnect();
        audioCtx.close();
      }
    };
  }
};
