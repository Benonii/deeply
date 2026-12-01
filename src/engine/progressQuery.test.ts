import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readProgressQueryInput } from './progressQuery';

describe('the saved progress query', () => {
  it('waits while sign-in is still loading, so a device row never stands in for the account row', () => {
    assert.equal(readProgressQueryInput('device-one', true), 'skip');
  });

  it('asks for the device row once sign-in has settled', () => {
    assert.deepEqual(readProgressQueryInput('device-one', false), { deviceId: 'device-one' });
  });
});
