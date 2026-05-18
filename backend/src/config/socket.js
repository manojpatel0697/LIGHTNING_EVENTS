let ioInstance = null;

const initSocketIO = (io) => {
  ioInstance = io;

  io.on('connection', (socket) => {
    console.log(`🔌 Client connected: ${socket.id}`);

    socket.on('join-admin', () => {
      socket.join('admin-room');
      console.log(`👑 Admin joined admin-room`);
    });

    socket.on('disconnect', () => {
      console.log(`🔌 Client disconnected: ${socket.id}`);
    });
  });
};

const getIO = () => {
  if (!ioInstance) {
    throw new Error('Socket.IO not initialized');
  }
  return ioInstance;
};

const emitToAdmin = (event, data) => {
  try {
    const io = getIO();
    io.to('admin-room').emit(event, data);
  } catch (err) {
    console.error('Socket emit error:', err.message);
  }
};

module.exports = { initSocketIO, getIO, emitToAdmin };
