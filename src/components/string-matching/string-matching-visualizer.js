import { useEffect, useMemo, useState } from 'react';
import { Box, Divider, Paper, Stack, TextField, Typography } from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import ColorLegend from '@/components/common/color-legend';
import ExamplePicker from '@/components/common/example-picker';
import PlaybackControls from '@/components/common/playback-controls';
import SpeedControl from '@/components/common/speed-control';
import useAnimationSpeed from '@/hooks/useAnimationSpeed';
import { buildStringMatchingTrace } from '@/helpers/stringMatching';
import { toneColors } from './character-grid';
import StringMatchingBoard, { PrefixTable, RollingHashCalculation } from './string-matching-board';

const limits = { text: 80, pattern: 32 };
const repeatedPrefixes = {
  name: 'Repeated prefixes',
  prompt: 'Search ABABABACABABABA for ABABA to see repeated prefixes and overlapping matches.',
  text: 'ABABABACABABABA',
  pattern: 'ABABA',
};
const examples = [repeatedPrefixes];
const ready = { index: -1, playing: false };
const legend = [
  ['Current window', 'action.hover'],
  ['Equal comparison', `${toneColors.compare}.main`],
  ['Mismatch', `${toneColors.mismatch}.main`],
  ['Matched characters', `${toneColors.matched}.main`],
];
const rollingLegend = [
  ...legend,
  ['Outgoing character', `${toneColors.outgoing}.main`],
  ['Incoming character', `${toneColors.incoming}.main`],
];
const prefixLegend = [...legend, ['Fallback', `${toneColors.shift}.main`]];
const phaseLabels = {
  ready: 'Case-sensitive · Zero-based indices',
  prefix: 'Building the prefix table',
  search: 'Searching',
  done: 'Complete',
};

export default function StringMatchingVisualizer({ algorithm, description }) {
  const [input, setInput] = useState(repeatedPrefixes);
  const [playback, setPlayback] = useState(ready);
  const { speed, setSpeed, scaleDelay } = useAnimationSpeed();
  const text = useMemo(() => Array.from(input.text), [input.text]);
  const pattern = useMemo(() => Array.from(input.pattern), [input.pattern]);
  const steps = useMemo(() => buildStringMatchingTrace(algorithm, text, pattern), [algorithm, text, pattern]);
  const { index, playing } = playback;
  const lastStep = steps.length - 1;
  const frame = steps[index] ?? { phase: 'ready', matches: [], offset: 0 };
  const disabled = steps.length === 0;
  const isRabinKarp = algorithm === 'RabinKarp';
  const isKmp = algorithm === 'KMP';

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      setPlayback((current) => current.playing
        ? { index: current.index + 1, playing: current.index + 1 < lastStep }
        : current);
    }, scaleDelay(650));
    return () => clearTimeout(timer);
  }, [index, playing, lastStep, scaleDelay, speed]);

  const loadInput = (next) => {
    setPlayback(ready);
    setInput(next);
  };

  const editInput = (field, value) => {
    loadInput({ ...input, [field]: Array.from(value).slice(0, limits[field]).join('') });
  };

  const handlePlay = () => {
    if (playing) {
      setPlayback({ index, playing: false });
    } else {
      const start = index === -1 || index === lastStep ? 0 : index;
      setPlayback({ index: start, playing: start < lastStep });
    }
  };

  return (
    <>
      <Typography paragraph>{description}</Typography>
      <Paper variant="outlined" sx={{ borderRadius: 2, p: { xs: 1.5, sm: 2.5 } }}>
        <Stack spacing={2}>
          <Typography variant="h6" component="h2">Visualizer</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Text"
              value={input.text}
              onChange={(event) => editInput('text', event.target.value)}
              helperText={`${text.length} / ${limits.text} characters`}
              multiline
              maxRows={3}
              fullWidth
              size="small"
            />
            <TextField
              label="Pattern"
              value={input.pattern}
              onChange={(event) => editInput('pattern', event.target.value)}
              helperText={`${pattern.length} / ${limits.pattern} characters`}
              multiline
              maxRows={3}
              fullWidth
              size="small"
              sx={{ maxWidth: { sm: '40%' } }}
            />
          </Stack>
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1.5}>
            <PlaybackControls
              playing={playing}
              onPlay={handlePlay}
              onNext={() => setPlayback({ index: index + 1, playing: false })}
              onReset={() => setPlayback(ready)}
              playDisabled={disabled}
              nextDisabled={disabled || playing || index === lastStep}
              resetDisabled={index === -1}
            />
            <ExamplePicker examples={examples} onSelect={loadInput} />
            <SpeedControl value={speed} onChange={setSpeed} sx={{ ml: { sm: 'auto' } }} />
          </Stack>
          <Divider />
          <Stack direction="row" gap={1} flexWrap="wrap" justifyContent="space-between" alignItems="baseline">
            <Typography variant="body2" fontWeight={700}>
              {disabled ? 'Enter a pattern to start the search.' : phaseLabels[frame.phase]}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {`Step ${index + 1} of ${steps.length}`}
            </Typography>
          </Stack>
          <Box role="status" sx={visuallyHidden}>
            {!playing && (frame.message ?? (disabled
              ? 'Enter a pattern to start the search.'
              : 'Press Play to run the search or Next Step to advance one step.'))}
          </Box>
          <StringMatchingBoard text={text} pattern={pattern} frame={frame} showHashes={isRabinKarp} />
          <ColorLegend items={isRabinKarp ? rollingLegend : isKmp ? prefixLegend : legend} />
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            <strong>Match start indices</strong>{' '}
            {frame.matches.join(', ') || (frame.phase === 'done' ? 'None' : '—')}
          </Typography>
          {frame.phase === 'done' && pattern.length > text.length && (
            <Typography variant="body2" color="text.secondary">
              The pattern is longer than the text.
            </Typography>
          )}
          {isKmp && <PrefixTable pattern={pattern} frame={frame} />}
          {isRabinKarp && <RollingHashCalculation frame={frame} />}
        </Stack>
      </Paper>
    </>
  );
}
