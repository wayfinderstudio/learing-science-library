import Anthropic from '@anthropic-ai/sdk';
import { AI_MODEL } from '../config/constants';

/** A failure with a message that is safe to show to the person running the audit. */
class AIError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

const UNREADABLE = 'The AI sent back an answer we could not read. Please try again.';
const FAILED = 'The AI audit could not be completed. Please try again.';

/** Sends one message to Claude and returns the JSON object in its reply. */
export async function askForJson(
  apiKey: string | undefined,
  content: Anthropic.MessageParam['content']
): Promise<any> {
  if (!apiKey) {
    throw new AIError('The AI audit is not set up on this site.', 500);
  }

  // Two attempts of 130 seconds stay inside Vercel's default 300-second limit,
  // so people get our message instead of the host's timeout page.
  const client = new Anthropic({ apiKey, timeout: 130_000, maxRetries: 1 });

  const response = await client.messages.create({
    model: AI_MODEL,
    // The model's thinking counts towards this limit as well as its answer.
    max_tokens: 16000,
    output_config: { effort: 'medium' },
    messages: [{ role: 'user', content }],
  });

  if (response.stop_reason === 'refusal') {
    throw new AIError('The AI declined to review this content. Trying again is unlikely to help.');
  }
  if (response.stop_reason === 'max_tokens') {
    throw new AIError("The AI's answer was cut off before it finished. Please try again.");
  }

  const text = response.content.find((block) => block.type === 'text')?.text;
  const json = text?.match(/\{[\s\S]*\}/)?.[0];
  if (!json) throw new AIError(UNREADABLE);
  try {
    return JSON.parse(json);
  } catch {
    throw new AIError(UNREADABLE);
  }
}

/** Throws when the reply is valid JSON but is missing the part we need. */
export function requireReply(valid: boolean): void {
  if (!valid) throw new AIError(UNREADABLE);
}

function describe(error: unknown): { message: string; status: number } {
  if (error instanceof AIError) return error;
  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return { message: 'The AI took too long to answer. Please try again.', status: 504 };
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return { message: 'We could not reach the AI service. Please try again in a few minutes.', status: 502 };
  }
  if (error instanceof Anthropic.APIError) {
    const status: number | undefined = error.status;
    if (status === 401 || status === 403) {
      return { message: 'The AI audit is unavailable because its API key was not accepted.', status: 502 };
    }
    if (status === 404) {
      return { message: 'The AI audit is unavailable because its AI model could not be found.', status: 502 };
    }
    if (status === 413) {
      return { message: 'The screenshots are too large. Try fewer or smaller images.', status: 413 };
    }
    if (status === 429 || status === 529) {
      return { message: 'The AI service is busy. Please try again in a few minutes.', status: 503 };
    }
    return { message: FAILED, status: 502 };
  }
  return { message: FAILED, status: 500 };
}

/** Logs the technical details on the server and sends back a plain message. */
export function aiErrorResponse(label: string, error: unknown): Response {
  console.error(label, error);
  const { message, status } = describe(error);
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
