// Milestone 4 - local development server for CougarTutor+
// Run from the repo root with:  node backend/server.js   (or: npm start)
// Then open http://localhost:3000 in a browser.
//
// What this does:
//   1. Serves the frontend (CougarTutor.html, CSS, app.js, images) at http://localhost:3000
//   2. Receives the same HTTP requests API Gateway receives:
//        POST /tutoring-requests
//        GET  /tutoring-requests/{requestId}
//   3. Turns each request into the same "event" object API Gateway sends to Lambda,
//      and runs the SAME exports.handler from index.js that is deployed to AWS Lambda.
//   4. Swaps DynamoDB for a local JSON file (backend/local-data.json), so no AWS
//      account, internet connection or npm install is needed.
//
// Local:  browser -> Node http server (this file)  -> index.js handler -> backend.js -> local-data.json
// AWS:    browser -> API Gateway                   -> index.js handler -> backend.js -> DynamoDB

const http = require("http");
const fs = require("fs");
const path = require("path");
const Module = require("module");

const PORT = Number(process.env.PORT) || 3000;
const FRONTEND_DIR = path.join(__dirname, "..", "Client Interface Development");
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, "local-data.json");

// ------------------------------------------------------------------
// Local stand-in for DynamoDB (same PutCommand / GetCommand interface)
// ------------------------------------------------------------------
function readTable() {
    try {
        return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    } catch (error) {
        return {};   // no file yet = empty table
    }
}

function writeTable(table) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(table, null, 2));
}

class PutCommand {
    constructor(input) { this.input = input; }
}

class GetCommand {
    constructor(input) { this.input = input; }
}

const localDocumentClient = {
    async send(command) {
        const table = readTable();

        if (command instanceof PutCommand) {
            const item = command.input.Item;
            // Same rule as the DynamoDB ConditionExpression: never overwrite an existing ID
            if (table[item.requestId]) {
                const error = new Error("The conditional request failed");
                error.name = "ConditionalCheckFailedException";
                throw error;
            }
            table[item.requestId] = item;
            writeTable(table);
            console.log("  saved " + item.requestId + " to backend/local-data.json");
            return {};
        }

        if (command instanceof GetCommand) {
            return { Item: table[command.input.Key.requestId] };
        }

        throw new Error("Unsupported command");
    }
};

// When index.js asks for the AWS SDK, give it the local versions instead.
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
    if (request === "@aws-sdk/client-dynamodb") {
        return { DynamoDBClient: class {} };
    }
    if (request === "@aws-sdk/lib-dynamodb") {
        return {
            DynamoDBDocumentClient: { from: () => localDocumentClient },
            PutCommand: PutCommand,
            GetCommand: GetCommand
        };
    }
    return originalLoad.apply(this, arguments);
};

// The exact handler that runs in AWS Lambda
const { handler } = require("../index.js");

// ------------------------------------------------------------------
// HTTP server
// ------------------------------------------------------------------
const CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml"
};

// CORS: lets the page also call this server from VS Code Live Server (port 5500)
function corsHeaders(request) {
    const origin = request.headers.origin || "";
    const allowed = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    return allowed
        ? {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "content-type"
        }
        : {};
}

function readBody(request) {
    return new Promise((resolve, reject) => {
        let body = "";
        request.on("data", (chunk) => {
            body += chunk;
            if (body.length > 100000) {          // refuse very large bodies
                reject(new Error("Body too large"));
                request.destroy();
            }
        });
        request.on("end", () => resolve(body));
        request.on("error", reject);
    });
}

// Serves files from "Client Interface Development"; "/" is the CougarTutor page
function serveFrontend(urlPath, response) {
    const relative = urlPath === "/" ? "CougarTutor.html" : decodeURIComponent(urlPath.slice(1));
    const filePath = path.normalize(path.join(FRONTEND_DIR, relative));

    // Never serve anything outside the frontend folder
    if (!filePath.startsWith(FRONTEND_DIR + path.sep)) {
        response.writeHead(403, { "Content-Type": "text/plain" });
        return response.end("Forbidden");
    }

    fs.readFile(filePath, (error, data) => {
        if (error) {
            response.writeHead(404, { "Content-Type": "text/plain" });
            return response.end("Not found");
        }
        const type = CONTENT_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream";
        response.writeHead(200, { "Content-Type": type });
        response.end(data);
    });
}

const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const cors = corsHeaders(request);
    console.log(request.method + " " + url.pathname);

    // CORS preflight, like API Gateway answers it
    if (request.method === "OPTIONS") {
        response.writeHead(204, cors);
        return response.end();
    }

    // API routes -> same event shape API Gateway sends to Lambda
    const match = url.pathname.match(/^\/tutoring-requests(?:\/([^/]+))?\/?$/);
    if (match) {
        const requestId = match[1];
        const isSubmit = request.method === "POST" && !requestId;
        const isLookup = request.method === "GET" && requestId;

        if (!isSubmit && !isLookup) {
            response.writeHead(405, { "Content-Type": "application/json", ...cors });
            return response.end(JSON.stringify({ success: false, status: "Error", message: "This method is not supported." }));
        }

        try {
            const event = {
                requestContext: { http: { method: request.method, path: url.pathname } },
                pathParameters: requestId ? { requestId: requestId } : undefined,
                body: isSubmit ? await readBody(request) : undefined,
                isBase64Encoded: false
            };
            const result = await handler(event);
            response.writeHead(result.statusCode, { ...result.headers, ...cors });
            return response.end(result.body);
        } catch (error) {
            console.error(error);
            response.writeHead(500, { "Content-Type": "application/json", ...cors });
            return response.end(JSON.stringify({ message: "Internal Server Error" }));
        }
    }

    // Everything else is the frontend
    if (request.method === "GET") {
        return serveFrontend(url.pathname, response);
    }

    response.writeHead(405, { "Content-Type": "text/plain" });
    response.end("Method not allowed");
});

server.listen(PORT, () => {
    console.log("CougarTutor+ local server running");
    console.log("  App:  http://localhost:" + PORT);
    console.log("  API:  http://localhost:" + PORT + "/tutoring-requests");
    console.log("  Data: backend/local-data.json (local stand-in for DynamoDB)");
    console.log("Press Ctrl+C to stop.");
});
