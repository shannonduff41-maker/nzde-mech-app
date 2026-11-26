import type { ReviewResult } from '../../storage/review-schema';

const date = new Intl.DateTimeFormat('en-NZ', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Pacific/Auckland',
});

/** Show the recorded grade and the local time at which the card next becomes due. */
export function ReviewFeedback({ result }: { result: ReviewResult }) {
  return (
    <p role="status">
      <strong>{result.grade}.</strong> Next due{' '}
      <time dateTime={result.due}>{date.format(new Date(result.due))}</time>.
    </p>
  );
}
