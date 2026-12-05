/**
 * A stand-in for the browser's EventSource: the tests push frames by
 * hand and check who hears them.
 */
export class FakeEventSource {
  static instances: FakeEventSource[] = [];
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;

  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  readyState: number = FakeEventSource.OPEN;
  closed = false;

  constructor(
    readonly url: string,
    readonly options?: { withCredentials?: boolean },
  ) {
    FakeEventSource.instances.push(this);
  }

  close(): void {
    this.closed = true;
    this.readyState = FakeEventSource.CLOSED;
  }

  /** The server sends a frame. */
  emit(payload: string): void {
    this.onmessage?.({ data: payload });
  }
}

/** The connection the module opened; it fails when there is none. */
export function openedSource(): FakeEventSource {
  const instance = FakeEventSource.instances[0];
  if (!instance) throw new Error("the stream was not opened");
  return instance;
}
