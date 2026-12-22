import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import SharedReport from '../src/components/react/SharedReport';
import { parseLegacyRatings, type Ratings } from '../src/lib/auditRatings';
import { essentialPrinciples } from './principles';

const ids = essentialPrinciples.map((p) => p.id);
const originalIds = ids.filter((id) => id !== 'feedback-timing');

function render(ratings: Ratings) {
  const report = { id: 'r', createdAt: '2026-02-10T12:00:00Z', overallScore: 4, ratings, keyTakeaways: null };
  return renderToStaticMarkup(<SharedReport principles={essentialPrinciples} report={report} />);
}

test('a report saved with 13 principles keeps its score and never mentions feedback', () => {
  const html = render(Object.fromEntries(originalIds.map((id, i) => [id, i === 0 ? 2 : 4])));
  expect(html).toContain('3.8 / 5.0');
  expect(html).toContain('13/13 principles rated');
  expect(html).not.toContain('Effective Feedback');
});

test('an old report still shows which of its own principles were unrated', () => {
  const html = render(Object.fromEntries(originalIds.map((id, i) => [id, i === 0 ? null : 4])));
  expect(html).toContain('4.0 / 5.0');
  expect(html).toContain('12/13 principles rated');
});

test('a new report counts and shows feedback', () => {
  const html = render(Object.fromEntries(ids.map((id) => [id, id === 'feedback-timing' ? 1 : 4])));
  expect(html).toContain('3.8 / 5.0');
  expect(html).toContain('14/14 principles rated');
  expect(html).toContain('Learn more about Effective Feedback');
});

test('an old score link keeps every score on its original principle', () => {
  const ratings = parseLegacyRatings('1,2,3,4,5,1,2,3,4,5,1,2,0', ids);
  expect(ratings).toEqual({
    chunking: 1,
    'cognitive-load-theory': 2,
    'deliberate-practice': 3,
    'desirable-difficulties': 4,
    'feedback-timing': null,
    elaboration: 5,
    'growth-mindset': 1,
    interleaving: 2,
    metacognition: 3,
    'retrieval-practice': 4,
    'self-efficacy': 5,
    'self-explanation': 1,
    'spaced-repetition': 2,
    'transfer-of-learning': null,
  });
});

test('a malformed score link rates nothing', () => {
  expect(Object.values(parseLegacyRatings('x,,', ids)).every((score) => score === null)).toBe(true);
});
