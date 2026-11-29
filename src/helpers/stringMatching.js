export const HASH_BASE = 256;
export const HASH_MODULUS = 101;

function describeCharacter(character) {
  return JSON.stringify(character);
}

function compareAt(text, pattern, offset, patternIndex, record, action = 'Compare') {
  const textIndex = offset + patternIndex;
  const actual = text[textIndex];
  const expected = pattern[patternIndex];
  const equal = actual === expected;
  const comparison = { textIndex, patternIndex, equal };
  record(
    `${action} text[${textIndex}] (${describeCharacter(actual)}) and pattern[${patternIndex}] (${describeCharacter(expected)}). ${equal ? 'Equal.' : 'Different.'}`,
    { offset, comparison, matchedLength: patternIndex },
  );
  return equal;
}

function naiveSearch(text, pattern, record, match) {
  const lastOffset = text.length - pattern.length;

  for (let offset = 0; offset <= lastOffset; offset++) {
    if (offset > 0) {
      record(`Shift the pattern one place right, from index ${offset - 1} to ${offset}.`, {
        offset, previousOffset: offset - 1,
      });
    }
    let index = 0;
    while (index < pattern.length && compareAt(text, pattern, offset, index, record)) {
      index++;
    }
    if (index === pattern.length) match(offset, { matchedLength: pattern.length });
  }
}

function buildPrefixTable(pattern, record) {
  let table = Array(pattern.length).fill(null);
  let length = 0;

  const write = (index) => {
    table = [...table];
    table[index] = length;
    record(`Set LPS[${index}] to ${length}.`, {
      phase: 'prefix', prefixTable: table, prefixWrite: index,
    });
  };

  write(0);
  let index = 1;
  while (index < pattern.length) {
    const equal = pattern[index] === pattern[length];
    record(
      `Compare pattern[${index}] (${describeCharacter(pattern[index])}) and pattern[${length}] (${describeCharacter(pattern[length])}). ${equal ? 'Equal.' : 'Different.'}`,
      {
        phase: 'prefix',
        prefixTable: table,
        prefixComparison: { index, candidate: length, equal },
      },
    );

    if (!equal && length > 0) {
      const lookup = length - 1;
      record(`Fall back from prefix length ${length} to LPS[${lookup}] = ${table[lookup]} and retry pattern[${index}].`, {
        phase: 'prefix', prefixTable: table, prefixRead: lookup,
        prefixRetry: { index, candidate: table[lookup] },
      });
      length = table[lookup];
    } else {
      if (equal) length++;
      write(index);
      index++;
    }
  }

  return table;
}

function kmpSearch(text, pattern, record, match) {
  const prefixTable = buildPrefixTable(pattern, record);
  const searchStep = (message, details) => record(message, { prefixTable, ...details });
  let textIndex = 0;
  let patternIndex = 0;

  const fallback = (previousOffset) => {
    const lookup = patternIndex - 1;
    const length = prefixTable[lookup];
    const offset = textIndex - length;
    const detail = length > 0
      ? `Keep ${length} matched ${length === 1 ? 'character' : 'characters'}.`
      : 'Restart with the first pattern character.';
    searchStep(
      `Fall back to LPS[${lookup}] = ${length}. Shift the pattern from index ${previousOffset} to ${offset}. ${detail}`,
      { offset, previousOffset, matchedLength: length, prefixRead: lookup },
    );
    patternIndex = length;
  };

  while (textIndex < text.length) {
    const offset = textIndex - patternIndex;
    if (compareAt(text, pattern, offset, patternIndex, searchStep)) {
      textIndex++;
      patternIndex++;
      if (patternIndex === pattern.length) {
        match(offset, { prefixTable, matchedLength: pattern.length });
        if (textIndex < text.length) fallback(offset);
      }
    } else if (patternIndex > 0) {
      fallback(offset);
    } else {
      textIndex++;
      if (textIndex < text.length) {
        searchStep(`Shift the pattern one place right, from index ${offset} to ${textIndex}.`, {
          offset: textIndex, previousOffset: offset,
        });
      }
    }
  }
  return prefixTable;
}

function modulo(value) {
  return ((value % HASH_MODULUS) + HASH_MODULUS) % HASH_MODULUS;
}

function hash(characters) {
  return characters.reduce((value, character) => modulo(value * HASH_BASE + character.codePointAt(0)), 0);
}

function rabinKarpSearch(text, pattern, record, match) {
  const size = pattern.length;
  const lastOffset = text.length - size;
  const patternHash = hash(pattern);
  let windowHash = hash(text.slice(0, size));
  let leadingWeight = 1;
  for (let index = 1; index < size; index++) leadingWeight = modulo(leadingWeight * HASH_BASE);

  let rolling;
  let hashStatus;
  const hashDetails = () => ({ hashes: { patternHash, windowHash }, rolling, hashStatus });
  const hashStep = (message, details) => record(message, { ...hashDetails(), ...details });
  hashStep('Compute the pattern hash and the hash of the first text window.', { offset: 0 });

  for (let offset = 0; offset <= lastOffset; offset++) {
    const hashesEqual = patternHash === windowHash;
    hashStatus = hashesEqual ? 'candidate' : 'different';
    hashStep(
      hashesEqual ? 'The hashes are equal. Verify the window character by character.' : 'The hashes differ. Skip character comparisons for this window.',
      { offset },
    );
    if (hashesEqual) {
      let index = 0;
      while (index < size && compareAt(text, pattern, offset, index, hashStep, 'Verify')) index++;
      if (index === size) {
        hashStatus = 'verified';
        match(offset, { ...hashDetails(), matchedLength: size });
      } else {
        hashStatus = 'collision';
        hashStep('Hash collision. The hashes agree, but the characters differ.', {
          offset, comparison: { textIndex: offset + index, patternIndex: index, equal: false },
          matchedLength: index,
        });
      }
    }

    if (offset < lastOffset) {
      const outgoingIndex = offset;
      const incomingIndex = offset + size;
      const previousHash = windowHash;
      const outgoingTerm = modulo(text[outgoingIndex].codePointAt(0) * leadingWeight);
      const incomingCode = text[incomingIndex].codePointAt(0);
      windowHash = modulo((previousHash - outgoingTerm) * HASH_BASE + incomingCode);
      rolling = { outgoingIndex, incomingIndex, previousHash, outgoingTerm, incomingCode };
      hashStatus = undefined;

      hashStep(
        `Shift the window from index ${offset} to ${offset + 1}. Remove text[${outgoingIndex}] (${describeCharacter(text[outgoingIndex])}) and add text[${incomingIndex}] (${describeCharacter(text[incomingIndex])}).`,
        { offset: offset + 1, previousOffset: offset },
      );
    }
  }
}

export function buildStringMatchingTrace(algorithm, text, pattern) {
  if (!pattern.length) return [];

  const steps = [];
  let matches = [];
  const record = (message, details) => steps.push({ phase: 'search', message, matches, ...details });
  const match = (offset, details) => {
    matches = [...matches, offset];
    record(`Match found at index ${offset}.`, { offset, ...details });
  };

  if (pattern.length > text.length) {
    record('No matches. The pattern is longer than the text.', { phase: 'done' });
  } else {
    let prefixTable;
    if (algorithm === 'KMP') prefixTable = kmpSearch(text, pattern, record, match);
    else if (algorithm === 'RabinKarp') rabinKarpSearch(text, pattern, record, match);
    else naiveSearch(text, pattern, record, match);

    const { offset, hashes, rolling, hashStatus } = steps.at(-1);
    const result = matches.length === 1 ? '1 match found.' : `${matches.length} matches found.`;
    record(`Search complete. ${result}`, { phase: 'done', prefixTable, offset, hashes, rolling, hashStatus });
  }

  return steps;
}
