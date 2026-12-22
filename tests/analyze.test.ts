import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const create = vi.hoisted(() => vi.fn());
vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    messages = { create };
  },
}));

import { POST } from '../src/pages/api/analyze';

const score = { score: 3, reasoning: 'Seen', confidence: 'high', notApplicable: false };

async function analyze(body: object) {
  const request = new Request('http://localhost/api/analyze', {
    method: 'POST',
    body: JSON.stringify({ images: [{ data: '', mediaType: 'image/png' }], ...body }),
  });
  const response = await POST({ request } as any);
  const prompt: string = create.mock.calls[0][0].messages[0].content.at(-1).text;
  return { result: await response.json(), prompt };
}

beforeEach(() => {
  vi.stubEnv('ANTHROPIC_API_KEY', 'test');
  create.mockResolvedValue({
    content: [{ type: 'text', text: JSON.stringify({ scores: { 'feedback-timing': score } }) }],
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  create.mockReset();
});

test('a whole-experience audit asks for all 14 principles', async () => {
  const { prompt } = await analyze({});
  expect(prompt).toContain('each of the following 14 essential learning science principles');
  expect(prompt).toContain('Here are the 14 principles');
  expect(prompt.match(/^## /gm)).toHaveLength(14);
});

test('a quiz audit scores feedback', async () => {
  const { prompt, result } = await analyze({
    sectionName: 'Post-Lesson Quiz',
    upfrontContext: { 'quiz-feedback': { selectedOption: 'none', freeText: '' } },
  });
  expect(prompt).toContain('## feedback-timing');
  expect(prompt).toContain('feedback-timing score 1');
  expect(result.scores['feedback-timing']).toEqual(score);
});

test.each(['Lesson / Instruction', 'Onboarding', 'Pre-Lesson Quiz'])(
  '%s marks feedback as not applicable instead of failing it',
  async (sectionName) => {
    const { prompt, result } = await analyze({ sectionName });
    expect(prompt).not.toContain('## feedback-timing');
    expect(result.scores['feedback-timing'].notApplicable).toBe(true);
  }
);
