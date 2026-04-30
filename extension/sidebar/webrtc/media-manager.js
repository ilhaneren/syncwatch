// MediaManager - Handles camera/microphone device selection and management

class MediaManager {
  static async getDevices() {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return {
      audioInputs: devices.filter(d => d.kind === 'audioinput'),
      videoInputs: devices.filter(d => d.kind === 'videoinput'),
      audioOutputs: devices.filter(d => d.kind === 'audiooutput')
    };
  }

  static async getStream(audioDeviceId, videoDeviceId) {
    const constraints = {};

    if (audioDeviceId) {
      constraints.audio = audioDeviceId === true
        ? true
        : { deviceId: { exact: audioDeviceId } };
    }

    if (videoDeviceId) {
      constraints.video = videoDeviceId === true
        ? { width: { ideal: 320 }, height: { ideal: 240 } }
        : { deviceId: { exact: videoDeviceId }, width: { ideal: 320 }, height: { ideal: 240 } };
    }

    return navigator.mediaDevices.getUserMedia(constraints);
  }

  static stopStream(stream) {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
  }
}
