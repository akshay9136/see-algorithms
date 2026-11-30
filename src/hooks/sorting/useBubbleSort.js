import { useState } from 'react';
import { useAlgorithm, useAnimator } from '@/hooks';
import { buildPointers, sound, withBoxId } from '@/common/utils';
import { Numbers, SortingVisualizer } from '@/components/common';
import { Box } from '@mui/material';
import { Colors } from '@/common/constants';

var arr, delay = 800;

const colorLabels = [
    ['Comparing', Colors.compare],
    ['In final position', Colors.sorted],
];

export default function useBubbleSort() {
    const [numbers, setNumbers] = useState([]);
    const [pointers, setPointers] = useState({});
    const [metaText, setMetaText] = useState('');
    const [scope, { tx, bgcolor }] = useAnimator();
    const [pseudocode, setCurrentStep] = useAlgorithm(`
for i = 1 to (n - 1):
    swapped = false
    for j = 1 to (n - i):
        if arr[j] < arr[j - 1]:
            swap(j, j - 1)
            swapped = true
    if not swapped: break
`);

    const compare = async (u, v) => {
        if (u > 0) bgcolor(arr[u - 1].id, Colors.white);
        await Promise.all([
            bgcolor(arr[u].id, Colors.compare),
            bgcolor(arr[v].id, Colors.compare),
        ]);
    };

    const swapNumbers = async (u, v) => {
        await Promise.all([tx(arr[u].id, v * 60), tx(arr[v].id, u * 60)]);
        arr.swap(u, v);
    };

    async function* handleSort(values) {
        setNumbers(values);
        setPointers({});
        setMetaText('');
        sound('pop');
        arr = values.map(withBoxId);
        let n = arr.length;
        for (let i = 1; i < n; i++) {
            yield delay;
            let swapped = false;
            setCurrentStep('0,1');
            setPointers({});
            setMetaText(`i = ${i}, j = ?, swapped = ${swapped}`);
            yield delay;
            for (let j = 1; j <= n - i; j++) {
                setCurrentStep('2,3');
                setPointers(buildPointers({ j }));
                setMetaText(`i = ${i}, j = ${j}, swapped = ${swapped}`);
                await compare(j - 1, j);
                yield delay;
                if (arr[j - 1].val > arr[j].val) {
                    swapped = true;
                    setCurrentStep('4,5');
                    setMetaText(`i = ${i}, j = ${j}, swapped = ${swapped}`);
                    sound('swap');
                    await swapNumbers(j - 1, j);
                    yield delay;
                }
            }
            let k = n - i;
            bgcolor(arr[k - 1].id, Colors.white);
            bgcolor(arr[k].id, Colors.sorted);
            setPointers({});
            if (!swapped) {
                setCurrentStep('6');
                break;
            }
        }
        arr.forEach((_, i) => {
            bgcolor(`#box${i}`, Colors.sorted);
        });
        setPointers({});
        yield delay;
        setCurrentStep('');
        setMetaText('');
    }

    const handleStop = () => {
        setNumbers([]);
        setPointers({});
        setMetaText('');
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
            metaText={metaText}
            colorLabels={colorLabels}
        >
            {animation}
        </SortingVisualizer>
    );

    return { pseudocode, animation, visualizer, handleSort, handleStop };
}
