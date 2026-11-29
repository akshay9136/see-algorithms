import StringMatchingVisualizer from '@/components/string-matching/string-matching-visualizer';

export default function NaiveStringSearch() {
  return (
    <StringMatchingVisualizer
      algorithm="NaiveStringSearch"
      description="Naive String Search compares the pattern with the text at every possible starting position. After a mismatch or a full match, it shifts the pattern one character to the right and starts comparing again."
    />
  );
}
