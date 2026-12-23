import { expect, test, vi } from "vitest";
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
