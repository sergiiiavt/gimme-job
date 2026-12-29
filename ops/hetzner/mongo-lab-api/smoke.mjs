import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// This smoke test mutates and resets a disposable MongoDB fixture. Never run it
// against the production service or a non-local database.
assert.equal(process.env.MONGO_LAB_HOST, "127.0.0.1");
assert.ok(process.env.MONGO_LAB_PORT);
assert.ok(process.env.MONGO_LAB_ADMIN_PASSWORD);
const token = randomUUID();
process.env.GIMMEJOB_AI_SERVICE_TOKEN = token;
const { handle } = await import("./server.mjs");
const sessionId = randomUUID();

async function request(path, query, expected = 200) {
  const response = await handle(new Request(`http://localhost${path}`, path === "/health" ? {} : {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ engine: "mongodb", sessionId, query }),
  }));
  const body = await response.json();
  assert.equal(response.status, expected, `${path} ${query || ""}: ${JSON.stringify(body)}`);
  return body;
}

assert.equal((await request("/health")).status, "ok");
assert.ok((await request("/v1/schema")).tables.some(({ name }) => name === "orders"));
const query = (value, expected) => request("/v1/query", value, expected);
assert.equal((await query('db.orders.find({"status":"paid"}).limit(2)')).rowCount, 2);
assert.equal((await query('db.orders.aggregate([{"$match":{"status":"paid"}},{"$limit":2}])')).rowCount, 2);
assert.equal((await query('db.qa_notes.insertOne({"title":"smoke"})')).documents[0].acknowledged, true);
assert.equal((await query('db.qa_notes.updateOne({"title":"smoke"},{"$set":{"title":"updated"}})')).documents[0].modifiedCount, 1);
assert.equal((await query('db.qa_notes.deleteOne({"title":"updated"})')).documents[0].deletedCount, 1);
await query('db.orders.createIndex({"user.region":1,"createdAt":-1})');
const indexName = "smoke_status_with_command_options";
const index = await query(`db.orders.createIndex({"status":1},{"name":"${indexName}","maxTimeMS":6000,"comment":"smoke"})`);
assert.equal(index.documents[0].index, indexName);
assert.ok((await query("db.orders.getIndexes()")).documents.some(({ name }) => name === indexName));
await query('db.orders.createIndex({"status":1},{"dbName":"admin"})', 400);
await query('db.orders.createIndex({"status":1},null)', 400);
await request("/v1/reset");
assert.ok(!(await query("db.orders.getIndexes()")).documents.some(({ name }) => name === indexName));
assert.equal((await query("db.orders.countDocuments({})")).documents[0].count, 8000);
console.log("MongoDB Playground integration smoke passed.");
process.exit(0);
