import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { askPhoneApp, isPhoneApp } from './phoneApp';

function openPage(farmShell: string | undefined, sentMessages: string[]) {
  Object.assign(globalThis, {
    document: { documentElement: { dataset: { farmShell } } },
    window: farmShell ? { FarmNative: { postMessage: (message: string) => sentMessages.push(message) } } : {}
  });
}

describe('the page inside the phone app', () => {
  afterEach(() => {
    for (const name of ['document', 'window']) Reflect.deleteProperty(globalThis, name);
  });

  it('asks the app for what a web page cannot do', () => {
    const sentMessages: string[] = [];
    openPage('android', sentMessages);
    askPhoneApp({ action: 'theme', choice: 'dark' });
    assert.equal(isPhoneApp(), true);
    assert.deepEqual(sentMessages, ['{"type":"deeply","action":"theme","choice":"dark"}']);
  });

  it('asks nobody in a normal browser', () => {
    openPage(undefined, []);
    askPhoneApp({ action: 'theme', choice: 'dark' });
    assert.equal(isPhoneApp(), false);
  });
});
