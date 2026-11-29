import StringMatchingVisualizer from '@/components/string-matching/string-matching-visualizer';

export default function RabinKarp() {
  return (
    <StringMatchingVisualizer
      algorithm="RabinKarp"
      description="Rabin–Karp compares the pattern’s hash with the hash of each same-length window in the text. It updates the hash as the window slides and checks characters whenever the hashes agree."
    />
  );
}
