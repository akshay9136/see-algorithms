import { render } from '@testing-library/react';
import useAlgorithm from '@/hooks/useAlgorithm';

function Harness({ code }) {
  const [pseudocode] = useAlgorithm(code);
  return pseudocode;
}

describe('useAlgorithm', () => {
  test('bolds loop and conditional statements up to the colon', () => {
    const { container } = render(
      <Harness
        code={`
function bubbleSort():
    for i = 1 to (n - 1):
        swapped = false
        while j < n:
            if arr[j] < arr[j - 1]:
                swap(j, j - 1)
            else if arr[j] == arr[j - 1]: continue
            else: pass
        if not swapped: break
`}
      />
    );

    const lines = Array.from(container.querySelectorAll('pre'));
    expect(lines.map((el) => el.textContent)).toEqual([
      'function bubbleSort():',
      '    for i = 1 to (n - 1):',
      '        swapped = false',
      '        while j < n:',
      '            if arr[j] < arr[j - 1]:',
      '                swap(j, j - 1)',
      '            else if arr[j] == arr[j - 1]: continue',
      '            else: pass',
      '        if not swapped: break',
    ]);

    const strongTexts = Array.from(container.querySelectorAll('pre strong')).map(
      (el) => el.textContent
    );
    expect(strongTexts).toEqual([
      'function bubbleSort():',
      'for i = 1 to (n - 1):',
      'while j < n:',
      'if arr[j] < arr[j - 1]:',
      'else if arr[j] == arr[j - 1]:',
      'else:',
      'if not swapped:',
    ]);
  });

  test('does not bold identifiers starting with keywords or statements missing colons', () => {
    const { container } = render(
      <Harness
        code={`
format: value
elsewhere: value
if x < y
`}
      />
    );

    expect(container.querySelectorAll('pre strong')).toHaveLength(0);
  });
});
