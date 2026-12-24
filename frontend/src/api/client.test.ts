import { expect, test, vi } from "vitest";
import { session } from "../test/session";
import { ApiError, explain, request } from "./client";

function answerWith(response: Response) {
  const fetch = vi.fn<(address: string, options: RequestInit) => Promise<Response>>().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const failure = (sending: Promise<unknown>) =>
  sending.then(
    () => expect.fail("The request should have failed"),
    (error: unknown) => error,
  );

test("reading asks the backend and returns what it answers", async () => {
  const fetch = answerWith(Response.json([{ id: 1 }]));
  expect(await request("GET", "contacts")).toEqual([{ id: 1 }]);
  expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/contacts", expect.objectContaining({ method: "GET" }));
  expect(fetch.mock.calls[0]?.[1].body).toBeUndefined();
});

test("fields are sent as JSON", async () => {
  const fetch = answerWith(Response.json({ id: 1 }, { status: 201 }));
  await request("POST", "contacts", { name: "Priya", email: null });
  const { headers, body } = fetch.mock.calls[0]![1];
  expect(new Headers(headers).get("Content-Type")).toBe("application/json");
  expect(JSON.parse(String(body))).toEqual({ name: "Priya", email: null });
});

const sentTokens = () =>
  vi.mocked(fetch).mock.calls.map(([, options]) => new Headers(options?.headers).get("Authorization"));

test("every request says who is asking and where they are", async () => {
  const fetch = answerWith(Response.json([]));
  await request("GET", "contacts");
  expect(sentTokens()).toEqual(["Bearer a-token"]);
  const zone = new Headers(fetch.mock.calls[0]![1].headers).get("X-Time-Zone");
  expect(zone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
});

test("a refused token is renewed once, and the request is tried again", async () => {
  const fetch = answerWith(Response.json({ id: 1 }));
  fetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
  expect(await request("PATCH", "contacts/1", { name: "Priya" })).toEqual({ id: 1 });
  expect(sentTokens()).toEqual(["Bearer a-token", "Bearer a-new-token"]);
  expect(fetch.mock.calls[1]![1].body).toBe('{"name":"Priya"}');
  expect(session.signOut).not.toHaveBeenCalled();
});

test("signs out when a new token is refused too, or there isn't one", async () => {
  const refusal = () => Response.json({ message: "Sign in to continue." }, { status: 401 });
  answerWith(refusal()).mockImplementation(async () => refusal());
  expect(await failure(request("GET", "deals"))).toMatchObject({ status: 401, message: "Sign in to continue." });
  expect(sentTokens()).toHaveLength(2);
  expect(session.signOut).toHaveBeenCalledTimes(1);

  session.renewedToken.mockResolvedValue(null);
  await failure(request("GET", "deals"));
  expect(sentTokens()).toHaveLength(3);
  expect(session.signOut).toHaveBeenCalledTimes(2);
});

test("a lost connection while renewing the token doesn't sign anyone out", async () => {
  answerWith(new Response(null, { status: 401 }));
  session.renewedToken.mockRejectedValue(new Error("Failed to fetch"));
  expect(await failure(request("GET", "deals"))).toMatchObject({ status: 0 });
  expect(session.signOut).not.toHaveBeenCalled();
});

test("an answer with no content is fine", async () => {
  answerWith(new Response(null, { status: 204 }));
  expect(await request("DELETE", "contacts/1")).toBeUndefined();
});

test("a refusal carries the backend's message and the fields it's about", async () => {
  const errors = { name: "Enter a name." };
  answerWith(Response.json({ message: "Some fields need attention.", errors }, { status: 422 }));
  const error = await failure(request("POST", "contacts", {}));
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ message: "Some fields need attention.", status: 422, fields: errors });
});

test("a failure that isn't JSON still has a readable message", async () => {
  answerWith(new Response("<h1>Bad gateway</h1>", { status: 502 }));
  expect(await failure(request("GET", "deals"))).toMatchObject({
    message: "Accountable didn't answer.",
    status: 502,
    fields: {},
  });
});

test("nothing answering at all has a status of 0", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
  expect(await failure(request("GET", "deals"))).toMatchObject({ message: "Accountable didn't answer.", status: 0 });
});

test.each([
  ["a broken rule", new ApiError("Not valid.", 422, { value: "Enter a whole number." }), "Enter a whole number."],
  [
    "several broken rules",
    new ApiError("Not valid.", 422, { name: "Enter a name.", value: "Enter a whole number." }),
    "Enter a name. Enter a whole number.",
  ],
  ["a missing record", new ApiError("This deal no longer exists.", 404), "This deal no longer exists."],
  [
    "a backend failure",
    new ApiError("Internal error", 500),
    "Check that Accountable is still running, then try again.",
  ],
  ["no answer", new ApiError("No answer", 0), "Check that Accountable is still running, then try again."],
  ["anything else", new Error("Unexpected"), "Check that Accountable is still running, then try again."],
])("the message for %s says what to do", (_, error, advice) => {
  expect(explain("Couldn't save the deal.", error)).toBe(`Couldn't save the deal. ${advice}`);
});
