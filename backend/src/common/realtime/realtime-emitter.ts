import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';

@Injectable()
export class RealtimeEmitter {
  private server: Server | null = null;

  setServer(server: Server): void {
    this.server = server;
  }

  emitToRooms(rooms: readonly string[], eventName: string, payload: unknown): void {
    if (this.server === null) {
      throw new Error('Socket.IO server가 아직 준비되지 않았습니다.');
    }
    for (const room of rooms) {
      this.server.to(room).emit(eventName, payload);
    }
  }
}
