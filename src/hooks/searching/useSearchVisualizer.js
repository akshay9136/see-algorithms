import { Numbers, SearchingVisualizer } from '@/components/common';
import { Box } from '@mui/material';
import { Colors } from '@/common/constants';
import { useAnimator } from '@/hooks';
import { useId, useState } from 'react';

export default function useSearchVisualizer({
  pseudocode,
  setCurrentStep,
  colorLabels,
  sizes,
  runSearch,
}) {
  const [numbers, setNumbers] = useState([]);
  const [pointers, setPointers] = useState({});
  const [metaText, setMetaText] = useState('');
  const [scope, { bgcolor }] = useAnimator();
  const idPrefix = `search-${useId()}-box`;

  const resetVisualState = () => {
    setCurrentStep?.('');
    setPointers({});
    setMetaText('');
    // Unselected comparisons receive the shared array before they mount.
    if (!scope?.current) return;
    numbers.forEach((_, i) => {
      bgcolor(`#${idPrefix}${i}`, Colors.white);
    });
  };

  const handleSelect = (values) => {
    setNumbers(values);
    resetVisualState();
  };

  async function* handleSearch(values, target) {
    const arr = values.map((val, i) => ({ val, id: `#${idPrefix}${i}` }));
    arr.forEach((item) => bgcolor(item.id, Colors.white));
    setNumbers(values);
    setPointers({});
    setMetaText('');

    const markRange = (start, end, color) => {
      const from = Math.max(0, start);
      const to = Math.min(arr.length - 1, end);
      for (let i = from; i <= to; i++) bgcolor(arr[i].id, color);
    };

    const markWindow = (low, high) => {
      for (let i = 0; i < arr.length; i++) {
        const isBetween = i >= low && i <= high;
        bgcolor(arr[i].id, isBetween ? Colors.white : Colors.skipped);
      }
    };

    yield* runSearch({
      arr,
      target,
      setPointers,
      setMetaText,
      bgcolor,
      markRange,
      markWindow,
    });
  }

  const handleStop = (fullReset) => {
    if (fullReset) setNumbers([]);
    resetVisualState();
  };

  const animation = (
    <Box
      className="searching"
      sx={{ minWidth: Math.max(numbers.length * 60, 420) }}
      ref={scope}
    >
      <Numbers numbers={numbers} pointers={pointers} idPrefix={idPrefix} />
    </Box>
  );

  const visualizer = (
    <SearchingVisualizer
      sizes={sizes}
      handleSelect={handleSelect}
      handleSearch={handleSearch}
      handleStop={handleStop}
      colorLabels={colorLabels}
      metaText={metaText}
    >
      {animation}
    </SearchingVisualizer>
  );

  return {
    pseudocode,
    animation,
    visualizer,
    handleSelect,
    handleSearch,
    handleStop,
  };
}
