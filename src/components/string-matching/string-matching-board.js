import { Stack, Typography } from '@mui/material';
import CharacterGrid, { GridRow } from './character-grid';
import { HASH_BASE, HASH_MODULUS } from '@/helpers/stringMatching';
import styles from '@/styles/string-matching.module.css';

export default function StringMatchingBoard({ text, pattern, frame, showHashes }) {
  const { offset, previousOffset, comparison, matchedLength = 0, matches } = frame;
  const activeOffset = frame.phase === 'search' ? offset : undefined;
  const rolling = previousOffset === undefined ? undefined : frame.rolling;
  const confirmed = new Set();
  for (const start of matches) {
    for (let index = 0; index < pattern.length; index++) confirmed.add(start + index);
  }

  const focusIndex = comparison?.textIndex ?? offset;
  const focusHash = showHashes && !comparison && frame.phase === 'search';
  const indexCell = (index) => ({
    aligned: index === activeOffset,
    previous: index === previousOffset,
  });
  const textCell = (index) => {
    const window = activeOffset !== undefined && index >= activeOffset && index < activeOffset + pattern.length;
    let tone;
    if (index === comparison?.textIndex) tone = comparison.equal ? 'compare' : 'mismatch';
    else if (index === rolling?.outgoingIndex) tone = 'outgoing';
    else if (index === rolling?.incomingIndex) tone = 'incoming';
    else if (window && index - offset < matchedLength) tone = 'matched';
    return { tone, window, confirmed: confirmed.has(index), focus: !focusHash && index === focusIndex };
  };
  const patternCell = (index) => {
    if (index === comparison?.patternIndex) return { tone: comparison.equal ? 'compare' : 'mismatch' };
    return { tone: index < matchedLength ? 'matched' : undefined, window: activeOffset !== undefined };
  };

  return (
    <CharacterGrid label="Text and pattern alignment" focusIndex={focusIndex} focusHash={focusHash}>
      <GridRow label="Index" values={text.map((_, index) => index)} getCellState={indexCell} indices />
      <GridRow label="Text" values={text} getCellState={textCell} />
      <GridRow label="Pattern" values={pattern} start={offset ?? 0} getCellState={patternCell} />
      {showHashes && <HashTrack frame={frame} focus={focusHash} />}
    </CharacterGrid>
  );
}

export function PrefixTable({ pattern, frame }) {
  const { prefixTable, prefixComparison, prefixRead, prefixWrite, prefixRetry } = frame;
  const focusIndex = prefixRetry?.index ?? prefixRead ?? prefixWrite ?? prefixComparison?.index;
  const patternCell = (index) => {
    let tone;
    if (index === prefixComparison?.index || index === prefixComparison?.candidate) {
      tone = prefixComparison.equal ? 'compare' : 'mismatch';
    } else if (index === prefixRetry?.index || index === prefixRetry?.candidate) {
      tone = 'shift';
    }
    return { tone, focus: index === focusIndex };
  };
  const tableCell = (index) => {
    if (index === prefixRead) return { tone: 'shift' };
    if (index === prefixWrite) return { tone: 'matched' };
    return {};
  };

  return (
    <Stack spacing={0.75}>
      <Typography variant="subtitle1" component="h3" fontWeight={700}>
        Prefix table (LPS)
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Each entry is the length of the longest proper prefix that is also a suffix of the pattern up to that index.
      </Typography>
      <CharacterGrid label="KMP prefix table" focusIndex={focusIndex}>
        <GridRow label="Index" values={pattern.map((_, index) => index)} indices />
        <GridRow label="Pattern" values={pattern} getCellState={patternCell} />
        <GridRow label="LPS" values={prefixTable ?? pattern.map(() => null)} getCellState={tableCell} />
      </CharacterGrid>
    </Stack>
  );
}

function HashTrack({ frame, focus }) {
  const { offset = 0, hashes, hashStatus } = frame;
  const relation = hashStatus === 'different' ? '≠' : hashStatus ? '=' : '·';

  return (
    <div className={styles.row}>
      <span className={styles.label}>Hashes</span>
      <div
        className={styles.hashTrack}
        style={{ gridColumn: `${offset + 2} / span 5` }}
        data-focus={focus || undefined}
      >
        <div className={styles.hashPair} data-state={hashStatus}>
          <span className={styles.hashValue}>Window <strong>{hashes?.windowHash ?? '–'}</strong></span>
          <span className={styles.hashRelation}>{relation}</span>
          <span className={styles.hashValue}>Pattern <strong>{hashes?.patternHash ?? '–'}</strong></span>
          {hashStatus === 'collision' && <span className={styles.hashCollision}>Collision</span>}
        </div>
      </div>
    </div>
  );
}

export function RollingHashCalculation({ frame }) {
  const { hashes, rolling } = frame;

  return (
    <Stack spacing={0.75}>
      <Typography variant="subtitle1" component="h3" fontWeight={700}>
        Rolling hash
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace', overflowWrap: 'anywhere' }}>
        {rolling
          ? `((${rolling.previousHash} − ${rolling.outgoingTerm}) × ${HASH_BASE} + ${rolling.incomingCode}) mod ${HASH_MODULUS} = ${hashes.windowHash}`
          : `Base ${HASH_BASE} · Mod ${HASH_MODULUS}`}
      </Typography>
    </Stack>
  );
}
