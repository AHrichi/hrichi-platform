/**
 * Fetches a whole video, telling how much of it is here (0 to 1). The
 * hosting answers a request for a part with the whole file, which an iPhone
 * refuses to play, so a video is played from memory (as `TourVideoFiles`
 * does). A missing file comes back as the app's own page: refused too.
 */
export async function fetchVideo(
  src: string,
  bytes: number,
  signal: AbortSignal,
  arrived: (share: number) => void,
): Promise<Blob> {
  const response = await fetch(src, { signal });
  const type = response.headers.get('content-type') ?? '';
  if (!response.ok || !type.startsWith('video/') || !response.body) {
    throw new Error(`${src}: ${response.status} ${type}`);
  }
  const parts: BlobPart[] = [];
  let read = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    read += value.length;
    arrived(Math.min(1, read / bytes));
  }
  return new Blob(parts, { type });
}
