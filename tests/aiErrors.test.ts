import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { POST as analyzePost } from '../src/pages/api/analyze';
import { POST as refinePost } from '../src/pages/api/refine-analysis';
import { postJson } from '../src/lib/postJson';

// The real Anthropic SDK runs here. Only the network is faked.
const network = vi.fn<typeof fetch>();

const scores = { 'cognitive-load': { score: 3, reasoning: 'Seen', confidence: 'high' } };
const analyzeBody = { images: [{ data: 'AAAA', mediaType: 'image/png' }], sectionName: 'Lesson' };
const refineBody = {
  originalScores: [{ principleId: 'cognitive-load', title: 'Cognitive Load', score: 2, reasoning: 'Busy' }],
  answers: [],
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const reply = (text: string, stop_reason = 'end_turn') => () =>
  Promise.resolve(
    json({
      type: 'message',
      role: 'assistant',
      stop_reason,
      content: [
        { type: 'thinking', thinking: '', signature: 'x' },
        ...(text ? [{ type: 'text', text }] : []),
      ],
    })
  );

const apiError = (status: number) => () =>
  Promise.resolve(json({ type: 'error', error: { type: 'some_error', message: 'raw detail' } }, status));

async function call(post: typeof analyzePost, body: unknown) {
  const request = new Request('http://localhost/api', { method: 'POST', body: JSON.stringify(body) });
  const response = await post({ request } as any);
  return { status: response.status, data: await response.json() };
}

beforeEach(() => {
  vi.stubEnv('ANTHROPIC_API_KEY', 'test');
  vi.stubGlobal('fetch', network);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  network.mockReset();
});

test.each([
  ['analyze', analyzePost, analyzeBody, { scores }],
  ['refine', refinePost, refineBody, { refinedScores: [] }],
])('%s uses the current model and reads a reply that starts with thinking', async (_, post, body, answer) => {
  network.mockImplementation(reply(JSON.stringify(answer)));
  const { status, data } = await call(post, body);
  expect(status).toBe(200);
  expect(data).toMatchObject(answer);

  const sent = JSON.parse(network.mock.calls[0][1]!.body as string);
  expect(Object.keys(sent).sort()).toEqual(['max_tokens', 'messages', 'model', 'output_config']);
  expect(sent.model).toBe('claude-sonnet-5-6');
});

test.each([
  ['a rejected key', apiError(401), 'its API key was not accepted'],
  ['a retired model', apiError(404), 'its AI model could not be found'],
  ['a bad request', apiError(400), 'could not be completed'],
  ['a busy service', apiError(529), 'is busy'],
  ['a refusal', reply('', 'refusal'), 'declined to review'],
  ['a cut-off reply', reply('{"scores": {"a": {}', 'max_tokens'), 'was cut off'],
  ['a reply without JSON', reply('Sorry'), 'could not read'],
  ['a reply with broken JSON', reply('{"scores": }'), 'could not read'],
  ['a reply without scores', reply('{}'), 'could not read'],
  ['a lost connection', () => Promise.reject(new TypeError('fetch failed')), 'could not reach the AI service'],
  ['a timeout', () => Promise.reject(new DOMException('aborted', 'AbortError')), 'took too long'],
])('%s gives a clear message', async (_, respond, message) => {
  network.mockImplementation(respond);
  for (const [post, body] of [[analyzePost, analyzeBody], [refinePost, refineBody]] as const) {
    const { status, data } = await call(post, body);
    expect(status).toBeGreaterThanOrEqual(500);
    expect(data.error).toContain(message);
    expect(data.error).not.toMatch(/raw detail|[{}]/);
  }
});

test('a missing key gives a clear message without calling the AI', async () => {
  vi.stubEnv('ANTHROPIC_API_KEY', '');
  const { data } = await call(analyzePost, analyzeBody);
  expect(data.error).toBe('The AI audit is not set up on this site.');
  expect(network).not.toHaveBeenCalled();
});

test.each([
  ['a server message', () => Promise.resolve(json({ error: 'Plain reason' }, 502)), 'Plain reason'],
  ['a host timeout page', () => Promise.resolve(new Response('<html>', { status: 504 })), 'took too long'],
  ['a host size limit', () => Promise.resolve(new Response('Too Large', { status: 413 })), 'too large'],
  ['a page instead of data', () => Promise.resolve(new Response('<html>')), 'could not be completed'],
  ['being offline', () => Promise.reject(new TypeError('Failed to fetch')), 'Check your connection'],
])('the audit page explains %s', async (_, respond, message) => {
  network.mockImplementation(respond);
  await expect(postJson('/api/analyze', {})).rejects.toThrow(message);
});
