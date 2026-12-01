"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

function mockResponse() {
  return {
    statusCode: 0,
    payload: null,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.payload = value; return this; }
  };
}

test("database API errors are logged server-side and sanitized for clients", async () => {
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousFetch = global.fetch;
  const previousConsoleError = console.error;

  process.env.DATABASE_URL = "postgres://test:test@db.example.neon.tech/test";
  global.fetch = async () => ({
    ok: false,
    status: 500,
    json: async () => ({ message: "private_schema_name and SQL details" })
  });
  console.error = () => {};

  try {
    const invitationResponse = mockResponse();
    await require("../api/invitations")(
      { method: "GET", query: { slug: "test-invitation" } },
      invitationResponse
    );
    assert.equal(invitationResponse.statusCode, 500);
    assert.deepEqual(invitationResponse.payload, { error: "Internal server error." });
    assert.doesNotMatch(JSON.stringify(invitationResponse.payload), /private_schema_name|SQL details/);

    const wishesResponse = mockResponse();
    await require("../api/wishes")(
      { method: "GET", query: { slug: "test-invitation" } },
      wishesResponse
    );
    assert.equal(wishesResponse.statusCode, 500);
    assert.deepEqual(wishesResponse.payload, { error: "Internal server error." });
    assert.doesNotMatch(JSON.stringify(wishesResponse.payload), /private_schema_name|SQL details/);
  } finally {
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    global.fetch = previousFetch;
    console.error = previousConsoleError;
  }
});
