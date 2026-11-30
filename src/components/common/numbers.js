import styles from '@/styles/numbers.module.css';
import { Box, Chip, Typography } from '@mui/material';
import { motion } from 'motion/react';
import { memo } from 'react';

const POINTER_COLORS = {
  mid: 'warning',
  pos: 'warning',
};

export const Numbox = memo(function Numbox(props) {
  const { index, value, ...rest } = props;
  return (
    <motion.div
      className={styles.numbox}
      animate={{ x: index * 60 }}
      id={`box${index}`}
      {...rest}
    >
      {value}
    </motion.div>
  );
});

function Numbers({ numbers, pointers = {}, showIndices = true }) {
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
              bottom: 8,
              width: 60,
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 0.5,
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
      <Box position="relative" height={46}>
        {numbers.map((num, i) => (
          <Numbox key={i} index={i} value={num} />
        ))}
      </Box>

      {/* Array indices */}
      {showIndices && (
        <Box position="relative" height={24}>
          {numbers.map((_, i) => (
            <Typography
              key={i}
              component="span"
              variant="body2"
              sx={{
                position: 'absolute',
                top: 4,
                left: i * 60 + 5,
                width: 50,
                textAlign: 'center',
                fontWeight: 600,
                color: 'text.secondary',
              }}
            >
              {i}
            </Typography>
          ))}
        </Box>
      )}
    </>
  );
}

export default Numbers;
