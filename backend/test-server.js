// Milestone 4 - HTTP integration tests for the local server
// Run from the repo root with:  node backend/test-server.js   (or: npm test)
// Starts backend/server.js on a test port, sends real HTTP requests to it,
// and checks the status codes and JSON, the same way the browser talks to API Gateway.

const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const os = require("os");

const PORT = 3999;
const BASE = "http://localhost:" + PORT + "/tutoring-requests";
const DATA_FILE = path.join(os.tmpdir(), "cougartutor-test-data.json");

const VALID = {
    studentId: "1234567",
    studentEmail: "jdoe@cougarnet.uh.edu",
    subject: "MIS3371",
    topicDescription: "Help understanding AWS Lambda",
    requestedDate: "2030-01-15",
    requestedTime: "10:00",
    requestedDuration: "60",
    format: "online"
};

function post(body) {
    return fetch(BASE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: typeof body === "string" ? body : JSON.stringify(body)
    });
}

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function check(condition, detail) { if (!condition) throw new Error(detail); }

let savedId;

test("POST valid request -> 200, saved, confirmation number", async () => {
    const res = await post(VALID);
    const json = await res.json();
    check(res.status === 200, "status " + res.status);
    check(json.persisted === true, "not persisted");
    check(/^CT-\d{8}-[0-9A-F]{6}$/.test(json.requestId), "bad requestId " + json.requestId);
    savedId = json.requestId;
});

test("Saved request is in the local data file", async () => {
    const table = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    check(table[savedId] && table[savedId].status === "Pending Confirmation", "record missing");
});

test("POST invalid Student ID -> 400, not saved", async () => {
    const before = Object.keys(JSON.parse(fs.readFileSync(DATA_FILE, "utf8"))).length;
    const res = await post(Object.assign({}, VALID, { studentId: "12AB" }));
    const json = await res.json();
    const after = Object.keys(JSON.parse(fs.readFileSync(DATA_FILE, "utf8"))).length;
    check(res.status === 400 && json.persisted === false, "status " + res.status);
    check(before === after, "an invalid request was saved");
});

test("POST 4:15 PM + 60 min -> 400 business rule", async () => {
    const res = await post(Object.assign({}, VALID, { requestedTime: "16:15" }));
    const json = await res.json();
    check(res.status === 400 && json.message.includes("after 5:00 PM"), json.message);
});

test("POST malformed JSON -> 400", async () => {
    const res = await post("not json");
    const json = await res.json();
    check(res.status === 400 && json.message === "Request body must be valid JSON.", json.message);
});

test("GET saved confirmation number -> 200 without ID or email", async () => {
    const res = await fetch(BASE + "/" + savedId);
    const json = await res.json();
    check(res.status === 200 && json.request.requestId === savedId, "status " + res.status);
    check(!("studentId" in json.request) && !("studentEmail" in json.request), "private data returned");
});

test("GET unknown confirmation number -> 404", async () => {
    const res = await fetch(BASE + "/CT-20200101-000000");
    check(res.status === 404, "status " + res.status);
});

test("GET badly formatted number -> 400", async () => {
    const res = await fetch(BASE + "/ABC123");
    check(res.status === 400, "status " + res.status);
});

test("PUT -> 405 method not supported", async () => {
    const res = await fetch(BASE, { method: "PUT" });
    check(res.status === 405, "status " + res.status);
});

test("OPTIONS preflight from Live Server origin -> 204 with CORS", async () => {
    const res = await fetch(BASE, { method: "OPTIONS", headers: { Origin: "http://127.0.0.1:5500" } });
    check(res.status === 204, "status " + res.status);
    check(res.headers.get("access-control-allow-origin") === "http://127.0.0.1:5500", "no CORS header");
});

test("GET / serves the CougarTutor+ page", async () => {
    const res = await fetch("http://localhost:" + PORT + "/");
    const text = await res.text();
    check(res.status === 200 && text.includes("CougarTutor"), "status " + res.status);
});

async function waitForServer() {
    for (let i = 0; i < 50; i++) {
        try { await fetch("http://localhost:" + PORT + "/"); return; }
        catch (e) { await new Promise((r) => setTimeout(r, 100)); }
    }
    throw new Error("server did not start");
}

(async () => {
    fs.rmSync(DATA_FILE, { force: true });
    const server = spawn(process.execPath, [path.join(__dirname, "server.js")], {
        env: Object.assign({}, process.env, { PORT: String(PORT), DATA_FILE: DATA_FILE }),
        stdio: "ignore"
    });

    let passed = 0;
    try {
        await waitForServer();
        for (const t of tests) {
            try {
                await t.fn();
                passed++;
                console.log("PASS  " + t.name);
            } catch (error) {
                console.log("FAIL  " + t.name + "  ->  " + error.message);
            }
        }
    } finally {
        server.kill();
        fs.rmSync(DATA_FILE, { force: true });
    }
    console.log("\n" + passed + "/" + tests.length + " HTTP tests passed");
    process.exitCode = passed === tests.length ? 0 : 1;
})();
