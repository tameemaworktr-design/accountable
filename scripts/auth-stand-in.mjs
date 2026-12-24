// A stand-in for Supabase's sign-in, for local work and the tests. The people are made up and their
// password is no secret. It answers this computer only, and the app refuses to pair it with the real database.
import { generateKeyPairSync, sign } from "node:crypto";
import { createServer } from "node:http";
import { json } from "node:stream/consumers";

const HOST = "127.0.0.1";
const PORT = Number(process.env.ACCOUNTABLE_AUTH_PORT ?? 8001);
const ISSUER = `http://${HOST}:${PORT}/auth/v1`;
const PASSWORD = "accountable";
const HOUR = 3600;
// Sam has no name, as someone added in Supabase's dashboard doesn't
const PEOPLE = [
  { id: "11111111-1111-4111-8111-111111111111", email: "alex@example.com", details: { name: "Alex Rivera" } },
  { id: "22222222-2222-4222-8222-222222222222", email: "sam@example.com", details: {} },
];

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const kid = `stand-in-${Date.now()}`;
const jwks = { keys: [{ ...publicKey.export({ format: "jwk" }), kid, alg: "ES256", use: "sig" }] };

const encode = (part) => Buffer.from(JSON.stringify(part)).toString("base64url");

function tokenFor(person, issued) {
  const claims = {
    iss: ISSUER,
    aud: "authenticated",
    role: "authenticated",
    sub: person.id,
    email: person.email,
    user_metadata: person.details,
    iat: issued,
    exp: issued + HOUR,
  };
  const content = `${encode({ alg: "ES256", typ: "JWT", kid })}.${encode(claims)}`;
  const signature = sign("sha256", Buffer.from(content), { key: privateKey, dsaEncoding: "ieee-p1363" });
  return `${content}.${signature.toString("base64url")}`;
}

function sessionFor(person) {
  const issued = Math.floor(Date.now() / 1000);
  return {
    access_token: tokenFor(person, issued),
    token_type: "bearer",
    expires_in: HOUR,
    expires_at: issued + HOUR,
    // Holds no secret, so someone stays signed in when the stand-in restarts
    refresh_token: person.id,
    user: {
      id: person.id,
      aud: "authenticated",
      role: "authenticated",
      email: person.email,
      user_metadata: person.details,
      app_metadata: {},
      created_at: "2026-01-01T00:00:00Z",
    },
  };
}

const refused = (code, msg) => [400, { code: 400, error_code: code, msg }];

function signIn(grant, { email, password, refresh_token: refreshToken }) {
  if (grant === "refresh_token") {
    const person = PEOPLE.find(({ id }) => id === refreshToken);
    return person ? [200, sessionFor(person)] : refused("refresh_token_not_found", "Invalid Refresh Token");
  }
  const person = PEOPLE.find((each) => each.email === String(email).toLowerCase() && password === PASSWORD);
  return person ? [200, sessionFor(person)] : refused("invalid_credentials", "Invalid login credentials");
}

async function answer(request) {
  const { pathname, searchParams } = new URL(request.url, ISSUER);
  if (request.method === "OPTIONS") return [204];
  switch (`${request.method} ${pathname}`) {
    case "GET /auth/v1/.well-known/jwks.json":
      return [200, jwks];
    case "POST /auth/v1/token":
      return signIn(searchParams.get("grant_type"), await json(request));
    case "POST /auth/v1/logout":
      return [204];
    default:
      return [404, { msg: "The stand-in doesn't do this." }];
  }
}

const server = createServer(async (request, response) => {
  const [status, body] = await answer(request).catch(() => refused("bad_json", "Couldn't read the request"));
  response.writeHead(status, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": request.headers["access-control-request-headers"] ?? "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    ...(body && { "Content-Type": "application/json" }),
  });
  response.end(body && JSON.stringify(body));
});

server.listen({ port: PORT, host: HOST, exclusive: true }, () => {
  const emails = PEOPLE.map(({ email }) => email).join(" or ");
  console.log(`Sign in as ${emails}, with the password "${PASSWORD}". They're made up, and only work here.`);
});
