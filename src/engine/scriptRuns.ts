import type { ScriptRun } from '../types';

const SUPERSCRIPT_CHARACTERS = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱᵃᵇᶜᵈᵉᶠᵍʰʲᵏˡᵐᵒᵖʳˢᵗᵘᵛʷˣʸᶻ';

const SUPERSCRIPT_PLAIN_CHARACTERS = '0123456789+−=()niabcdefghjklmoprstuvwxyz';

const SUBSCRIPT_CHARACTERS = '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓₕₖₗₘₙₚₛₜᵢᵣᵤᵥⱼ';

const SUBSCRIPT_PLAIN_CHARACTERS = '0123456789+−=()aeoxhklmnpstiruvj';

function mapCharacters(scriptCharacters: string, plainCharacters: string): Map<string, string> {
  const plain = [...plainCharacters];
  return new Map([...scriptCharacters].map((character, index) => [character, plain[index] ?? character]));
}

const PLAIN_BY_SUPERSCRIPT = mapCharacters(SUPERSCRIPT_CHARACTERS, SUPERSCRIPT_PLAIN_CHARACTERS);

const PLAIN_BY_SUBSCRIPT = mapCharacters(SUBSCRIPT_CHARACTERS, SUBSCRIPT_PLAIN_CHARACTERS);

function readCharacterRun(character: string, start: number): ScriptRun {
  const superscript = PLAIN_BY_SUPERSCRIPT.get(character);
  if (superscript) return { kind: 'superscript', text: superscript, start };
  const subscript = PLAIN_BY_SUBSCRIPT.get(character);
  if (subscript) return { kind: 'subscript', text: subscript, start };
  return { kind: 'plain', text: character, start };
}

export function splitScriptRuns(text: string): ScriptRun[] {
  const runs: ScriptRun[] = [];
  let start = 0;
  for (const character of text) {
    const characterRun = readCharacterRun(character, start);
    const lastRun = runs.at(-1);
    if (lastRun?.kind === characterRun.kind) lastRun.text = `${lastRun.text}${characterRun.text}`;
    else runs.push(characterRun);
    start += character.length;
  }
  return runs;
}
