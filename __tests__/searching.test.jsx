import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { Colors } from '@/common/constants';
import { SearchInput } from '@/components/common';
import App from '../mocks/context';
import LinearSearch from '@/pages/searching/LinearSearch';
import BinarySearch from '@/pages/searching/BinarySearch';
import JumpSearch from '@/pages/searching/JumpSearch';
import InterpolationSearch from '@/pages/searching/InterpolationSearch';
import ExponentialSearch from '@/pages/searching/ExponentialSearch';
import FibonacciSearch from '@/pages/searching/FibonacciSearch';

async function selectSize(size = 8) {
  fireEvent.mouseDown(screen.getByRole('combobox'));
  const option = await screen.findByRole('option', { name: String(size) });
  fireEvent.click(option);
}

function readNumbers(container) {
  return Array.from(container.querySelectorAll('.numbox')).map((el) =>
    Number(el.textContent),
  );
}

function findBetween(values) {
  for (let i = 1; i < values.length; i++) {
    if (values[i] - values[i - 1] > 1) {
      return values[i - 1] + 1;
    }
  }
  return values[0] - 1;
}

async function runWithTarget(target) {
  const targetInput = screen.getByLabelText(/target/i);
  fireEvent.change(targetInput, { target: { value: String(target) } });
  fireEvent.click(screen.getByRole('button', { name: /play/i }));
  await screen.findByTestId('PauseIcon');
  await screen.findByTestId('PlayArrowIcon');
}

const algorithms = [
  ['Linear Search', LinearSearch],
  ['Binary Search', BinarySearch],
  ['Jump Search', JumpSearch],
  ['Interpolation Search', InterpolationSearch],
  ['Exponential Search', ExponentialSearch],
  ['Fibonacci Search', FibonacciSearch],
];

describe.each(algorithms)('%s visualization', (_name, Component) => {
  test('renders sorted numbers immediately when size is selected without status text', async () => {
    const { container } = render(<App Component={Component} />);
    await selectSize(8);
    const values = readNumbers(container);
    expect(values).toHaveLength(8);
    const sorted = values.slice().sort((a, b) => a - b);
    expect(values).toEqual(sorted);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test.each([
    ['first element', () => 0],
    ['middle element', (vals) => Math.floor(vals.length / 2)],
    ['last element', (vals) => vals.length - 1],
  ])('highlights the %s when found', async (_label, pickIndex) => {
    const { container } = render(<App Component={Component} />);
    await selectSize(8);
    const values = readNumbers(container);
    const expectedIndex = pickIndex(values);

    await runWithTarget(values[expectedIndex]);
    const boxes = container.querySelectorAll('.numbox');
    expect(boxes[expectedIndex].style.backgroundColor).toBe(Colors.sorted);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test.each([
    ['below minimum', (arr) => arr[0] - 1],
    ['between elements', (arr) => findBetween(arr)],
    ['above maximum', (arr) => arr[arr.length - 1] + 1],
  ])(
    'leaves no sorted highlight when target is %s',
    async (_label, pickMissing) => {
      const { container } = render(<App Component={Component} />);
      await selectSize(8);
      const values = readNumbers(container);
      const missingTarget = pickMissing(values);
      await runWithTarget(missingTarget);
      const boxes = Array.from(container.querySelectorAll('.numbox'));
      expect(
        boxes.some((el) => el.style.backgroundColor === Colors.sorted),
      ).toBe(false);
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    },
  );
});

describe('Searching input and playback controls', () => {
  test('shows size, target, and initial number boxes on mount', () => {
    const { container } = render(<App Component={BinarySearch} />);

    expect(screen.getByRole('combobox')).toBeInTheDocument();
    expect(screen.getByLabelText(/target/i)).toBeInTheDocument();
    expect(container.querySelectorAll('.numbox')).toHaveLength(12);
    expect(screen.getByRole('button', { name: /play/i })).not.toBeDisabled();
  });

  test('renders custom sizes array as select options', async () => {
    render(
      <SearchInput
        sizes={[8, 12, 16, 20]}
        onSelect={jest.fn()}
        onStart={jest.fn()}
        onReset={jest.fn()}
      />,
    );
    fireEvent.mouseDown(screen.getByRole('combobox'));
    const options = await screen.findAllByRole('option');
    expect(options.map((a) => a.textContent)).toEqual(['8', '12', '16', '20']);
  });

  test('validates missing target before starting search', async () => {
    render(<App Component={BinarySearch} />);
    await selectSize(8);
    const targetInput = screen.getByLabelText(/target/i);
    fireEvent.change(targetInput, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    await screen.findByText('Please enter a valid target number.');
  });

  test('supports pause, next step, and refresh controls', async () => {
    const { container } = render(<App Component={LinearSearch} />);
    await selectSize(8);
    const values = readNumbers(container);
    const targetInput = screen.getByLabelText(/target/i);
    fireEvent.change(targetInput, {
      target: { value: String(values[values.length - 1]) },
    });
    const stepBtn = screen.getByRole('button', { name: /next step/i });
    expect(stepBtn).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    fireEvent.click(screen.getByRole('button', { name: /pause/i }));
    await waitFor(() => expect(stepBtn).not.toBeDisabled());
    fireEvent.click(stepBtn);
    await waitFor(() =>
      expect(container.querySelector('.currentStep')).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));
    expect(readNumbers(container)).not.toEqual(values);
    expect(screen.getByLabelText(/target/i).value).not.toBe('');
  });

  test('allows updating target and re-running after completion', async () => {
    const { container } = render(<App Component={BinarySearch} />);
    await selectSize(8);
    const values = readNumbers(container);
    await runWithTarget(values[1]);
    const bgcolor =
      container.querySelectorAll('.numbox')[1].style.backgroundColor;
    expect(bgcolor).toBe(Colors.sorted);

    const targetInput = screen.getByLabelText(/target/i);
    fireEvent.change(targetInput, { target: { value: String(values[6]) } });
    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    const boxes = container.querySelectorAll('.numbox');
    await waitFor(() => {
      expect(boxes[6].style.backgroundColor).toBe(Colors.sorted);
      expect(boxes[1].style.backgroundColor).not.toBe(Colors.sorted);
    });
    expect(screen.getByTestId('search-meta')).toHaveTextContent(/mid = floor/);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('runs multiple search visualizations together', async () => {
    const selectA = jest.fn();
    const selectB = jest.fn();
    const resetA = jest.fn();
    const resetB = jest.fn();
    let stepsA = 0;
    let stepsB = 0;

    async function* startA() {
      stepsA++;
      yield 100;
    }

    async function* startB() {
      stepsB++;
      yield 100;
      stepsB++;
      yield 100;
    }

    render(
      <SearchInput
        selectHandlers={[selectA, selectB]}
        startHandlers={[startA, startB]}
        resetHandlers={[resetA, resetB]}
      />,
    );

    expect(selectA).toHaveBeenCalledTimes(1);
    expect(selectB).toHaveBeenCalledTimes(1);
    expect(selectA.mock.calls[0][0]).toHaveLength(12);
    expect(selectA.mock.calls[0][0]).toEqual(selectB.mock.calls[0][0]);
    await selectSize(8);
    expect(selectA).toHaveBeenCalledTimes(2);
    expect(selectB).toHaveBeenCalledTimes(2);
    expect(selectA.mock.calls[1][0]).toHaveLength(8);
    expect(selectA.mock.calls[1][0]).toEqual(selectB.mock.calls[1][0]);

    // Pause and step through handlers of different lengths
    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    fireEvent.click(screen.getByRole('button', { name: /pause/i }));
    const stepBtn = screen.getByRole('button', { name: /next step/i });
    await waitFor(() => expect(stepBtn).not.toBeDisabled());
    expect(stepsA).toBe(1);
    expect(stepsB).toBe(1);
    // First step completes startA while startB still has another yield
    fireEvent.click(stepBtn);
    await waitFor(() => expect(stepsB).toBe(2));
    expect(stepBtn).not.toBeDisabled();
    // Final step finishes startB as well
    fireEvent.click(stepBtn);
    await waitFor(() => expect(stepBtn).toBeDisabled());

    // Re-running after completion calls all resetHandlers with false
    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    await waitFor(() => expect(resetA).toHaveBeenCalledWith(false));
    expect(resetB).toHaveBeenCalledWith(false);
    // Full reset calls all resetHandlers with true
    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));
    expect(resetA).toHaveBeenCalledWith(true);
    expect(resetB).toHaveBeenCalledWith(true);
  });
});
