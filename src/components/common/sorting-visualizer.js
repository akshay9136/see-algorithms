import { Box, Stack, Typography } from '@mui/material';
import InputNumbers from './input-numbers';
import SpeedControl from './speed-control';
import ColorLegend from './color-legend';
import useAnimationSpeed from '@/hooks/useAnimationSpeed';

function SortingVisualizer({
  handleSort,
  handleStop,
  children,
  colorLabels,
  metaText,
}) {
  const { speed, setSpeed, scaleDelay } = useAnimationSpeed();

  return (
    <>
      <Stack spacing={2} className="sortingVis">
        <InputNumbers
          onStart={handleSort}
          onReset={handleStop}
          scaleDelay={scaleDelay}
        />
        <br />
        {children}
      </Stack>
      <Stack spacing={2.5} mt="0 !important">
        <Typography
          variant="body2"
          color="text.secondary"
          data-testid="sort-meta"
          sx={{ fontFamily: 'monospace', height: 20 }}
        >
          {metaText}
        </Typography>
        <Box display="flex">
          {colorLabels && <ColorLegend items={colorLabels} />}
          <SpeedControl value={speed} onChange={setSpeed} sx={{ ml: 'auto' }} />
        </Box>
      </Stack>
    </>
  );
}

export default SortingVisualizer;
