/** Build an outbound watch link without contacting YouTube. */
export function youtubeWatchUrl(videoId: string, startSeconds?: number) {
  const url = new URL('https://www.youtube.com/watch');
  url.searchParams.set('v', videoId);
  if (startSeconds !== undefined)
    url.searchParams.set('t', `${String(startSeconds)}s`);
  return url.href;
}
