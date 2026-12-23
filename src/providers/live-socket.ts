// The parts of a WebSocket Peb uses, so tests can stand in for the network.
export type LiveSocket = {
  binaryType: string;
  readyState: number;
  send: (data: ArrayBufferLike | ArrayBufferView | string) => void;
  close: () => void;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: (() => void) | null;
  onclose: (() => void) | null;
};
export type ConnectSocket = (url: string, protocols: string[]) => LiveSocket;

export const SOCKET_OPEN = 1;
