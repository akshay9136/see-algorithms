import { useEffect, useState } from 'react';
import {
  Box,
  Stack,
  Typography,
  FormControlLabel,
  Checkbox,
  FormGroup,
  Divider,
  Paper,
} from '@mui/material';
import { InputNumbers } from '@/components/common';
import { canvasBg, muteSounds } from '@/common/utils';
import {
  useBubbleSort,
  useSelectionSort,
  useInsertionSort,
  useMergeSort,
  useQuickSort,
  useHeapSort,
} from '@/hooks/sorting';

const ALGORITHMS = [
  { id: 'BubbleSort', name: 'Bubble Sort' },
  { id: 'InsertionSort', name: 'Insertion Sort' },
  { id: 'SelectionSort', name: 'Selection Sort' },
  { id: 'QuickSort', name: 'Quick Sort' },
  { id: 'HeapSort', name: 'Heap Sort' },
  { id: 'MergeSort', name: 'Merge Sort' },
];

export default function CompareSorting() {
  const [selected, setSelected] = useState(['BubbleSort', 'InsertionSort']);

  const hooks = {
    BubbleSort: useBubbleSort(),
    SelectionSort: useSelectionSort(),
    InsertionSort: useInsertionSort(),
    MergeSort: useMergeSort(),
    QuickSort: useQuickSort(),
    HeapSort: useHeapSort(),
  };

  const startHandlers = selected.map((id) => hooks[id].handleSort);
  const resetHandlers = selected.map((id) => hooks[id].handleStop);

  const handleToggle = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  useEffect(muteSounds, []);

  return (
    <>
      <Typography variant="h4" component="h1" color="warning.main">
        Compare Sorting Algorithms
      </Typography>

      <Typography paragraph sx={{ mt: 2 }}>
        Select multiple algorithms below to compare their execution in
        real-time. Watch how different approaches sort the exact same list of
        numbers simultaneously — observe the difference in swap patterns,
        comparison counts, and overall strategy.
      </Typography>

      <Typography paragraph color="text.secondary">
        Please note that the animation speed is adjusted for visual clarity and
        does not represent actual computational performance.
      </Typography>

      <Divider sx={{ my: 3 }} />

      <Stack spacing={3}>
        <FormGroup row>
          {ALGORITHMS.map((algo) => (
            <FormControlLabel
              key={algo.id}
              label={algo.name}
              control={
                <Checkbox
                  checked={selected.includes(algo.id)}
                  onChange={() => handleToggle(algo.id)}
                  disabled={selected.length === 1 && selected.includes(algo.id)}
                />
              }
            />
          ))}
        </FormGroup>

        <InputNumbers
          startHandlers={startHandlers}
          resetHandlers={resetHandlers}
        />
      </Stack>

      <Divider sx={{ my: 3, border: 0 }} />

      <Box display="flex" flexWrap="wrap" gap={3} pb={2}>
        {selected.map((id) => (
          <Paper
            key={id}
            variant="outlined"
            sx={{ padding: 3, borderRadius: 2, background: canvasBg }}
          >
            <Typography
              variant="h6"
              fontWeight="bold"
              color="warning.main"
              mb={2}
            >
              {ALGORITHMS.find((a) => a.id === id).name}
            </Typography>
            <br />
            {hooks[id].animation}
          </Paper>
        ))}
      </Box>
    </>
  );
}
