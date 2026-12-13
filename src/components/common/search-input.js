import { useEffect, useId, useRef, useState } from 'react';
import { useAlgoPlayback } from '@/hooks';
import {
  Box,
  Button,
  IconButton,
  Input,
  MenuItem,
  Select,
  Typography,
} from '@mui/material';
import { NavigateNext, Pause, PlayArrow, Refresh } from '@mui/icons-material';
import { randomInt, showError, sound } from '@/common/utils';
import { trackEvent } from '@/common/analytics';

const DEFAULT_SIZES = [8, 12, 16, 20];

function generateNumbers(size) {
  const unique = new Set();
  while (unique.size < size) unique.add(randomInt());
  return Array.from(unique).sort((a, b) => a - b);
}

function SearchInput(props) {
  const [numbers, setNumbers] = useState([]);
  const [target, setTarget] = useState('');
  const inputDirty = useRef(false);
  const sizeLabelId = useId();
  const targetInputId = useId();
  const { sizes = DEFAULT_SIZES, onRunningChange } = props;
  const {
    selectHandlers = [props.onSelect],
    startHandlers = [props.onStart],
    resetHandlers = [props.onReset],
  } = props;

  const validate = () => {
    if (!numbers.length) {
      trackEvent('validation_failed', { reason: 'missing_array' });
      showError('Please select an input size.');
      return false;
    }
    if (typeof target !== 'number') {
      trackEvent('validation_failed', { reason: 'invalid_target' });
      showError('Please enter a valid target number.');
      return false;
    }
    return true;
  };

  const { status, cancelPlayback, handlePlay, handleNext, handleReset } =
    useAlgoPlayback({
      startHandlers,
      resetHandlers,
      // Search rows stay in place, so replay can lock the inputs immediately.
      restartDelay: 0,
      scaleDelay: props.scaleDelay,
      inputArgs: [numbers, target],
      validate,
      onReset: () => {
        setValues(generateNumbers(size));
        inputDirty.current = false;
      },
    });

  const size = numbers.length || '';
  const isRunning = status === 1 || status === -1;

  useEffect(() => {
    onRunningChange?.(isRunning);
  }, [isRunning, onRunningChange]);

  const setValues = (values) => {
    setNumbers(values);
    setTarget(values[Math.floor(Math.random() * values.length)]);
    selectHandlers.forEach((select) => select?.(values));
  };

  useEffect(() => {
    setValues(generateNumbers(12));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelect = (e) => {
    const nextSize = parseInt(e.target.value, 10);
    if (!nextSize) return;
    cancelPlayback();
    setValues(generateNumbers(nextSize));
    sound('pop');
    trackEvent('input_modified', { action: 'select' });
  };

  const handleInput = (e) => {
    const value = e.target.value.trim().slice(0, 3);
    if (!isNaN(value)) {
      setTarget(value.length ? parseInt(value, 10) : '');
      inputDirty.current = true;
    }
  };

  const handleBlur = () => {
    if (inputDirty.current) {
      trackEvent('input_modified', { action: 'edit_values' });
    }
    inputDirty.current = false;
  };

  return (
    <Box className="inputRow" flexWrap="wrap" gap={2}>
      <Box display="flex" alignItems="center" gap={1}>
        <Typography
          id={sizeLabelId}
          variant="subtitle1"
          component="label"
          fontWeight={600}
        >
          Select Array Size:
        </Typography>
        <Select
          size="small"
          value={size}
          labelId={sizeLabelId}
          disabled={isRunning}
          onChange={handleSelect}
          className="inputSize"
          inputProps={{ 'aria-label': 'Select size' }}
        >
          {sizes.map((n) => (
            <MenuItem key={n} value={n}>
              {n}
            </MenuItem>
          ))}
        </Select>
      </Box>

      <Box display="flex" alignItems="center" gap={1}>
        <Typography
          component="label"
          htmlFor={targetInputId}
          variant="subtitle1"
          fontWeight={600}
        >
          Enter Search Target:
        </Typography>
        <Input
          id={targetInputId}
          value={target}
          onBlur={handleBlur}
          onChange={handleInput}
          disabled={isRunning}
          sx={{ width: '3rem' }}
        />
      </Box>

      <Box display="flex" gap={1}>
        <Button
          size="small"
          variant="contained"
          onClick={handlePlay}
          disabled={!numbers.length}
          aria-live="polite"
          aria-label={status === 1 ? 'Pause' : 'Play'}
          title={status === 1 ? 'Pause' : 'Play'}
          sx={{ minWidth: '40px' }}
        >
          {status === 1 ? <Pause /> : <PlayArrow />}
        </Button>
        <Button
          size="small"
          variant="outlined"
          onClick={handleNext}
          disabled={status !== -1}
          aria-label="Next Step"
          title="Next Step"
          sx={{ minWidth: 40, px: 0 }}
        >
          <NavigateNext />
        </Button>
        <IconButton
          onClick={() => {
            handleReset();
            sound('pop');
          }}
          color="primary"
          title="Refresh"
          aria-label="Refresh"
          sx={{ p: 0 }}
        >
          <Refresh sx={{ fontSize: 28 }} />
        </IconButton>
      </Box>
    </Box>
  );
}

export default SearchInput;
