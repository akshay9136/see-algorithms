import { Box, Divider, Stack, Typography } from '@mui/material';
import { AdUnit, ComplexityTable, Section } from '@/components/common';
import { useJumpSearch } from '@/hooks/searching';
import { useBreakpoints } from '@/hooks';
import Link from 'next/link';

export default function JumpSearch() {
  const { pseudocode, visualizer } = useJumpSearch();
  const { xldown } = useBreakpoints();

  return (
    <>
      <Typography paragraph>
        <strong>Jump Search</strong> searches a sorted array by skipping ahead
        in fixed-size blocks of length √n rather than inspecting every element.
        Once it finds a block whose upper bound is at least the target, it
        performs a short linear scan inside that block. It bridges the gap
        between <Link href="/searching/LinearSearch">Linear Search</Link> and{' '}
        <Link href="/searching/BinarySearch">Binary Search</Link> on sorted
        arrays.
      </Typography>
      <Divider sx={{ my: 3 }} />

      <Box display="flex" flexWrap="wrap" gap={3}>
        <Section title="Pseudocode" variant="h6">
          {pseudocode}
        </Section>
        {xldown && <AdUnit sx={{ maxWidth: 300 }} format="rectangle" />}
        <Stack spacing={1.5} flex={1}>
          <Typography variant="h6" component="h2">
            Visualizer
          </Typography>
          {visualizer}
        </Stack>
      </Box>
      <Divider sx={{ my: 3 }} />

      <Box display="flex" gap={4}>
        <Box flex={1}>
          <Section title="How It Works">
            <Typography paragraph>
              With block size <code>m = floor(sqrt(n))</code>, Jump Search
              checks indices m &minus; 1, 2m &minus; 1, 3m &minus; 1, and so on
              until the element at that index is greater than the target or the
              array ends. It then linearly scans from the previous block start
              prev up to the current block limit to check for an exact match.
            </Typography>
            <Typography paragraph>
              Choosing a block size of <strong>m = √n</strong> balances the two
              phases: at most <code>n/√n</code> block jumps are needed to
              bracket the target, followed by at most √n linear comparisons
              inside the matching block. That gives Jump Search an O(√n)
              worst-case runtime — significantly faster than linear scanning
              while making strictly forward jumps during the search phase.
            </Typography>
          </Section>
          <Section title="When to Use" sx={{ mb: 0 }}>
            <Typography>
              Jump Search is slower than <strong>Binary Search</strong> in
              random-access RAM. However, it is valuable on storage media or
              linked skip structures where jumping backward is expensive — for
              example, magnetic tapes, compressed forward-only streams, or large
              sequentially cached blocks — because the jump phase moves strictly
              forward and the algorithm steps backward at most once.
            </Typography>
          </Section>
        </Box>
        <ComplexityTable data={complexityData} />
      </Box>
    </>
  );
}

const complexityData = [
  {
    type: 'Best Case',
    complexity: 'O(1)',
    description:
      'When the target sits at index 0 or at the end of the very first jumped block.',
  },
  {
    type: 'Average Case',
    complexity: 'O(√n)',
    description:
      <>Combines at most <code>n/√n</code> block jumps with at most √n linear comparisons inside the matching block.</>,
  },
  {
    type: 'Worst Case',
    complexity: 'O(√n)',
    description:
      'When the target sits at the end of the final block or exceeds every element in the array.',
  },
  {
    type: 'Space Complexity',
    complexity: 'O(1)',
    description:
      'Uses constant extra space for block boundaries and block size.',
  },
];
