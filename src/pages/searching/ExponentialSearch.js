import { Box, Divider, Stack, Typography } from '@mui/material';
import {
  AdUnit,
  ComplexityTable,
  ListItems,
  Section,
} from '@/components/common';
import { useExponentialSearch } from '@/hooks/searching';
import { useBreakpoints } from '@/hooks';
import Link from 'next/link';

export default function ExponentialSearch() {
  const { pseudocode, visualizer } = useExponentialSearch();
  const { xldown } = useBreakpoints();

  return (
    <>
      <Typography paragraph>
        <strong>Exponential Search</strong> locates a target in a sorted array
        in two phases: first, it doubles an index bound (1, 2, 4, 8, ...) until
        it brackets the target; second, it runs{' '}
        <Link href="/searching/BinarySearch">Binary Search</Link> within that
        narrowed range. If the target resides at position <code>i</code>,
        Exponential Search finds it in O(log i) time — making it faster than
        standard Binary Search whenever the target lies close to the front of a
        massive array.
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
      <Divider sx={{ my: 4 }} />

      <Box display="flex" flexWrap="wrap" gap={4}>
        <Box flex={1}>
          <Section title="Key Properties">
            <ListItems sx={{ pl: 2, mb: 0 }}>
              <li>
                <strong>Safe Upper Clamping:</strong> Clamping <code>high</code>{' '}
                protects against reading past the end of finite arrays when
                doubling overshoots <code>n</code>.
              </li>
              <li>
                <strong>Unbounded Search:</strong> Because the search starts
                from index <code>0</code> and doubles outward, it never needs to
                know the total length of the array ahead of time.
              </li>
              <li>
                <strong>Cache Friendliness:</strong> Probing exponentially from
                the start keeps early accesses within hot lower-index cache
                pages before jumping farther out.
              </li>
            </ListItems>
          </Section>
          <Section title="When to Use" sx={{ mb: 0, flex: 1 }}>
            <Typography paragraph>
              Exponential Search shines on{' '}
              <strong>unbounded or infinite</strong> sorted sequences (such as
              streamed sorted logs or lazy generators where <code>n</code> is
              unknown) and on very large arrays where queries are skewed toward
              the beginning. In those cases, O(log i) comparisons can be
              dramatically smaller than O(log n).
            </Typography>
            <Typography>
              In practice, Exponential Search is a core building block of{' '}
              <strong>Timsort</strong> (the default sorting algorithm in Python
              and Java for objects), where &quot;galloping mode&quot; skips
              ahead exponentially when one sorted run repeatedly wins during
              merging.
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
    description: 'When the target is located at index 0.',
  },
  {
    type: 'Average Case',
    complexity: 'O(log i)',
    description: (
      <>
        Where <code>i</code> is the index of the target: doubling finds the
        range in O(log i) and Binary Search runs on a slice of size{' '}
        <code>i/2</code>.
      </>
    ),
  },
  {
    type: 'Worst Case',
    complexity: 'O(log n)',
    description:
      'When the target sits near the end of the array or is absent, requiring O(log n) steps across both phases.',
  },
  {
    type: 'Space Complexity',
    complexity: 'O(1)',
    description:
      'Iterative Exponential Search uses constant space for range boundaries.',
  },
];
