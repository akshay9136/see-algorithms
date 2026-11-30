import useAlgorithm from '@/hooks/useAlgorithm';
import useSearchVisualizer from './useSearchVisualizer';
import { buildPointers, sound } from '@/common/utils';
import { Colors } from '@/common/constants';

const colorLabels = [
  ['Exponential bound', Colors.pivot],
  ['Comparing (mid)', Colors.compare],
  ['Eliminated', Colors.rejected],
  ['Found', Colors.sorted],
];

const delay = 800;

export default function useExponentialSearch() {
  const [pseudocode, setCurrentStep] = useAlgorithm(`
if arr[0] == target: return 0
bound = 1
while bound < n and arr[bound] <= target:
    bound = bound * 2
low = bound / 2
high = min(bound, n - 1)
while low <= high:
    mid = floor((low + high) / 2)
    if arr[mid] == target: return mid
    else if arr[mid] < target: low = mid + 1
    else: high = mid - 1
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
    const n = arr.length;
    setCurrentStep('0');
    sound('pop');
    await bgcolor(arr[0].id, Colors.compare);
    yield delay;
    if (arr[0].val === target) {
      await bgcolor(arr[0].id, Colors.sorted);
      yield delay;
      setCurrentStep('');
      return;
    }
    await bgcolor(arr[0].id, Colors.white);
    let bound = 1;
    while (bound < n) {
      setCurrentStep('2,3');
      setMetaText(`Exponential probe: bound = ${bound}`);
      sound('pop');
      await bgcolor(arr[bound].id, Colors.pivot);
      yield delay;
      if (arr[bound].val <= target) bound *= 2;
      else break;
    }
    let low = Math.floor(bound / 2);
    let high = Math.min(bound, n - 1);
    setCurrentStep('4,5');
    markWindow(low, high);
    setPointers(buildPointers({ low, high }));
    yield delay;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      setCurrentStep('6,7');
      setPointers(buildPointers({ low, mid, high }));
      setMetaText(`mid = floor((${low} + ${high}) / 2) = ${mid}`);
      sound('pop');
      await bgcolor(arr[mid].id, Colors.compare);
      yield delay;
      if (arr[mid].val === target) {
        setCurrentStep('6,8');
        await bgcolor(arr[mid].id, Colors.sorted);
        yield delay;
        setCurrentStep('');
        return;
      }
      if (arr[mid].val < target) {
        setCurrentStep('9');
        low = mid + 1;
      } else {
        setCurrentStep('10');
        high = mid - 1;
      }
      markWindow(low, high);
      setPointers(low <= high ? buildPointers({ low, high }) : {});
      yield delay;
    }
    setCurrentStep('10');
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
