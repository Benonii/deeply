import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildEmbedURL, collectWatchedSecond, formatClock } from './youtube';

const clip = { youtubeId: 'Bzfu83LiEZs', origin: 'https://app.example.com' };

describe('youtube clips', () => {
  it('embeds the privacy host from the start, with no stop point', () => {
    const url = new URL(buildEmbedURL(clip));
    assert.equal(url.origin, 'https://www.youtube-nocookie.com');
    assert.equal(url.pathname, '/embed/Bzfu83LiEZs');
    assert.equal(url.searchParams.get('start'), null);
    assert.equal(url.searchParams.get('end'), null);
    assert.equal(url.searchParams.get('enablejsapi'), '1');
    assert.equal(url.searchParams.get('origin'), clip.origin);
  });

  it('counts each second of the relevant part once', () => {
    const watched = new Set<number>();
    for (const time of [0.2, 10.1, 10.9, 11.2, 12.8]) collectWatchedSecond(watched, time, 120);
    assert.equal(watched.size, 4);
  });

  it('ignores time past the relevant part', () => {
    const watched = new Set<number>();
    for (const time of [120, 300]) collectWatchedSecond(watched, time, 120);
    assert.equal(watched.size, 0);
  });

  it('reads seconds as minutes and seconds', () => {
    assert.equal(formatClock(10), '0:10');
    assert.equal(formatClock(110), '1:50');
    assert.equal(formatClock(3601), '60:01');
  });
});
