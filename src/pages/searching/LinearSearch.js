import { Box, Divider, Stack, Typography } from '@mui/material';
import { AdUnit, ComplexityTable, Section } from '@/components/common';
import { useLinearSearch } from '@/hooks/searching';
import { useBreakpoints } from '@/hooks';
import Link from 'next/link';

export default function LinearSearch() {
  const { pseudocode, visualizer } = useLinearSearch();
  const { lgup } = useBreakpoints();

  return (
    <>
      <Typography paragraph>
        <strong>Linear Search</strong> (or sequential search) is the simplest
        searching algorithm. It inspects each element of an array one by one
        from start to finish until it finds a match for the target value or
        reaches the end of the list. Unlike binary or jump-based searches, it
        requires no prior sorting. Linear Search works seamlessly on arrays,{' '}
        <Link href="/data-structures/LinkedList">linked lists</Link>, and
        streaming inputs.
      </Typography>
      <Divider sx={{ my: 3 }} />

      <Stack spacing={1.5}>
        <Box display="flex" gap={4}>
          <Section title="Pseudocode" variant="h6">
            {pseudocode}
          </Section>
          {lgup && <AdUnit fullWidth="true" />}
        </Box>
        <br />
        <Typography variant="h6" component="h2">
          Visualizer
        </Typography>
        {visualizer}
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
      'When the target element is located at the very first index (index 0).',
  },
  {
    type: 'Average Case',
    complexity: 'O(n)',
    description:
      'Assuming uniform hit probability, roughly n / 2 elements are inspected before finding the target.',
  },
  {
    type: 'Worst Case',
    complexity: 'O(n)',
    description:
      'When the target sits at the last index or is absent, requiring all n elements to be checked.',
  },
  {
    type: 'Space Complexity',
    complexity: 'O(1)',
    description: 'Inspects elements in place using only a constant loop index.',
  },
];
