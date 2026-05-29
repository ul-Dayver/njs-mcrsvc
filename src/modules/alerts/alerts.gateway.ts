import { OnEvent } from '@nestjs/event-emitter';
import {
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({ cors: { origin: '*' } })
export class AlertsGateway {
  @WebSocketServer()
  server: Server;

  @SubscribeMessage('join')
  handleJoin(client: Socket, streamerId: string) {
    client.join(`streamer:${streamerId}`);
  }

  @OnEvent('donation.created')
  handleDonationCreated(donation: { streamerId: string }) {
    this.server.to(`streamer:${donation.streamerId}`).emit('donation:new', donation);
  }

  @OnEvent('donation.completed')
  handleDonationCompleted(donation: { streamerId: string }) {
    this.server.to(`streamer:${donation.streamerId}`).emit('donation:completed', donation);
  }

  @OnEvent('donation.rejected')
  handleDonationRejected(donation: { streamerId: string }) {
    this.server.to(`streamer:${donation.streamerId}`).emit('donation:rejected', donation);
  }
}
