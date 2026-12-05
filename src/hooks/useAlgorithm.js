import { useState } from 'react';
import { Paper } from '@mui/material';

const CONTROL_STATEMENT_PATTERN =
  /^(\s*)((?:(?:for|while|if|else\s+if|function)\b[^:]*|else\s*):)(.*)$/;

/**
 * Bolds loop and conditional headers up to and including the colon.
 */
function formatStep(step) {
  const match = step.match(CONTROL_STATEMENT_PATTERN);
  if (!match) return step;
  const [, indent, header, rest] = match;
  return (
    <>
      {indent}
      <strong>{header}</strong>
      {rest}
    </>
  );
}

function useAlgorithm(algorithm) {
  const [currentStep, setCurrentStep] = useState('');

  const stepsToColor = currentStep.length
    ? currentStep.split(',').map(Number)
    : [];

  const steps = (
    <Paper className="pseudoCode">
      {algorithm
        .split('\n')
        .slice(1, -1)
        .map((step, index) => (
          <pre
            key={index}
            className={stepsToColor.includes(index) ? 'currentStep' : ''}
          >
            {formatStep(step)}
          </pre>
        ))}
    </Paper>
  );

  return [steps, setCurrentStep];
}

export default useAlgorithm;
