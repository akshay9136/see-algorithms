import { Box, Paper, Stack, Typography } from '@mui/material';
import InputNumbers from './input-numbers';
import SpeedControl from './speed-control';
import ColorLegend from './color-legend';
import useAnimationSpeed from '@/hooks/useAnimationSpeed';
import { canvasBg } from '@/common/utils';

function SortingVisualizer({
  handleSort,
  handleStop,
  children,
  colorLabels,
  metaText,
}) {
  const { speed, setSpeed, scaleDelay } = useAnimationSpeed();

  return (
    <Paper sx={{ padding: 3, borderRadius: 2, background: canvasBg }}>
      <Stack spacing={2} className="numbersVis">
        <InputNumbers
          onStart={handleSort}
          onReset={handleStop}
          scaleDelay={scaleDelay}
        />
        <br />
        {children}
      </Stack>
      <Stack spacing={2} mt={2}>
        {metaText !== undefined && (
          <Typography
            variant="body2"
            color="text.secondary"
            data-testid="sort-meta"
            sx={{ fontFamily: 'monospace', height: 20 }}
          >
            {metaText}
          </Typography>
        )}
        <Box display="flex">
          {colorLabels && <ColorLegend items={colorLabels} />}
          <SpeedControl value={speed} onChange={setSpeed} sx={{ ml: 'auto' }} />
        </Box>
      </Stack>
    </Paper>
  );
}

export default SortingVisualizer;
