function newIterator(generator, getDelay, ...args) {
  let iterator = generator(...args);
  let running = false;
  let onEnd;

  function loop() {
    if (!running) return;
    iterator.next().then(({ done }) => {
        if (done) {
          running = false;
          onEnd();
        } else if (running) {
          Promise.resolve().then(loop);
        }
      })
      .catch((err) => {
        console.log('Iterator error', err);
        running = false;
      });
  }

  return {
    start() {
      running = true;
      loop();
      return new Promise((resolve) => {
        onEnd = resolve;
      });
    },

    stop() {
      running = false;
    },

    next() {
      return iterator.next();
    },

    exit() {
      iterator.return();
      running = false;
    },
  };
}

module.exports = { __esModule: true, newIterator };
