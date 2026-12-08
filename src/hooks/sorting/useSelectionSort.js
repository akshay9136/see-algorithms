import { useState } from 'react';
import { useAlgorithm, useAnimator } from '@/hooks';
import { buildPointers, sound, withBoxId } from '@/common/utils';
import { Numbers, SortingVisualizer } from '@/components/common';
import { Box } from '@mui/material';
import { Colors } from '@/common/constants';

const delay = 400;

const colorLabels = [
    ['Comparing', Colors.compare],
    ['In final position', Colors.sorted],
];

export default function useSelectionSort() {
    const [numbers, setNumbers] = useState([]);
    const [pointers, setPointers] = useState({});
    const [scope, { tx, ty, bgcolor }] = useAnimator();
    const [pseudocode, setCurrentStep] = useAlgorithm(`
for i = 0 to (n - 2):
    min = i
    for j = i + 1 to (n - 1):
        if arr[j] < arr[min]:
            min = j
    if min != i: swap(i, min)
`);

    async function* handleSort(values) {
        setNumbers(values);
        setPointers({});
        const arr = values.map(withBoxId);
        const n = arr.length;
        for (let i = 0; i < n - 1; i++) {
            yield delay * 2;
            setCurrentStep('1');
            setPointers(buildPointers({ min: i }));
            yield delay * 2;
            let min = i;
            for (let j = i + 1; j < n; j++) {
                setCurrentStep('2,3');
                bgcolor(arr[j - 1].id, Colors.white);
                bgcolor(arr[j].id, Colors.compare);
                yield delay * 2;
                if (arr[j].val < arr[min].val) {
                    setCurrentStep('4');
                    setPointers(buildPointers({ min: j }));
                    sound('pop');
                    yield delay * 2;
                    min = j;
                }
            }
            bgcolor(arr[n - 1].id, Colors.white);
            yield delay;
            if (min > i) {
                setCurrentStep('5');
                setPointers({});
                yield delay;
                await swapMin(arr, i, min);
            } else {
                setPointers({});
            }
            bgcolor(arr[i].id, Colors.sorted);
            yield delay;
            setCurrentStep('');
        }
        yield delay;
        bgcolor(arr[n - 1].id, Colors.sorted);
    }

    const swapMin = async (arr, u, v) => {
        const d = v - u;
        await Promise.all([ty(arr[u].id, 74), ty(arr[v].id, -50)]);
        sound('swap');
        await Promise.all([
            tx(arr[u].id, v * 60, 0.2 * d),
            tx(arr[v].id, u * 60, 0.2 * d),
        ]);
        await Promise.all([ty(arr[u].id, 0), ty(arr[v].id, 0)]);
        arr.swap(u, v);
    };

    const handleStop = () => {
        setNumbers([]);
        setPointers({});
        setCurrentStep('');
    };

    const animation = (
        <Box
            className="sorting"
            sx={{ minWidth: numbers.length * 60 }}
            ref={scope}
        >
            <Numbers numbers={numbers} pointers={pointers} />
        </Box>
    );

    const visualizer = (
        <SortingVisualizer
            handleSort={handleSort}
            handleStop={handleStop}
            colorLabels={colorLabels}
        >
            {animation}
        </SortingVisualizer>
    );

    return { pseudocode, animation, visualizer, handleSort, handleStop };
}
