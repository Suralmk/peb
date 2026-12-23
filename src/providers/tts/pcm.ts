// Streamed speech arrives in network-sized pieces that may split a 16-bit sample in two. This
// hands it on in whole samples: the first piece as soon as there is a little, then about 100 ms at
// a time.
const FIRST_MS = 40;
const PIECE_MS = 100;

export async function* pcmPieces(
  chunks: AsyncIterable<Uint8Array>,
  sampleRate: number,
): AsyncGenerator<Uint8Array, void, undefined> {
  const bytesFor = (ms: number): number => Math.floor((sampleRate * ms) / 1000) * 2;
  let want = bytesFor(FIRST_MS);
  let held: Uint8Array[] = [];
  let size = 0;
  const take = (): Uint8Array => {
    const all = new Uint8Array(size);
    let at = 0;
    for (const part of held) {
      all.set(part, at);
      at += part.length;
    }
    const even = size - (size % 2);
    held = even < size ? [all.slice(even)] : [];
    size -= even;
    return all.slice(0, even);
  };
  for await (const chunk of chunks) {
    held.push(chunk);
    size += chunk.length;
    if (size < want) continue;
    want = bytesFor(PIECE_MS);
    yield take();
  }
  if (size >= 2) yield take();
}

// A fetch body as an async iterable. Stopping early closes the connection.
export async function* readBody(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<Uint8Array, void, undefined> {
  const reader = body.getReader();
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) return;
      yield next.value;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

// Waits for the first piece, so a voice that sends nothing is a failure and not a silent line.
export async function firstThenRest(
  pieces: AsyncGenerator<Uint8Array, void, undefined>,
): Promise<AsyncIterable<Uint8Array> | undefined> {
  const first = await pieces.next();
  if (first.done === true) return undefined;
  return (async function* () {
    try {
      yield first.value;
      yield* pieces;
    } finally {
      await pieces.return();
    }
  })();
}
