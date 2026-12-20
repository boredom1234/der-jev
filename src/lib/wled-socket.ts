import type { WledInfo } from '@/lib/wled';

export const WLED_WS_ESP32_MAX_BYTES = 1428;
export const WLED_WS_ESP8266_MAX_BYTES = 528;
export const WLED_WS_UNKNOWN_MAX_BYTES = 528;

export type WledSocketPush = {
  info?: WledInfo;
  state?: {
    seg?: unknown;
  };
  success?: unknown;
  error?: unknown;
};

export type WledSocketResult =
  | { ok: true }
  | { ok: false; reason: 'oversized' | 'error' | 'closed' | 'timeout'; detail: string };

type PendingConnect = {
  resolve: () => void;
  reject: (error: Error) => void;
};

type PendingSend = {
  resolve: (result: WledSocketResult) => void;
  timer: ReturnType<typeof setTimeout>;
};

export function fitsWledSocketFrame(payload: string, arch: unknown): boolean {
  const normalizedArch = typeof arch === 'string' ? arch.toLowerCase() : '';

  if (normalizedArch === 'esp32') {
    return payload.length <= WLED_WS_ESP32_MAX_BYTES;
  }

  if (normalizedArch === 'esp8266') {
    return payload.length <= WLED_WS_ESP8266_MAX_BYTES;
  }

  return payload.length <= WLED_WS_UNKNOWN_MAX_BYTES;
}

function parsePush(data: unknown): WledSocketPush | null {
  if (typeof data !== 'string') {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(data);

    if (parsed && typeof parsed === 'object') {
      return parsed as WledSocketPush;
    }
  } catch {
    return null;
  }

  return null;
}

export class WledSocket {
  private readonly onPush: (push: WledSocketPush, host: string) => void;
  private host: string | null = null;
  private socket: WebSocket | null = null;
  private generation = 0;
  private pendingConnect: PendingConnect | null = null;
  private pendingSend: PendingSend | null = null;
  private connecting: Promise<void> | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(onPush: (push: WledSocketPush, host: string) => void) {
    this.onPush = onPush;
  }

  connect(host: string, timeoutMs: number): Promise<void> {
    if (this.host === host) {
      if (this.socket?.readyState === WebSocket.OPEN) {
        return Promise.resolve();
      }

      if (this.connecting) {
        return this.connecting;
      }
    }

    this.disconnectSocket('WLED WebSocket reconnecting');
    this.host = host;

    const generation = ++this.generation;
    const connecting = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.generation !== generation) {
          return;
        }

        this.disconnectSocket(`WLED WebSocket connect timed out (${timeoutMs}ms)`);
      }, timeoutMs);

      const pending: PendingConnect = {
        resolve: () => {
          clearTimeout(timer);
          if (this.pendingConnect === pending) {
            this.pendingConnect = null;
          }
          resolve();
        },
        reject: (error) => {
          clearTimeout(timer);
          if (this.pendingConnect === pending) {
            this.pendingConnect = null;
          }
          reject(error);
        },
      };

      this.pendingConnect = pending;

      let ws: WebSocket;

      try {
        ws = new WebSocket(`ws://${host}/ws`);
      } catch (error) {
        clearTimeout(timer);
        this.pendingConnect = null;
        reject(error instanceof Error ? error : new Error('Could not open WLED WebSocket'));
        return;
      }

      this.socket = ws;

      ws.onmessage = (event) => {
        if (this.generation !== generation || this.socket !== ws) {
          return;
        }
        this.handleMessage(event.data);
      };

      ws.onerror = () => {
        if (this.generation !== generation || this.socket !== ws) {
          return;
        }
        this.disconnectSocket('WLED WebSocket error');
      };

      ws.onclose = (event) => {
        if (this.generation !== generation || this.socket !== ws) {
          return;
        }
        const code = typeof event.code === 'number' ? ` (${event.code})` : '';
        this.disconnectSocket(`WLED WebSocket closed${code}`);
      };
    });

    this.connecting = connecting;
    connecting.then(
      () => {
        if (this.connecting === connecting) {
          this.connecting = null;
        }
      },
      () => {
        if (this.connecting === connecting) {
          this.connecting = null;
        }
      }
    );

    return connecting;
  }

  send(payload: string, timeoutMs: number): Promise<WledSocketResult> {
    const result = this.queue.then(() => this.sendNow(payload, timeoutMs));
    this.queue = result.then(
      () => undefined,
      () => undefined
    );
    return result;
  }

  close(): void {
    this.disconnectSocket('WLED WebSocket connection closed');
    this.host = null;
  }

  private async sendNow(payload: string, timeoutMs: number): Promise<WledSocketResult> {
    const host = this.host;

    if (!host) {
      return { ok: false, reason: 'closed', detail: 'No WLED host configured' };
    }

    try {
      await this.connect(host, timeoutMs);
    } catch (error) {
      return {
        ok: false,
        reason: 'closed',
        detail: error instanceof Error ? error.message : 'WLED WebSocket connect failed',
      };
    }

    const ws = this.socket;

    if (!ws || ws.readyState !== WebSocket.OPEN) {
      return { ok: false, reason: 'closed', detail: 'WLED WebSocket is not open' };
    }

    return new Promise((resolve) => {
      const pending: PendingSend = {
        resolve,
        timer: setTimeout(() => {
          if (this.pendingSend !== pending) {
            return;
          }

          this.pendingSend = null;
          this.disconnectSocket(`WLED WebSocket response timed out (${timeoutMs}ms)`);
          resolve({ ok: false, reason: 'timeout', detail: `No response in ${timeoutMs}ms` });
        }, timeoutMs),
      };

      this.pendingSend = pending;

      try {
        ws.send(payload);
      } catch {
        this.completeSend(pending, {
          ok: false,
          reason: 'closed',
          detail: 'Could not send WLED WebSocket message',
        });
      }
    });
  }

  private handleMessage(data: unknown): void {
    const push = parsePush(data);

    if (!push) {
      return;
    }

    if (this.host) {
      this.onPush(push, this.host);
    }

    if (this.pendingConnect && push.info && typeof push.info === 'object') {
      this.pendingConnect.resolve();
    }

    const send = this.pendingSend;

    if (!send) {
      return;
    }

    if (push.error !== undefined && push.error !== null) {
      const oversized = push.error === 9 || push.error === '9';
      this.completeSend(send, {
        ok: false,
        reason: oversized ? 'oversized' : 'error',
        detail: `WLED error ${String(push.error)}`,
      });
      return;
    }

    if (push.success === true || push.state !== undefined || push.info !== undefined) {
      this.completeSend(send, { ok: true });
    }
  }

  private completeSend(send: PendingSend, result: WledSocketResult): void {
    clearTimeout(send.timer);
    if (this.pendingSend === send) {
      this.pendingSend = null;
    }
    send.resolve(result);
  }

  private disconnectSocket(detail: string): void {
    this.generation += 1;

    const ws = this.socket;
    this.socket = null;

    if (ws) {
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;

      try {
        ws.close();
      } catch {
        // Ignore close errors on an already closed socket.
      }
    }

    const connect = this.pendingConnect;
    this.pendingConnect = null;
    connect?.reject(new Error(detail));

    const send = this.pendingSend;
    this.pendingSend = null;

    if (send) {
      clearTimeout(send.timer);
      send.resolve({ ok: false, reason: 'closed', detail });
    }
  }
}
