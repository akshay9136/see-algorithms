import { Box, Divider, Stack, Typography } from '@mui/material';
import { AdUnit, ComplexityTable, Section } from '@/components/common';
import { useFibonacciSearch } from '@/hooks/searching';
import { useBreakpoints } from '@/hooks';
import Link from 'next/link';

export default function FibonacciSearch() {
  const { pseudocode, visualizer } = useFibonacciSearch();
  const { lgup, xldown, xlup } = useBreakpoints();

  return (
    <>
      <Typography paragraph>
        <strong>Fibonacci Search</strong> is a comparison-based searching
        algorithm for sorted arrays that narrows the candidate range using
        Fibonacci numbers. Instead of dividing an interval into equal 50/50
        halves like <Link href="/searching/BinarySearch">Binary Search</Link>,
        Fibonacci Search splits it asymmetrically in roughly a 38/62
        golden-ratio proportion.
      </Typography>
      <Typography paragraph>
        Because consecutive Fibonacci numbers satisfy{' '}
        <strong>F(m) = F(m &minus; 2) + F(m &minus; 1)</strong>, every split
        uses pure addition and subtraction to compute probe indices. It
        preserves O(log n) time complexity while keeping probe offsets smaller
        when moving downward.
      </Typography>
      <Divider sx={{ my: 3 }} />

      <Box display="flex" flexWrap="wrap" gap={4}>
        <Section title="Pseudocode" variant="h6">
          {pseudocode}
        </Section>
        {xldown && <AdUnit sx={{ maxWidth: 300 }} format="rectangle" />}
        <Stack spacing={1.5} flex={1}>
          <Typography variant="h6" component="h2">
            Visualizer
          </Typography>
          {visualizer}
          <br />
          {xlup && <AdUnit fullWidth="true" />}
        </Stack>
      </Box>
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
      'When the very first Fibonacci probe index matches the target.',
  },
  {
    type: 'Average Case',
    complexity: 'O(log n)',
    description:
      'Reduces the search interval according to consecutive Fibonacci ratios (~1.618).',
  },
  {
    type: 'Worst Case',
    complexity: 'O(log n)',
    description:
      'Requires at most ~1.44 log₂ n comparisons without any division or bit-shift operations.',
  },
  {
    type: 'Space Complexity',
    complexity: 'O(1)',
    description:
      'Maintains only scalar variables for Fibonacci numbers (a, b, c) and offset.',
  },
];
