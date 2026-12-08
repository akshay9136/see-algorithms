import { Box, Divider, Stack, Typography } from '@mui/material';
import {
  AdUnit,
  ComplexityTable,
  ListItems,
  Section,
} from '@/components/common';
import { useBinarySearch } from '@/hooks/searching';
import { useBreakpoints } from '@/hooks';
import Link from 'next/link';

export default function BinarySearch() {
  const { pseudocode, visualizer } = useBinarySearch();
  const { xldown } = useBreakpoints();

  return (
    <>
      <Typography paragraph>
        <strong>Binary Search</strong> is a classic divide-and-conquer searching
        algorithm for sorted arrays. By comparing the target against the middle
        element of the current interval, it eliminates half of the remaining
        candidates on every step, achieving logarithmic lookup time. Even across
        a billion sorted elements, it needs at most 30 comparisons, compared to
        a billion in the worst case for{' '}
        <Link href="/searching/LinearSearch">Linear Search</Link>.
      </Typography>
      <Typography paragraph>
        Binary Search maintains two bounds, low and high, spanning the candidate
        window. At each step it computes{' '}
        <strong>mid = floor((low + high) / 2)</strong>. If arr[mid] matches the
        target, it returns mid. If <code>arr[mid]</code> is smaller, the target can only lie
        in the right half (low = mid + 1); otherwise it narrows to the left half
        (high = mid &minus; 1). When <code>low</code> crosses <code>high</code>,
        the candidate window is empty and the search returns &minus;1.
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
        </Stack>
      </Box>
      <Divider sx={{ my: 3 }} />

      <Box display="flex" flexWrap="wrap" gap={4}>
        <Box flex={1}>
          <Section title="Key Properties">
            <ListItems sx={{ pl: 2, mb: 0 }}>
              <li>
                <strong>Duplicate Handling:</strong> Standard Binary Search
                stops at any matching index; boundary variants keep narrowing
                left or right to locate the first (lower bound) or last
                occurrence.
              </li>
              <li>
                <strong>Random Access Prerequisite:</strong> Running Binary
                Search on a{' '}
                <Link href="/data-structures/LinkedList">linked list</Link>{' '}
                degrades to O(n) because finding <code>mid</code> requires
                pointer traversal.
              </li>
              <li>
                <strong>Iterative vs Recursive:</strong> Both take O(log n)
                time, but the iterative loop uses O(1) space instead of O(log n)
                call-stack frames.
              </li>
            </ListItems>
          </Section>
          <Section title="When to Use" sx={{ mb: 0 }}>
            <Typography paragraph>
              Use Binary Search whenever your data is already sorted and
              supports fast random access (like arrays). Beyond array lookups,
              Binary Search generalizes to any monotonic predicate (known as{' '}
              <strong>Binary Search on Answer</strong>) to optimize thresholds
              in scheduling, capacity planning, and root finding. For uniformly
              distributed numeric keys on very large arrays.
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
      'When the middle element checked on the very first step equals the target.',
  },
  {
    type: 'Average Case',
    complexity: 'O(log n)',
    description:
      'Each comparison eliminates half of the remaining search space.',
  },
  {
    type: 'Worst Case',
    complexity: 'O(log n)',
    description:
      'When the target is at a boundary or absent after halving down to an empty window.',
  },
  {
    type: 'Space Complexity',
    complexity: 'O(1)',
    description:
      'Iterative Binary Search uses constant memory, while recursive takes O(log n) stack space.',
  },
];
