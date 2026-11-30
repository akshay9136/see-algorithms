import { Box, Stack, Typography } from '@mui/material';
import SearchInput from './search-input';
import SpeedControl from './speed-control';
import ColorLegend from './color-legend';
import useAnimationSpeed from '@/hooks/useAnimationSpeed';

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
    <>
      <Stack spacing={2} className="sortingVis">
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
      <Stack spacing={2.5} mt="0 !important">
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
    </>
  );
}

export default SearchingVisualizer;
