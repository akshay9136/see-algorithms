import useAlgorithm from '@/hooks/useAlgorithm';
import useSearchVisualizer from './useSearchVisualizer';
import { buildPointers, sound } from '@/common/utils';
import { Colors } from '@/common/constants';

const colorLabels = [
  ['Comparing (mid)', Colors.compare],
  ['Eliminated', Colors.rejected],
  ['Found', Colors.sorted],
];

const delay = 800;

export default function useBinarySearch() {
  const [pseudocode, setCurrentStep] = useAlgorithm(`
low = 0, high = n - 1
while low <= high:
    mid = floor((low + high) / 2)
    if arr[mid] == target:
        return mid
    else if arr[mid] < target:
        low = mid + 1
    else:
        high = mid - 1
return -1
`);

  async function* runSearch({
    arr,
    target,
    setPointers,
    setMetaText,
    bgcolor,
    markWindow,
  }) {
    let low = 0;
    let high = arr.length - 1;
    setCurrentStep('0');
    setPointers(buildPointers({ low, high }));
    yield delay;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      setCurrentStep('1,2');
      setPointers(buildPointers({ low, mid, high }));
      setMetaText(`mid = floor((${low} + ${high}) / 2) = ${mid}`);
      sound('pop');
      await bgcolor(arr[mid].id, Colors.compare);
      yield delay;
      if (arr[mid].val === target) {
        setCurrentStep('3,4');
        await bgcolor(arr[mid].id, Colors.sorted);
        yield delay;
        setCurrentStep('');
        return;
      }
      if (arr[mid].val < target) {
        setCurrentStep('5,6');
        low = mid + 1;
      } else {
        setCurrentStep('7,8');
        high = mid - 1;
      }
      markWindow(low, high);
      setPointers(low <= high ? buildPointers({ low, high }) : {});
      yield delay;
    }
    setCurrentStep('9');
    setMetaText('Search window empty');
    setPointers({});
    yield delay;
    setCurrentStep('');
  }

  return useSearchVisualizer({
    pseudocode,
    setCurrentStep,
    colorLabels,
    runSearch,
  });
}
