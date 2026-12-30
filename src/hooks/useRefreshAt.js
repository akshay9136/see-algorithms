import { useEffect } from 'react';

// Revalidate at plan expiry, even if a page stays open.
export default function useRefreshAt(endsAt, mutate) {
  useEffect(() => {
    if (!endsAt) return;
    let timer;
    function schedule() {
      const remaining = Date.parse(endsAt) - Date.now();
      if (!Number.isFinite(remaining)) return;
      if (remaining <= 0) mutate();
      else timer = setTimeout(schedule, Math.min(remaining + 100, 86400000));
    }
    schedule();
    return () => clearTimeout(timer);
  }, [endsAt, mutate]);
}
