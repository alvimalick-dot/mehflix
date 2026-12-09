import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

let server: Server;
let base: string;

before(async () => {
  process.env.NODE_ENV = "test";
  const { createApp } = await import("../../src/app");
  const app = createApp();
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  if (!server) return;
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

test("GET /health reports ok without a database", async () => {
  const res = await fetch(`${base}/health`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { status: string };
  assert.equal(body.status, "ok");
});

test("protected route rejects missing bearer token with 401", async () => {
  const res = await fetch(`${base}/api/events`);
  assert.equal(res.status, 401);
  const body = (await res.json()) as { error: string };
  assert.match(body.error, /token/i);
});

test("protected route rejects malformed bearer token with 401", async () => {
  const res = await fetch(`${base}/api/events`, {
    headers: { authorization: "Bearer not-a-real-token" },
  });
  assert.equal(res.status, 401);
});

test("unknown API route returns 404 JSON", async () => {
  const res = await fetch(`${base}/api/does-not-exist`);
  assert.equal(res.status, 404);
  const body = (await res.json()) as { error: string };
  assert.match(body.error, /not found/i);
});

test("malformed JSON body is rejected with 400", async () => {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{ not json",
  });
  assert.equal(res.status, 400);
});
