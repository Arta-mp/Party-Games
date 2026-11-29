/**
 * Minimal MQTT 3.1.1 client over WebSocket (QoS 0 publish/subscribe, keep-alive, auto-reconnect).
 * Just enough to use a public broker as a message relay; no library, ~2 KB.
 */
export type MqttHandler = (topic: string, payload: string) => void;

const enc = new TextEncoder();
const dec = new TextDecoder();

function str(s: string): number[] {
  const b = enc.encode(s);
  return [b.length >> 8, b.length & 255, ...b];
}

function varLen(n: number): number[] {
  const out: number[] = [];
  do {
    let d = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) d |= 128;
    out.push(d);
  } while (n > 0);
  return out;
}

const packet = (first: number, body: number[] | Uint8Array) =>
  new Uint8Array([first, ...varLen(body.length), ...body]);

export class MqttClient {
  private ws: WebSocket | null = null;
  private ready = false;
  private closed = false;
  private subs = new Map<string, Set<MqttHandler>>();
  private queue: Uint8Array[] = [];
  private nextId = 1;
  private ping: ReturnType<typeof setInterval> | null = null;
  private retryMs = 1000;
  private buf = new Uint8Array(0);

  constructor(
    readonly url: string,
    private auth: { username: string; password: string } | null = null,
  ) {
    this.connect();
  }

  get isReady() {
    return this.ready;
  }

  private connect() {
    if (this.closed) return;
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url, ['mqtt']);
    } catch {
      return this.retry();
    }
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    ws.onopen = () => {
      const flags = this.auth ? 0b11000010 : 0b00000010; // clean session (+ user/pass)
      const body = [...str('MQTT'), 4, flags, 0, 30, ...str(`pg${Math.random().toString(36).slice(2, 12)}`)];
      if (this.auth) body.push(...str(this.auth.username), ...str(this.auth.password));
      ws.send(packet(0x10, body));
    };
    ws.onmessage = (e) => this.onBytes(new Uint8Array(e.data as ArrayBuffer));
    ws.onclose = () => {
      this.ready = false;
      if (this.ping) clearInterval(this.ping);
      this.ping = null;
      this.retry();
    };
    ws.onerror = () => undefined;
  }

  private retry() {
    if (this.closed) return;
    const wait = this.retryMs;
    this.retryMs = Math.min(this.retryMs * 2, 30_000);
    setTimeout(() => this.connect(), wait);
  }

  private onBytes(chunk: Uint8Array) {
    // a frame may carry several packets (or, rarely, part of one)
    const all = new Uint8Array(this.buf.length + chunk.length);
    all.set(this.buf);
    all.set(chunk, this.buf.length);
    let i = 0;
    while (i < all.length) {
      let mult = 1;
      let len = 0;
      let j = i + 1;
      let byte: number;
      do {
        if (j >= all.length) {
          this.buf = all.slice(i);
          return;
        }
        byte = all[j++]!;
        len += (byte & 127) * mult;
        mult *= 128;
      } while (byte & 128);
      if (j + len > all.length) {
        this.buf = all.slice(i);
        return;
      }
      this.onPacket(all[i]!, all.subarray(j, j + len));
      i = j + len;
    }
    this.buf = new Uint8Array(0);
  }

  private onPacket(first: number, body: Uint8Array) {
    const type = first >> 4;
    if (type === 2) {
      // CONNACK
      if (body[1] !== 0) return this.ws?.close();
      this.ready = true;
      this.retryMs = 1000;
      for (const topic of this.subs.keys()) this.sendSubscribe(topic);
      for (const p of this.queue.splice(0)) this.ws?.send(p);
      this.ping = setInterval(() => this.ws?.send(new Uint8Array([0xc0, 0])), 20_000);
    } else if (type === 3) {
      // PUBLISH (QoS 0 only)
      const tlen = (body[0]! << 8) | body[1]!;
      const topic = dec.decode(body.subarray(2, 2 + tlen));
      const qos = (first >> 1) & 3;
      const payload = dec.decode(body.subarray(2 + tlen + (qos ? 2 : 0)));
      this.subs.get(topic)?.forEach((h) => h(topic, payload));
    }
  }

  private sendSubscribe(topic: string) {
    const id = this.nextId++ & 0xffff || 1;
    this.ws?.send(packet(0x82, [id >> 8, id & 255, ...str(topic), 0]));
  }

  subscribe(topic: string, handler: MqttHandler): () => void {
    let set = this.subs.get(topic);
    if (!set) {
      set = new Set();
      this.subs.set(topic, set);
      if (this.ready) this.sendSubscribe(topic);
    }
    set.add(handler);
    return () => {
      const s = this.subs.get(topic);
      if (!s) return;
      s.delete(handler);
      if (s.size === 0) {
        this.subs.delete(topic);
        if (this.ready) {
          const id = this.nextId++ & 0xffff || 1;
          this.ws?.send(packet(0xa2, [id >> 8, id & 255, ...str(topic)]));
        }
      }
    };
  }

  publish(topic: string, payload: string) {
    const p = packet(0x30, [...str(topic), ...enc.encode(payload)]);
    if (this.ready) this.ws?.send(p);
    else if (this.queue.length < 200) this.queue.push(p);
  }

  close() {
    this.closed = true;
    if (this.ping) clearInterval(this.ping);
    try {
      this.ws?.send(new Uint8Array([0xe0, 0])); // DISCONNECT
    } catch {
      /* already closed */
    }
    this.ws?.close();
  }
}
