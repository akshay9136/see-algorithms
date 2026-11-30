import { useState } from 'react';
import { useAlgorithm, useAnimator } from '@/hooks';
import { buildPointers, sound, withBoxId } from '@/common/utils';
import { Numbers, SortingVisualizer } from '@/components/common';
import { Box } from '@mui/material';
import { Colors } from '@/common/constants';

var arr, delay = 800;

const colorLabels = [
    ['Pivot', Colors.pivot],
    ['Comparing', Colors.compare],
    ['In final position', Colors.sorted],
];

export default function useQuickSort() {
    const [numbers, setNumbers] = useState([]);
    const [pointers, setPointers] = useState({});
    const [scope, { tx, ty, bgcolor }] = useAnimator();
    const [pseudocode, setCurrentStep] = useAlgorithm(`
function partition(start, end):
    pivot = arr[end]
    i = start, j = end - 1
    while i <= j:
        if arr[i] <= pivot: i = i + 1
        else if arr[j] > pivot: j = j - 1
        else: swap(i, j)
    if arr[i] > pivot: swap(i, end)
    return i
`);

    async function* divide(start, end) {
        setCurrentStep('1');
        bgcolor(arr[end].id, Colors.pivot);
        yield delay;
        let i = start, j = end - 1;
        setPointers(buildPointers({ i, j }));
        setCurrentStep('2');
        bgcolor(arr[i].id, Colors.compare);
        bgcolor(arr[j].id, Colors.compare);
        yield delay;
        const pivot = arr[end].val;
        while (i <= j) {
            setCurrentStep('3');
            yield delay;
            if (arr[i].val <= pivot) {
                bgcolor(arr[i++].id, Colors.white);
                if (i <= j) {
                    bgcolor(arr[i].id, Colors.compare);
                    setCurrentStep('4');
                    setPointers(buildPointers({ i, j }));
                }
            } else if (arr[j].val > pivot) {
                bgcolor(arr[j--].id, Colors.white);
                if (j >= i) {
                    bgcolor(arr[j].id, Colors.compare);
                    setCurrentStep('5');
                    setPointers(buildPointers({ i, j }));
                }
            } else {
                setCurrentStep('6');
                setPointers({});
                await swapNumbers(i, j);
                continue
            }
            yield delay;
        }
        if (i < end && arr[i].val > pivot) {
            setCurrentStep('7');
            await swapNumbers(i, end);
            yield delay / 2;
            bgcolor(arr[end].id, Colors.white);
        }
        bgcolor(arr[i].id, Colors.sorted);
        setPointers({});
        setCurrentStep('');
        return i;
    }

    const swapNumbers = async (u, v) => {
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

    async function* quickSort(start, end) {
        yield delay;
        if (start >= end) {
            if (start === end) {
                bgcolor(arr[start].id, Colors.sorted);
            }
            return;
        }
        const pivot = yield* divide(start, end);
        yield* quickSort(start, pivot - 1);
        yield* quickSort(pivot + 1, end);
    }

    async function* handleSort(values) {
        setNumbers(values);
        setPointers({});
        sound('pop');
        arr = values.map(withBoxId);
        yield* quickSort(0, arr.length - 1);
    }

    const handleStop = () => {
        setNumbers([]);
        setPointers({});
        setCurrentStep('');
        arr = undefined;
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
