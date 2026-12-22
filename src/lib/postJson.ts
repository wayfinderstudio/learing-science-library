/**
 * Posts JSON and returns the reply. Throws an error whose message can be shown
 * as is, even when the host replies with an HTML page or the network drops.
 */
export async function postJson(url: string, body: unknown): Promise<any> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('We could not reach the site. Check your connection and try again.');
  }

  const data = await response.json().catch(() => null);
  if (response.ok && data) return data;
  if (data?.error) throw new Error(data.error);
  if (response.status === 413) {
    throw new Error('The screenshots are too large. Try fewer or smaller images.');
  }
  if (response.status === 504) {
    throw new Error('The AI took too long to answer. Please try again.');
  }
  throw new Error('The AI audit could not be completed. Please try again.');
}
