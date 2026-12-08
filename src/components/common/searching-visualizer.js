import { Box, Paper, Stack, Typography } from '@mui/material';
import SearchInput from './search-input';
import SpeedControl from './speed-control';
import ColorLegend from './color-legend';
import useAnimationSpeed from '@/hooks/useAnimationSpeed';
import { canvasBg } from '@/common/utils';

function SearchingVisualizer({
  sizes,
  handleSelect,
  handleSearch,
  handleStop,
  children,
  colorLabels,
  metaText,
}) {
  const { speed, setSpeed, scaleDelay } = useAnimationSpeed();

  return (
    <Paper sx={{ padding: 3, borderRadius: 2, background: canvasBg }}>
      <Stack spacing={2} className="numbersVis">
        <SearchInput
          sizes={sizes}
          onSelect={handleSelect}
          onStart={handleSearch}
          onReset={handleStop}
          scaleDelay={scaleDelay}
        />
        <br />
        {children}
      </Stack>
      <Stack spacing={2} mt={2}>
        <Typography
          variant="body2"
          color="text.secondary"
          data-testid="search-meta"
          sx={{ fontFamily: 'monospace', height: 20 }}
        >
          {metaText}
        </Typography>
        <Box display="flex">
          {colorLabels && <ColorLegend items={colorLabels} />}
          <SpeedControl value={speed} onChange={setSpeed} sx={{ ml: 'auto' }} />
        </Box>
      </Stack>
    </Paper>
  );
}

export default SearchingVisualizer;
