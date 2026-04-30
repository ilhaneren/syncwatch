const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const config = require('./config');
const { setupSocketHandlers } = require('./socket/handler');

const app = express();
const httpServer = createServer(app);

// CORS
app.use(cors({ origin: config.CORS_ORIGIN }));
app.use(express.json());

// Socket.IO
const io = new Server(httpServer, {
  cors: {
    origin: config.CORS_ORIGIN,
    methods: ['GET', 'POST']
  },
  transports: ['websocket', 'polling']
});

// Setup socket event handlers
setupSocketHandlers(io);

// Health check
app.get('/health', (req, res) => {
  const { RoomManager } = require('./rooms/room-manager');
  const stats = RoomManager.getStats();
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    rooms: stats.roomCount,
    users: stats.userCount
  });
});

// Start server
httpServer.listen(config.PORT, () => {
  console.log(`[SyncWatch Server] Running on port ${config.PORT}`);
  console.log(`[SyncWatch Server] Health check: http://localhost:${config.PORT}/health`);
});
