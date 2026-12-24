import { accessToken, renewedToken, signOut } from "../lib/session";

/** What went wrong with a request. A status of 0 means nothing answered. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

const SIGNED_OUT = 401;

const send = (method: string, path: string, body: object | undefined, token: string | null) =>
  fetch(`/api/${path}`, {
    method,
    headers: {
      // The backend works out "today" from this
      "X-Time-Zone": Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
  });

async function sendSignedIn(method: string, path: string, body?: object): Promise<Response> {
  const answer = await send(method, path, body, await accessToken());
  if (answer.status !== SIGNED_OUT) return answer;
  const token = await renewedToken();
  const second = token ? await send(method, path, body, token) : answer;
  // Shows the sign-in screen, as a new token didn't help
  if (second.status === SIGNED_OUT) await signOut();
  return second;
}

export async function request<T>(method: string, path: string, body?: object): Promise<T> {
  let answer: Response;
  try {
    answer = await sendSignedIn(method, path, body);
  } catch {
    throw new ApiError("Accountable didn't answer.", 0);
  }
  if (answer.status === 204) return undefined as T;
  const content = await answer.json().catch(() => null);
  if (answer.ok) return content as T;
  throw new ApiError(content?.message ?? "Accountable didn't answer.", answer.status, content?.errors);
}

/** The message shown when a change isn't saved, such as "Couldn't save the deal." */
export function explain(attempt: string, error: unknown): string {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    // A rule that was broken says more than the general message
    return [attempt, ...(Object.keys(error.fields).length ? Object.values(error.fields) : [error.message])].join(" ");
  }
  return `${attempt} Check that Accountable is still running, then try again.`;
}
