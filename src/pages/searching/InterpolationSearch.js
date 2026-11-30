import { Box, Divider, Stack, Typography } from '@mui/material';
import { AdUnit, ComplexityTable, Section } from '@/components/common';
import { useInterpolationSearch } from '@/hooks/searching';
import { useBreakpoints } from '@/hooks';
import Link from 'next/link';

export default function InterpolationSearch() {
  const { pseudocode, visualizer } = useInterpolationSearch();
  const { lgup } = useBreakpoints();

  return (
    <>
      <Typography paragraph>
        <strong>Interpolation Search</strong> improves upon{' '}
        <Link href="/searching/BinarySearch">Binary Search</Link> for sorted
        arrays whose values are roughly uniformly distributed. Rather than
        blindly probing the exact midpoint of the interval, it estimates where
        the target should appear using linear interpolation between{' '}
        <code>arr[low]</code> and <code>arr[high]</code>.
      </Typography>
      <Typography paragraph>
        Think of searching for a name in a printed phone book: if you are
        looking for &quot;Baker,&quot; you open near the front rather than the
        middle; for &quot;Young,&quot; you flip near the end. When numeric keys
        are evenly spaced, this proportional probing shrinks the search space
        dramatically, achieving an impressive O(log log n) average time
        complexity.
      </Typography>
      <Divider sx={{ my: 3 }} />

      <Stack spacing={4}>
        <Box display="flex" gap={4}>
          <Section title="Pseudocode" variant="h6">
            {pseudocode}
          </Section>
          {lgup && <AdUnit sx={{ maxWidth: 300 }} />}
        </Box>
        <Stack spacing={1.5} flex={1}>
          <Typography variant="h6" component="h2">
            Visualizer
          </Typography>
          {visualizer}
        </Stack>
      </Stack>
      <Divider sx={{ my: 3 }} />

      <Box display="flex" gap={4}>
        <ComplexityTable data={complexityData} />
        {lgup && <AdUnit sx={{ maxWidth: 500 }} />}
      </Box>
    </>
  );
}

const complexityData = [
  {
    type: 'Best Case',
    complexity: 'O(1)',
    description:
      'When the initial interpolated probe lands directly on the target element.',
  },
  {
    type: 'Average Case',
    complexity: 'O(log log n)',
    description:
      'On uniformly distributed sorted keys, each probe dramatically shrinks the remaining interval.',
  },
  {
    type: 'Worst Case',
    complexity: 'O(n)',
    description:
      'On skewed or exponentially spaced values where the probe shrinks the window by only one index per step.',
  },
  {
    type: 'Space Complexity',
    complexity: 'O(1)',
    description:
      'Iterative Interpolation Search uses only constant space for low, high, and pos.',
  },
];
