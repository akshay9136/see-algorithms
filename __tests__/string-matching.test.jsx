import { act, fireEvent, render, screen, within } from '@testing-library/react';
import StringMatchingVisualizer from '@/components/string-matching/string-matching-visualizer';
import { buildStringMatchingTrace, HASH_BASE, HASH_MODULUS } from '@/helpers/stringMatching';

const trace = (algorithm, text, pattern) =>
  buildStringMatchingTrace(algorithm, Array.from(text), Array.from(pattern));

describe.each(['NaiveStringSearch', 'KMP', 'RabinKarp'])('%s', (algorithm) => {
  it.each([
    ['ABABABACABABABA', 'ABABA', [0, 2, 8, 10]],
    ['aaaa', 'aa', [0, 1, 2]],
    ['😺 😺 😺', '😺 😺', [0, 2]],
    [' a\n a\n', ' a\n', [0, 3]],
    ['AAA', 'a', []],
    ['AA', 'AAA', []],
    ['', 'a', []],
  ])('finds matches of %j and %j at %j', (text, pattern, expected) => {
    const steps = trace(algorithm, text, pattern);
    expect(steps.at(-1)).toMatchObject({ phase: 'done', matches: expected });
  });

  it('requires a nonempty pattern', () => {
    expect(trace(algorithm, 'text', '')).toEqual([]);
  });
});

it('constructs the KMP table and exposes fallbacks during preprocessing and searching', () => {
  const steps = trace('KMP', 'AABAAABAAA', 'AABAAA');
  expect(steps[0].prefixTable).toEqual([0, null, null, null, null, null]);
  expect(steps.at(-1).prefixTable).toEqual([0, 1, 0, 1, 2, 2]);
  expect(steps).toContainEqual(expect.objectContaining({ phase: 'prefix', prefixRead: 1 }));
  expect(steps).toContainEqual(expect.objectContaining({
    phase: 'search', prefixRead: 5, offset: 4, matchedLength: 2,
  }));
  expect(steps.at(-1).matches).toEqual([0, 4]);
});

it('uses each rolling update and rejects a Rabin–Karp hash collision', () => {
  const steps = trace('RabinKarp', 'BÆaaBA', 'a');
  const rollingSteps = steps.filter((step) => step.previousOffset !== undefined);
  expect(rollingSteps).toHaveLength(5);
  for (const step of rollingSteps) {
    const { previousHash, outgoingTerm, incomingCode, incomingIndex } = step.rolling;
    const updated = (previousHash - outgoingTerm) * HASH_BASE + incomingCode;
    expect(step.hashes.windowHash).toBe((updated % HASH_MODULUS + HASH_MODULUS) % HASH_MODULUS);
    expect(step.hashes.windowHash).toBe('BÆaaBA'.codePointAt(incomingIndex) % HASH_MODULUS);
  }
  expect(steps).toContainEqual(expect.objectContaining({
    offset: 1, comparison: { textIndex: 1, patternIndex: 0, equal: false },
  }));
  expect(steps.at(-1).matches).toEqual([2, 3]);
});

it('moves the hashes with the current window and keeps the equation below the results', () => {
  render(<StringMatchingVisualizer algorithm="RabinKarp" />);

  fireEvent.change(screen.getByRole('textbox', { name: 'Text' }), { target: { value: 'Ba' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Pattern' }), { target: { value: 'a' } });
  const next = screen.getByRole('button', { name: 'Next Step' });
  const board = within(screen.getByRole('region', { name: 'Text and pattern alignment' }));
  const track = board.getByText('Window', { exact: true }).parentElement.parentElement;
  const patternCell = board.getByText('a', { exact: true, selector: 'span[style="grid-column: 2;"]' });
  expect(track).toHaveStyle({ gridColumn: '2 / span 5' });
  expect(patternCell).toBeInTheDocument();

  fireEvent.click(next);
  fireEvent.click(next);
  expect(board.getByText('≠')).toBeVisible();
  fireEvent.click(next);
  expect(track).toHaveStyle({ gridColumn: '3 / span 5' });
  const equation = screen.getByText(/mod 101 = 97/);
  const results = screen.getByText('Match start indices');
  expect(equation).toBeVisible();
  expect(board.queryByText(/mod 101 = 97/)).not.toBeInTheDocument();
  expect(results.compareDocumentPosition(equation) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(next);
  expect(board.getByText('=', { exact: true })).toBeVisible();
  fireEvent.click(next);
  fireEvent.click(next);
  expect(results.parentElement).toHaveTextContent('Match start indices 1');
  expect(equation).toBeVisible();
  expect(board.queryByText('✓')).not.toBeInTheDocument();
});

it('steps from ready, pauses, resumes and resets when the input changes', () => {
  jest.useFakeTimers();
  try {
    render(<StringMatchingVisualizer algorithm="NaiveStringSearch" />);

    fireEvent.click(screen.getByRole('button', { name: 'Next Step' }));
    expect(screen.getByText('Step 1 of 46')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(screen.getByRole('button', { name: 'Next Step' })).toBeDisabled();
    act(() => jest.advanceTimersByTime(650));
    expect(screen.getByText('Step 2 of 46')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    act(() => jest.advanceTimersByTime(650));
    expect(screen.getByText('Step 2 of 46')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Text' }), { target: { value: 'Z' } });
    act(() => jest.advanceTimersByTime(650));
    expect(screen.getByText('Step 0 of 1')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Next Step' }));
    expect(screen.getByRole('status')).toHaveTextContent('The pattern is longer than the text.');

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByRole('textbox', { name: 'Text' })).toHaveValue('Z');
    expect(screen.getByText('Step 0 of 1')).toBeVisible();
    fireEvent.change(screen.getByRole('textbox', { name: 'Pattern' }), { target: { value: '' } });
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Enter a pattern');
  } finally {
    jest.useRealTimers();
  }
});
