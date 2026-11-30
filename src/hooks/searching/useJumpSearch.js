import useAlgorithm from '@/hooks/useAlgorithm';
import useSearchVisualizer from './useSearchVisualizer';
import { buildPointers, sound } from '@/common/utils';
import { Colors } from '@/common/constants';

const colorLabels = [
  ['Jump probe', Colors.pivot],
  ['Candidate block', Colors.enqueue],
  ['Checking', Colors.compare],
  ['Eliminated', Colors.rejected],
  ['Found', Colors.sorted],
];

const delay = 800;

export default function useJumpSearch() {
  const [pseudocode, setCurrentStep] = useAlgorithm(`
step = floor(sqrt(n)), prev = 0
while arr[min(step, n) - 1] < target:
    prev = step
    step = step + floor(sqrt(n))
    if prev >= n: return -1
while arr[prev] < target:
    prev = prev + 1
    if prev == min(step, n): return -1
if arr[prev] == target: return prev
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
    const n = arr.length;
    const blockSize = Math.floor(Math.sqrt(n));
    let step = blockSize;
    let prev = 0;
    setCurrentStep('0');
    setMetaText(`Block size = floor(sqrt(${n})) = ${blockSize}`);
    setPointers(buildPointers({ prev }));
    yield delay;

    while (true) {
      const probe = Math.min(step, n) - 1;
      setCurrentStep('1');
      setPointers(buildPointers({ prev, step: probe }));
      sound('pop');
      await bgcolor(arr[probe].id, Colors.pivot);
      yield delay;
      if (arr[probe].val < target) {
        markRange(prev, probe, Colors.rejected);
        prev = step;
        step += blockSize;
        setCurrentStep('2,3');
        if (prev >= n) {
          setCurrentStep('4');
          setPointers({});
          yield delay;
          setCurrentStep('');
          return;
        }
        setPointers(buildPointers({ prev }));
        yield delay;
      } else {
        markRange(prev, probe, Colors.enqueue);
        yield delay;
        break;
      }
    }
    while (arr[prev].val < target) {
      setCurrentStep('5');
      setPointers(buildPointers({ prev }));
      sound('pop');
      await bgcolor(arr[prev].id, Colors.compare);
      yield delay;
      await bgcolor(arr[prev].id, Colors.rejected);
      setCurrentStep('6');
      if (++prev === Math.min(step, n)) {
        setCurrentStep('7');
        setPointers({});
        yield delay;
        setCurrentStep('');
        return;
      }
    }
    setCurrentStep('8');
    setPointers(buildPointers({ prev }));
    sound('pop');
    await bgcolor(arr[prev].id, Colors.compare);
    yield delay;
    if (arr[prev].val === target) {
      await bgcolor(arr[prev].id, Colors.sorted);
      yield delay;
      setCurrentStep('');
      return;
    }
    await bgcolor(arr[prev].id, Colors.rejected);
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
