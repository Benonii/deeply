import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createAgentKeySecret, readBearerCredential } from './agentKeys';

describe('readBearerCredential', () => {
  it('reads a well-formed key from a bearer header', () => {
    const secret = createAgentKeySecret();
    assert.deepEqual(readBearerCredential(`Bearer ${secret}`), { kind: 'agentKey', secret });
    assert.deepEqual(readBearerCredential(`bearer   ${secret}`), { kind: 'agentKey', secret });
  });

  it('reads any other bearer token as an access token', () => {
    for (const token of ['oQkXyzAbcDefGhiJklMnoPqrStuVwxYz12', 'sk-123', 'abc.def_ghi~jkl+mno/pqr=='])
      assert.deepEqual(readBearerCredential(`Bearer ${token}`), { kind: 'accessToken', token }, token);
  });

  it('calls a header with no credential missing', () => {
    for (const header of [null, '', 'Bearer', 'Bearer   ', 'Basic dXNlcjpwYXNz'])
      assert.deepEqual(readBearerCredential(header), { kind: 'missing' }, String(header));
  });

  it('calls a key or token in the wrong shape malformed', () => {
    for (const header of [
      'Bearer dk_notarealkey',
      `Bearer ${createAgentKeySecret()}x`,
      'Bearer dk_abc def',
      'Bearer token with spaces',
      'Bearer "quoted"'
    ])
      assert.deepEqual(readBearerCredential(header), { kind: 'malformed' }, header);
  });
});
