import { Paper } from '@mui/material';
import { motion, useDragControls } from 'motion/react';
import { canvasBg } from '@/common/utils';
import { memo } from 'react';

const Canvas = memo(function Canvas({ children, ...rest }) {
  const dragControls = useDragControls();

  return (
    <Paper {...rest} className="resizable" sx={{ background: canvasBg }}>
      <motion.div
        onPointerDown={(e) => dragControls.start(e)}
        style={{
          width: '100%',
          height: '100%',
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
      >
        <motion.div
          drag
          dragConstraints={{ top: -100, bottom: 50, left: -200, right: 200 }}
          dragElastic={0.2} // adds a slight spring resistance when reaching boundaries
          dragControls={dragControls}
          dragListener={false}
          dragMomentum={false}
          style={{
            width: '100%',
            height: '100%',
            position: 'relative',
            cursor: 'grab',
          }}
          whileDrag={{ cursor: 'grabbing' }}
        >
          {children}
        </motion.div>
      </motion.div>
    </Paper>
  );
});

export default Canvas;
