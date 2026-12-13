import { useEffect, useState } from 'react';
import {
  Box,
  Checkbox,
  Divider,
  FormControlLabel,
  FormGroup,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { NextSeo } from 'next-seo';
import { categories } from '@/common/appData';
import { Colors } from '@/common/constants';
import { canvasBg, muteSounds } from '@/common/utils';
import { ColorLegend, SearchInput, SpeedControl } from '@/components/common';
import { articles } from '@/data/articles';
import { useAnimationSpeed } from '@/hooks';
import {
  useLinearSearch,
  useBinarySearch,
  useJumpSearch,
  useInterpolSearch,
  useExponentialSearch,
  useFibonacciSearch,
} from '@/hooks/searching';

const { title, summary } = articles.find((a) => a.id === 'compare-searching');

export default function CompareSearching() {
  const [selected, setSelected] = useState(['LinearSearch', 'BinarySearch']);
  const [running, setRunning] = useState(false);
  const { speed, setSpeed, scaleDelay } = useAnimationSpeed();
  const hooks = {
    LinearSearch: useLinearSearch(),
    BinarySearch: useBinarySearch(),
    JumpSearch: useJumpSearch(),
    InterpolSearch: useInterpolSearch(),
    ExponentialSearch: useExponentialSearch(),
    FibonacciSearch: useFibonacciSearch(),
  };

  const legend = [
    ['Checking', Colors.compare],
    ['Eliminated', Colors.skipped],
    ['Found', Colors.sorted],
  ];
  if (selected.includes('JumpSearch') || selected.includes('ExponentialSearch')) {
    legend.push(['Probe', Colors.pivot]);
  }
  if (selected.includes('JumpSearch')) {
    legend.push(['Candidate block', Colors.enqueue]);
  }

  const handleToggle = (id) => {
    if (selected.includes(id)) {
      hooks[id].handleStop(false);
      setSelected(selected.filter((item) => item !== id));
    } else {
      setSelected([...selected, id]);
    }
  };

  useEffect(muteSounds, []);

  return (
    <Box>
      <NextSeo title={`${title} - See Algorithms`} description={summary} />
      <Typography variant="h4" component="h1" color="warning.main">
        {title}
      </Typography>

      <Typography paragraph sx={{ mt: 2 }}>
        Search for the same target in a sorted array. Try the last number and
        watch Linear Search check each value while Binary Search halves the
        search range. Then try a number missing from the array.
      </Typography>
      <Typography paragraph color="text.secondary">
        Animation speed is adjusted for clarity and does not reflect execution
        time.
      </Typography>

      <Divider sx={{ my: 3 }} />

      <Stack
        spacing={2}
        sx={{ '& .inputRow': { width: '100%', height: 'auto' } }}
      >
        <FormGroup row>
          {categories.Searching.map(({ id, name }) => (
            <FormControlLabel
              key={id}
              label={name}
              control={
                <Checkbox
                  checked={selected.includes(id)}
                  onChange={() => handleToggle(id)}
                  disabled={
                    running || (selected.length === 1 && selected[0] === id)
                  }
                />
              }
            />
          ))}
        </FormGroup>

        <SearchInput
          selectHandlers={Object.values(hooks).map((hook) => hook.handleSelect)}
          startHandlers={selected.map((id) => hooks[id].handleSearch)}
          resetHandlers={selected.map((id) => hooks[id].handleStop)}
          onRunningChange={setRunning}
          scaleDelay={scaleDelay}
        />
        <Box display="flex" flexWrap="wrap" alignItems="center" gap={2}>
          <ColorLegend items={legend} />
          <SpeedControl value={speed} onChange={setSpeed} />
        </Box>
      </Stack>

      <Box
        display="flex"
        flexWrap="wrap"
        gap={3}
        mt={3}
        pb={2}
        sx={{ contain: 'inline-size', overflowX: 'auto' }}
      >
        {selected.map((id) => (
          <Paper
            key={id}
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 2,
              background: canvasBg,
              '& .searching': { minHeight: 0, pt: 2 },
            }}
          >
            <Typography
              variant="h6"
              component="h2"
              fontWeight="bold"
              color="warning.main"
              sx={{ position: 'sticky', left: 16, width: 'fit-content' }}
            >
              {categories.Searching.find((a) => a.id === id).name}
            </Typography>
            {hooks[id].animation}
          </Paper>
        ))}
      </Box>
    </Box>
  );
}
