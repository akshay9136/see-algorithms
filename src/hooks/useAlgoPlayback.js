import { useEffect, useRef, useState } from 'react';
import { trackVisualization } from '@/common/analytics';
import { newIterator } from '@/common/iterator';
import { sleep } from '@/common/utils';

export default function useAlgoPlayback({
  startHandlers,
  resetHandlers,
  restartDelay = 500,
  scaleDelay,
  inputArgs,
  validate,
  onReset,
}) {
  const [status, setStatus] = useState(0);
  const runRef = useRef(null);
  const iterators = useRef([]);

  const resume = async () => {
    setStatus(1);
    const run = runRef.current;
    await Promise.all(iterators.current.map((it) => it.start()));
    if (runRef.current === run) {
      setStatus(2);
    }
  };

  const restart = () => {
    if (validate && !validate()) return;
    const handlers = startHandlers.filter(Boolean);
    if (!handlers.length) return;
    runRef.current?.cancel();
    const run = trackVisualization(handlers.length);
    runRef.current = run;
    iterators.current = handlers.map((start) =>
      newIterator(run.wrap(start), scaleDelay, ...inputArgs),
    );
    resume();
  };

  const handleNext = async () => {
    if (!iterators.current.length) return;
    setStatus(1);
    runRef.current?.control('step');
    const results = await Promise.all(iterators.current.map((it) => it.next()));
    const done = results.every((r) => r?.done);
    setStatus(done ? 2 : -1);
  };

  const handlePlay = () => {
    switch (status) {
      case 0:
        restart();
        break;
      case 1:
        runRef.current?.control('pause');
        iterators.current.forEach((it) => it.stop());
        setStatus(-1);
        break;
      case 2:
        if (validate && !validate()) return;
        resetHandlers.forEach((reset) => reset?.(false));
        if (restartDelay) sleep(restartDelay).then(restart);
        else restart();
        break;
      default:
        runRef.current?.control('resume');
        resume();
    }
  };

  const handleReset = () => {
    runRef.current?.control('reset');
    resetHandlers.forEach((reset) => reset?.(true));
    cancelPlayback();
    onReset?.();
  };

  const cancelPlayback = () => {
    runRef.current?.cancel();
    runRef.current = null;
    iterators.current.forEach((it) => it.exit());
    iterators.current = [];
    setStatus(0);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => handleReset, []);

  return {
    status,
    cancelPlayback,
    handlePlay,
    handleNext,
    handleReset,
  };
}
