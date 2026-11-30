import useAlgorithm from '@/hooks/useAlgorithm';
import useSearchVisualizer from './useSearchVisualizer';
import { buildPointers, sound } from '@/common/utils';
import { Colors } from '@/common/constants';

const colorLabels = [
  ['Probing (pos)', Colors.compare],
  ['Eliminated', Colors.rejected],
  ['Found', Colors.sorted],
];

const delay = 800;

export default function useInterpolationSearch() {
  const [pseudocode, setCurrentStep] = useAlgorithm(`
  low = 0, high = n - 1
  while low <= high and arr[low] <= target <= arr[high]:
      if arr[low] == arr[high]:
          if arr[low] == target: return low
          else: break
      num = (target - arr[low]) * (high - low)
      pos = low + floor((num / (arr[high] - arr[low]))
      if arr[pos] == target: return pos
      else if arr[pos] < target: low = pos + 1
      else: high = pos - 1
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
    while (low <= high && target >= arr[low].val && target <= arr[high].val) {
      setCurrentStep('1');
      if (arr[low].val === arr[high].val) {
        setCurrentStep('2,3');
        setPointers(buildPointers({ low, high }));
        sound('pop');
        await bgcolor(arr[low].id, Colors.compare);
        yield delay;
        if (arr[low].val === target) {
          await bgcolor(arr[low].id, Colors.sorted);
          yield delay;
          setCurrentStep('');
          return;
        }
        setCurrentStep('4');
        break;
      }
      const num = (target - arr[low].val) * (high - low);
      const pos = low + Math.floor(num / (arr[high].val - arr[low].val));
      setCurrentStep('5,6');
      setPointers(buildPointers({ low, pos, high }));
      setMetaText(
        `pos = ${low} + floor((${target} - ${arr[low].val}) * (${high} - ${low}) / (${arr[high].val} - ${arr[low].val})) = ${pos}`,
      );
      sound('pop');
      await bgcolor(arr[pos].id, Colors.compare);
      yield delay;
      if (arr[pos].val === target) {
        setCurrentStep('7');
        await bgcolor(arr[pos].id, Colors.sorted);
        yield delay;
        setCurrentStep('');
        return;
      }
      if (arr[pos].val < target) {
        setCurrentStep('8');
        low = pos + 1;
      } else {
        setCurrentStep('9');
        high = pos - 1;
      }
      markWindow(low, high);
      setPointers(low <= high ? buildPointers({ low, high }) : {});
      yield delay;
    }
    if (low <= high) {
      markWindow(-1, -1);
      setMetaText('Target is outside the range');
    }
    setCurrentStep('9');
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
