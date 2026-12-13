import styles from '@/styles/numbers.module.css';
import { Box, Chip, Typography } from '@mui/material';
import { motion } from 'motion/react';
import { memo } from 'react';

const POINTER_COLORS = {
  mid: 'warning',
  pos: 'warning',
};

export const Numbox = memo(function Numbox(props) {
  const { index, value, idPrefix = 'box', ...rest } = props;
  return (
    <motion.div
      className={styles.numbox}
      animate={{ x: index * 60 }}
      id={`${idPrefix}${index}`}
      {...rest}
    >
      {value}
    </motion.div>
  );
});

export const Numkey = memo(function Numkey(props) {
  const { index, value, ...rest } = props;
  return (
    <Typography
      variant="body2"
      component={motion.span}
      className={`numkey${index}`}
      position="absolute"
      sx={{ fontWeight: 600, color: 'text.secondary' }}
      {...rest}
    >
      {value}
    </Typography>
  );
});

function Numbers({ numbers, pointers = {}, showIndices = true, idPrefix }) {
  if (!numbers?.length) return null;

  return (
    <>
      {/* Pointer badges row / top clearance */}
      <Box position="relative" height={64}>
        {numbers.map((_, i) => (
          <Box
            key={i}
            sx={{
              position: 'absolute',
              left: i * 60,
              bottom: 0,
              width: 60,
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: '5px',
            }}
          >
            {pointers[i]?.map((label) => (
              <Chip
                key={label}
                label={label}
                size="small"
                color={POINTER_COLORS[label] || 'info'}
                sx={{
                  fontWeight: 600,
                  '& .MuiChip-label': { px: 1 },
                }}
              />
            ))}
          </Box>
        ))}
      </Box>

      {/* Array value boxes */}
      <Box position="relative" height={40} mt={1}>
        {numbers.map((num, i) => (
          <Numbox key={i} index={i} value={num} idPrefix={idPrefix} />
        ))}
      </Box>

      {/* Array indices */}
      {showIndices && (
        <Box position="relative" height={20} mt={1}>
          {numbers.map((_, i) => (
            <Numkey
              key={i}
              index={i}
              value={i}
              initial={{ x: i * 60 + 5, width: 50, textAlign: 'center' }}
            />
          ))}
        </Box>
      )}
    </>
  );
}

export default Numbers;
