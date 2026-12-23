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

export async function request<T>(method: string, path: string, body?: object): Promise<T> {
  let answer: Response;
  try {
    answer = await fetch(`/api/${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body && JSON.stringify(body),
    });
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
