import useAlgorithm from '@/hooks/useAlgorithm';
import useSearchVisualizer from './useSearchVisualizer';
import { buildPointers, sound } from '@/common/utils';
import { Colors } from '@/common/constants';

const colorLabels = [
  ['Checking', Colors.compare],
  ['Checked (No match)', Colors.rejected],
  ['Found', Colors.sorted],
];

const delay = 800;

export default function useLinearSearch() {
  const [pseudocode, setCurrentStep] = useAlgorithm(`
for i = 0 to (n - 1):
    if arr[i] == target: return i
return -1
`);

  return useSearchVisualizer({
    pseudocode,
    setCurrentStep,
    colorLabels,
    async *runSearch({ arr, target, setPointers, bgcolor }) {
      yield delay;
      for (let i = 0; i < arr.length; i++) {
        setCurrentStep('0');
        setPointers(buildPointers({ i }));
        sound('pop');
        await bgcolor(arr[i].id, Colors.compare);
        yield delay;
        if (arr[i].val === target) {
          setCurrentStep('1');
          await bgcolor(arr[i].id, Colors.sorted);
          yield delay;
          setCurrentStep('');
          return;
        }
        await bgcolor(arr[i].id, Colors.rejected);
      }
      setCurrentStep('2');
      setPointers({});
      yield delay;
      setCurrentStep('');
    },
  });
}
