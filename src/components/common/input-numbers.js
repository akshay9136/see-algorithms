import { useEffect, useId, useRef, useState } from 'react';
import { useAlgoPlayback, useSortingUrl } from '@/hooks';
import {
  Box,
  Button,
  Input,
  MenuItem,
  Select,
  Typography,
} from '@mui/material';
import { NavigateNext, Pause, PlayArrow } from '@mui/icons-material';
import { randomInt, showError } from '@/common/utils';
import { trackEvent } from '@/common/analytics';

function InputNumbers(props) {
  const { min = 7, max = 12 } = props;
  const { startHandlers = [props.onStart], resetHandlers = [props.onReset] } =
    props;

  const [numbers, setNumbers] = useState([]);
  const [urlNumbers] = useSortingUrl();
  const inputDirty = useRef(false);
  const sizeLabelId = useId();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (urlNumbers) setNumbers(urlNumbers);
  }, [urlNumbers]);

  const validate = () => {
    for (let num of numbers) {
      if (typeof num !== 'number') {
        trackEvent('validation_failed', { reason: 'invalid_numbers' });
        showError('Please enter valid numbers.');
        return false;
      }
    }
    return true;
  };

  const { status, handlePlay, handleNext, handleReset } = useAlgoPlayback({
    startHandlers,
    resetHandlers,
    scaleDelay: props.scaleDelay,
    inputArgs: [numbers],
    validate,
    onReset: () => {
      setNumbers([]);
      inputDirty.current = false;
    },
  });

  const handleSelect = (e) => {
    const size = parseInt(e.target.value);
    const values = [];
    for (let i = 0; i < size; i++) values.push(randomInt());
    setNumbers(values);
    trackEvent('input_modified', { action: 'select' });
    props.onSelect?.(size);
  };

  const handleInput = (e, i) => {
    const value = e.target.value.trim().slice(0, 3);
    if (!isNaN(value)) {
      const array = numbers.slice();
      array[i] = value.length ? parseInt(value) : '';
      setNumbers(array);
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
    <Box className="inputRow">
      {!numbers.length ? (
        <Typography
          id={sizeLabelId}
          variant="subtitle1"
          component="label"
          fontWeight={600}
        >
          Select number of elements: &nbsp;
        </Typography>
      ) : (
        <Typography variant="subtitle1" fontWeight={600}>
          {props.label || 'Enter numbers:'} &nbsp;
        </Typography>
      )}

      {!numbers.length ? (
        <Select
          size="small"
          labelId={sizeLabelId}
          onChange={handleSelect}
          value=""
          className="inputSize"
          inputProps={{ 'aria-label': 'Select size' }}
        >
          <MenuItem value=""></MenuItem>
          {Array.from(Array(max - min + 1))
            .map((_, i) => min + i)
            .map((i) => (
              <MenuItem key={i} value={i}>
                {i}
              </MenuItem>
            ))}
        </Select>
      ) : (
        <Box display="flex">
          {numbers.map((val, i) => (
            <Input
              key={i}
              value={val}
              onChange={(e) => handleInput(e, i)}
              onBlur={handleBlur}
              sx={{ width: '2.5rem', mr: 1.5 }}
            />
          ))}
        </Box>
      )}

      {numbers.length > 0 && (
        <Box display="flex" gap={1}>
          <Button
            size="small"
            variant="contained"
            onClick={handlePlay}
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
          <Button
            variant="outlined"
            onClick={handleReset}
            sx={{ padding: '4px 12px' }}
          >
            Reset
          </Button>
        </Box>
      )}
    </Box>
  );
}

export default InputNumbers;
