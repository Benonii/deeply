import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { stripCitationMarkers } from './citationMarkers';

const MARKER_START = String.fromCharCode(0xe200);
const MARKER_END = String.fromCharCode(0xe201);
const MARKER_SEPARATOR = String.fromCharCode(0xe202);

describe('stripCitationMarkers', () => {
  it('removes a provider citation marker from a reply', () => {
    const text = `Each next() call yields the next number. ${MARKER_START}cite${MARKER_SEPARATOR}turn0search0${MARKER_END}`;
    assert.equal(stripCitationMarkers(text), 'Each next() call yields the next number.');
  });

  it('removes a marker cut off while streaming', () => {
    const text = `The answer is 443. ${MARKER_START}cite${MARKER_SEPARATOR}tur`;
    assert.equal(stripCitationMarkers(text), 'The answer is 443.');
  });

  it('removes a source link the provider put in brackets after a sentence', () => {
    const text = 'Canberra is the capital. ([dfat.gov.au](https://www.dfat.gov.au/about?utm_source=example))';
    assert.equal(stripCitationMarkers(text), 'Canberra is the capital.');
  });

  it('leaves ordinary text alone', () => {
    assert.equal(stripCitationMarkers('Port 443 (HTTPS).'), 'Port 443 (HTTPS).');
  });
});
