import StringMatchingVisualizer from '@/components/string-matching/string-matching-visualizer';

export default function KMP() {
  return (
    <StringMatchingVisualizer
      algorithm="KMP"
      description="Knuth–Morris–Pratt (KMP) builds a prefix table before searching. After a mismatch or a full match, the table tells KMP how many characters it can reuse while moving the pattern forward."
    />
  );
}
