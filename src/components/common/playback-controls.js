import { Box, Button } from '@mui/material';
import { NavigateNext, Pause, PlayArrow } from '@mui/icons-material';

export default function PlaybackControls({
  playing,
  onPlay,
  onNext,
  onReset,
  playDisabled,
  nextDisabled,
  resetDisabled,
}) {
  const playLabel = playing ? 'Pause' : 'Play';

  return (
    <Box display="flex" gap={1}>
      <Button
        size="small"
        variant="contained"
        onClick={onPlay}
        disabled={playDisabled}
        title={playLabel}
        aria-label={playLabel}
        aria-live="polite"
        sx={{ minWidth: 40 }}
      >
        {playing ? <Pause /> : <PlayArrow />}
      </Button>
      <Button
        size="small"
        variant="outlined"
        onClick={onNext}
        disabled={nextDisabled}
        title="Next Step"
        aria-label="Next Step"
        sx={{ minWidth: 40, px: 0 }}
      >
        <NavigateNext />
      </Button>
      <Button
        variant="outlined"
        onClick={onReset}
        disabled={resetDisabled}
        sx={{ padding: '4px 12px' }}
      >
        Reset
      </Button>
    </Box>
  );
}
