import { useEffect, useRef } from 'react';
import { Box } from '@mui/material';
import { alpha } from '@mui/material/styles';
import styles from '@/styles/string-matching.module.css';

const whitespace = { ' ': '␠', '\t': '⇥', '\n': '↵', '\r': '␍' };

export const toneColors = {
  compare: 'info',
  mismatch: 'error',
  matched: 'success',
  shift: 'secondary',
  outgoing: 'warning',
  incoming: 'secondary',
};

export function GridRow({ label, values, start = 0, getCellState, indices }) {
  return (
    <div className={styles.row}>
      <span className={styles.label}>{label}</span>
      {values.map((value, index) => {
        const { tone, confirmed, window, focus, aligned, previous } = getCellState?.(index) || {};
        return (
          <span
            className={indices ? `${styles.cell} ${styles.index}` : styles.cell}
            key={index}
            style={{ gridColumn: start + index + 2 }}
            data-tone={tone}
            data-confirmed={confirmed || undefined}
            data-window={window || undefined}
            data-focus={focus || undefined}
            data-aligned={aligned || undefined}
            data-previous={previous || undefined}
          >
            {(Object.hasOwn(whitespace, value) ? whitespace[value] : value) ?? '·'}
          </span>
        );
      })}
    </div>
  );
}

export default function CharacterGrid({ children, label, focusIndex, focusHash = false }) {
  const viewport = useRef(null);

  useEffect(() => {
    const container = viewport.current;
    const cell = container.querySelector('[data-focus]');
    if (!cell) return;

    const { left, right } = cell.getBoundingClientRect();
    const labelRight = container.querySelector(`.${styles.label}`).getBoundingClientRect().right;
    const { right: containerRight } = container.getBoundingClientRect();
    if (left < labelRight) container.scrollLeft -= labelRight - left + 8;
    else if (right > containerRight) container.scrollLeft += right - containerRight + 8;
  }, [focusIndex, focusHash]);

  return (
    <Box
      className={styles.viewport}
      ref={viewport}
      role="region"
      aria-label={label}
      tabIndex={0}
      sx={(theme) => ({
        '--board-background': theme.palette.background.paper,
        '--board-border': theme.palette.divider,
        '--board-muted': theme.palette.text.secondary,
        '--board-window': theme.palette.action.hover,
        ...Object.fromEntries(Object.entries(toneColors).flatMap(([tone, color]) => [
          [`--${tone}`, theme.palette[color].main],
          [`--${tone}-background`, alpha(theme.palette[color].main, 0.14)],
        ])),
      })}
    >
      <div className={styles.grid}>{children}</div>
    </Box>
  );
}
