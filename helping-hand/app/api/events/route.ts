import { NextRequest } from 'next/server';
import connectDB from '@/lib/mongodb';
import { getOrCreateCurrentUser, handleApiAuthError } from '@/lib/userHelper';
import { getAcceptedFriendIds } from '@/lib/friendships';
import {
  subscribeUser,
  emitToUsers,
  getOnlineUserIds,
  type RealtimeEvent,
} from '@/lib/realtime';

export async function GET(req: NextRequest) {
  try {
    const currentUser = await getOrCreateCurrentUser();
    await connectDB();
    const userId = String(currentUser._id);
    const friendIds = await getAcceptedFriendIds(userId);

    const encoder = new TextEncoder();

    let cleanup: (() => void) | null = null;

    const stream = new ReadableStream({
      start(controller) {
        let closed = false;
        let cleaned = false;

        const safeSend = (raw: string) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(raw));
          } catch {
            closed = true;
            cleanup?.();
          }
        };

        const sendEvent = (event: RealtimeEvent) => {
          safeSend(`data: ${JSON.stringify(event)}\n\n`);
        };

        const { unsubscribe, becameOnline } = subscribeUser(userId, sendEvent);

        // Immediately flush retry interval + comment so browsers & proxies open the stream
        safeSend(`retry: 2000\n: connected\n\n`);

        // Send initial connected snapshot with currently online friends
        sendEvent({
          type: 'connected',
          userId,
          onlineUserIds: getOnlineUserIds(friendIds),
          timestamp: new Date().toISOString(),
        });

        // Notify accepted friends that this user came online
        if (becameOnline && friendIds.length > 0) {
          emitToUsers(friendIds, {
            type: 'presence',
            userId,
            online: true,
            timestamp: new Date().toISOString(),
          });
        }

        // Periodic SSE comment heartbeat (15s) to prevent proxy/idle timeouts
        const heartbeat = setInterval(() => {
          safeSend(`: heartbeat ${Date.now()}\n\n`);
        }, 15000);

        cleanup = () => {
          if (cleaned) return;
          cleaned = true;
          closed = true;
          clearInterval(heartbeat);

          const wentOffline = unsubscribe();
          if (wentOffline) {
            getAcceptedFriendIds(userId)
              .then((ids) => {
                if (ids.length > 0) {
                  emitToUsers(ids, {
                    type: 'presence',
                    userId,
                    online: false,
                    timestamp: new Date().toISOString(),
                  });
                }
              })
              .catch(() => {});
          }

          try {
            controller.close();
          } catch {
            // already closed
          }
        };

        req.signal.addEventListener('abort', () => {
          cleanup?.();
        });
      },
      cancel() {
        cleanup?.();
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to open live updates stream');
  }
}
