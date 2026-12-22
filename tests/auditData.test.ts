import { expect, test } from 'vitest';
import { auditData } from '../src/data/auditPrompts';
import { followUpQuestions, getRelevantFollowUpPrinciples } from '../src/data/followUpQuestions';
import { upfrontQuestions } from '../src/data/upfrontQuestions';
import { essentialPrinciples } from './principles';

const ids = essentialPrinciples.map((p) => p.id).sort();

test('the audit covers 14 principles, including Effective Feedback', () => {
  expect(ids).toHaveLength(14);
  expect(essentialPrinciples.find((p) => p.id === 'feedback-timing')?.title).toBe('Effective Feedback');
});

test('every essential principle has a rubric and follow-up questions', () => {
  expect(Object.keys(auditData).sort()).toEqual(ids);
  expect(Object.keys(followUpQuestions).sort()).toEqual(ids);
  for (const { rubric } of Object.values(auditData)) {
    expect(Object.keys(rubric)).toEqual(['1', '2', '3', '4', '5']);
  }
});

test('upfront questions only refer to audited principles', () => {
  for (const id of upfrontQuestions.flatMap((q) => q.principleIds)) expect(ids).toContain(id);
});

test('every quiz feedback answer gives guidance for scoring feedback', () => {
  const question = upfrontQuestions.find((q) => q.id === 'quiz-feedback')!;
  expect(question.principleIds).toContain('feedback-timing');
  for (const option of question.options) expect(option.scoringHint).toContain('feedback-timing score');
});

test('a low feedback score prompts follow-up on practice but not on lessons', () => {
  expect(getRelevantFollowUpPrinciples(['feedback-timing'], ['Practice Activity'])).toEqual(['feedback-timing']);
  expect(getRelevantFollowUpPrinciples(['feedback-timing'], ['Lesson / Instruction'])).toEqual([]);
});
