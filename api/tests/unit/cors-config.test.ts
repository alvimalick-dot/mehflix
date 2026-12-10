import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { productionCorsProblem } from "../../src/config/env";

describe("CORS_ORIGIN in production", () => {
  test("development and test do not need it", () => {
    assert.equal(productionCorsProblem("development", undefined), null);
    assert.equal(productionCorsProblem("test", ""), null);
  });

  test("production refuses a missing, empty, wildcard, http or path origin", () => {
    assert.match(productionCorsProblem("production", undefined)!, /must be set/);
    assert.match(productionCorsProblem("production", " , ")!, /must be set/);
    assert.match(productionCorsProblem("production", "*")!, /wildcard/);
    assert.match(productionCorsProblem("production", "https://*.vercel.app")!, /wildcard/);
    assert.match(productionCorsProblem("production", "http://localhost:3000")!, /https/);
    assert.match(productionCorsProblem("production", "https://mehflix.vercel.app/app")!, /origin only/);
    assert.match(productionCorsProblem("production", "not a url")!, /not a valid URL/);
  });

  test("production accepts exact https origins", () => {
    assert.equal(productionCorsProblem("production", "https://mehflix.vercel.app"), null);
    assert.equal(productionCorsProblem("production", "https://mehflix.vercel.app/, https://www.mehflix.pk"), null);
  });

  test("the API process exits at startup in production without CORS_ORIGIN", () => {
    const apiDir = path.resolve(__dirname, "../..");
    const env = { ...process.env, NODE_ENV: "production", CORS_ORIGIN: "" };
    const run = spawnSync(process.execPath, ["--import", "tsx", "-e", "require('./src/config/env')"], {
      cwd: apiDir,
      env,
      encoding: "utf8",
      timeout: 60_000,
    });
    assert.equal(run.status, 1, run.stderr);
    assert.match(run.stderr, /CORS_ORIGIN must be set/);
  });
});
