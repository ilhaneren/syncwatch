const { RoomManager } = require('../rooms/room-manager');
const config = require('../config');

class SyncController {
  handleSyncUpdate(userId, data) {
    const room = RoomManager.getRoomByUser(userId);
    if (!room) return null;

    // In host mode, only host can send sync updates
    if (room.settings.syncMode === 'host' && room.hostId !== userId) {
      return null;
    }

    room.updateVideoState({
      currentTime: data.currentTime,
      isPlaying: data.isPlaying,
      playbackRate: data.playbackRate,
      url: data.url
    });

    return {
      roomId: room.roomId,
      action: data.action,
      videoState: {
        ...room.videoState,
        serverTimestamp: Date.now()
      },
      userId
    };
  }

  handleHeartbeat(userId, data) {
    const room = RoomManager.getRoomByUser(userId);
    if (!room) return null;

    const hostTime = room.videoState.currentTime;
    const clientTime = data.currentTime;
    const timeSinceUpdate = (Date.now() - room.videoState.lastUpdated) / 1000;

    // Estimate where host should be now
    let expectedTime = hostTime;
    if (room.videoState.isPlaying) {
      expectedTime += timeSinceUpdate * room.videoState.playbackRate;
    }

    const drift = Math.abs(expectedTime - clientTime);

    return {
      expectedTime,
      drift,
      needsCorrection: drift > config.SYNC_THRESHOLD,
      videoState: {
        ...room.videoState,
        serverTimestamp: Date.now()
      }
    };
  }
}

module.exports = { SyncController: new SyncController() };
