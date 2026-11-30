import { Box } from '@mui/material';
import { useRouter } from 'next/router';
import {
  useLinearSearch,
  useBinarySearch,
  useJumpSearch,
  useInterpolationSearch,
  useExponentialSearch,
  useFibonacciSearch,
} from '@/hooks/searching';

const hooks = {
  LinearSearch: useLinearSearch,
  BinarySearch: useBinarySearch,
  JumpSearch: useJumpSearch,
  InterpolationSearch: useInterpolationSearch,
  ExponentialSearch: useExponentialSearch,
  FibonacciSearch: useFibonacciSearch,
};

export default function EmbedSearchingAlgorithm() {
  const router = useRouter();
  if (!router.isReady) return <div>Loading...</div>;

  const { algorithm } = router.query;

  if (!hooks[algorithm]) {
    return <div>Algorithm not found</div>;
  }

  return <Visualizer useHook={hooks[algorithm]} />;
}

function Visualizer({ useHook }) {
  const { visualizer } = useHook();

  return (
    <Box
      position="relative"
      sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
    >
      {visualizer}
      <a
        href={window.location.href.replace('/embed', '')}
        target="_blank"
        rel="noopener noreferrer"
        className="watermark"
      >
        See Algorithms
      </a>
    </Box>
  );
}
