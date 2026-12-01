import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { splitScriptRuns } from './scriptRuns';

describe('splitScriptRuns', () => {
  it('leaves text without superscripts or subscripts as one plain run', () => {
    assert.deepEqual(splitScriptRuns('HKDF expands a key'), [{ kind: 'plain', text: 'HKDF expands a key', start: 0 }]);
  });

  it('marks the superscript exponent and the subscript in a key notation', () => {
    assert.deepEqual(splitScriptRuns('k ∈ᵣ {0,1}¹²⁸'), [
      { kind: 'plain', text: 'k ∈', start: 0 },
      { kind: 'subscript', text: 'r', start: 3 },
      { kind: 'plain', text: ' {0,1}', start: 4 },
      { kind: 'superscript', text: '128', start: 10 }
    ]);
  });

  it('marks indexed variables and powers in a formula', () => {
    assert.deepEqual(splitScriptRuns('x₁ = 2⁶⁴ mod p'), [
      { kind: 'plain', text: 'x', start: 0 },
      { kind: 'subscript', text: '1', start: 1 },
      { kind: 'plain', text: ' = 2', start: 2 },
      { kind: 'superscript', text: '64', start: 6 },
      { kind: 'plain', text: ' mod p', start: 8 }
    ]);
  });

  it('reads signs and letters in exponents', () => {
    assert.deepEqual(splitScriptRuns('2⁻ⁿ and aᵢⱼ'), [
      { kind: 'plain', text: '2', start: 0 },
      { kind: 'superscript', text: '−n', start: 1 },
      { kind: 'plain', text: ' and a', start: 3 },
      { kind: 'subscript', text: 'ij', start: 9 }
    ]);
  });

  it('reads every superscript and subscript digit', () => {
    assert.deepEqual(splitScriptRuns('⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉'), [
      { kind: 'superscript', text: '0123456789', start: 0 },
      { kind: 'subscript', text: '0123456789', start: 10 }
    ]);
  });

  it('returns nothing for empty text', () => {
    assert.deepEqual(splitScriptRuns(''), []);
  });
});
