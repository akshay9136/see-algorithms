import useAlgorithm from '@/hooks/useAlgorithm';
import useSearchVisualizer from './useSearchVisualizer';
import { buildPointers, sound } from '@/common/utils';
import { Colors } from '@/common/constants';

const colorLabels = [
  ['Checking', Colors.compare],
  ['Eliminated', Colors.rejected],
  ['Found', Colors.sorted],
];

const delay = 800;

export default function useFibonacciSearch() {
  const [pseudocode, setCurrentStep] = useAlgorithm(`
a = 0, b = 1, c = 1
while c < n:
    a = b, b = c, c = a + b
offset = -1
while c > 1:
    i = min(offset + a, n - 1)
    if arr[i] < target:
        offset = i
        c = b, b = a, a = c - b
    else if arr[i] > target:
        c = a, b = b - a, a = c - b
    else: return i
if b == 1 and offset + 1 < n:
    if arr[offset + 1] == target:
        return offset + 1
return -1
`);

  async function* runSearch({
    arr,
    target,
    setPointers,
    setMetaText,
    bgcolor,
    markRange,
  }) {
    let n = arr.length;
    let a = 0, b = 1, c = a + b;
    while (c < n) {
      a = b;
      b = c;
      c = a + b;
    }
    let offset = -1;
    let highBound = n - 1;
    setCurrentStep('1,2');
    setMetaText(`a = ${a}, b = ${b}, c = ${c} | offset = ${offset}`);
    yield delay;

    while (c > 1) {
      const i = Math.min(offset + a, n - 1);
      setCurrentStep('4,5');
      setPointers(buildPointers({ offset, i }));
      setMetaText(`a = ${a}, b = ${b}, c = ${c} | offset = ${offset}, i = ${i}`);
      sound('pop');
      await bgcolor(arr[i].id, Colors.compare);
      yield delay;

      if (arr[i].val === target) {
        setCurrentStep('11');
        await bgcolor(arr[i].id, Colors.sorted);
        yield delay;
        setCurrentStep('');
        return;
      }
      if (arr[i].val < target) {
        setCurrentStep('6,7,8');
        markRange(0, i, Colors.rejected);
        offset = i;
        c = b;
        b = a;
        a = c - b;
      } else {
        setCurrentStep('9,10');
        markRange(i, highBound, Colors.rejected);
        highBound = i - 1;
        c = a;
        b = b - a;
        a = c - b;
      }
      setPointers(buildPointers({ offset }));
      setMetaText(`a = ${a}, b = ${b}, c = ${c} | offset = ${offset}`);
      yield delay;
    }
    if (b === 1 && offset + 1 < n) {
      const last = offset + 1;
      setCurrentStep('12,13');
      setPointers(buildPointers({ i: last }));
      sound('pop');
      await bgcolor(arr[last].id, Colors.compare);
      yield delay;
      if (arr[last].val === target) {
        setCurrentStep('14');
        await bgcolor(arr[last].id, Colors.sorted);
        yield delay;
        setCurrentStep('');
        return;
      }
      await bgcolor(arr[last].id, Colors.rejected);
    }
    setCurrentStep('15');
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
