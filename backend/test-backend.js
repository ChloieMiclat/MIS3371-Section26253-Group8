// Milestone 4 - local backend tests for CougarTutor+
// Run from the repo root with:  node backend/test-backend.js
// Tests processTutoringRequest() directly, with no browser and no AWS.

const { processTutoringRequest } = require("./backend.js");

// A complete, valid request. Each test copies it and changes only what it is testing.
const VALID = {
    studentId: "1234567",
    studentEmail: "jdoe@cougarnet.uh.edu",
    subject: "MIS3371",
    topicDescription: "Help understanding AWS Lambda",
    requestedDate: "2030-01-15",          // far-future date so the test never expires
    requestedTime: "10:00",
    requestedDuration: 60,
    format: "online"
};

function request(changes) {
    return Object.assign({}, VALID, changes);
}

const tests = [
    // Valid requests
    { name: "Valid - standard request",            transaction: request({}),                                              valid: true },
    { name: "Valid - in-person, 30 minutes",       transaction: request({ format: "in-person", requestedDuration: 30 }),   valid: true },

    // Input validation
    { name: "Invalid - Student ID has letters",    transaction: request({ studentId: "1234ABC" }),                         valid: false },
    { name: "Invalid - Student ID missing",        transaction: request({ studentId: "" }),                                valid: false },
    { name: "Invalid - non-UH email",              transaction: request({ studentEmail: "jdoe@gmail.com" }),               valid: false },
    { name: "Invalid - unknown subject",           transaction: request({ subject: "biology" }),                           valid: false },
    { name: "Invalid - topic too short (4)",       transaction: request({ topicDescription: "Help" }),                     valid: false },
    { name: "Invalid - past date",                 transaction: request({ requestedDate: "2020-01-15" }),                  valid: false },
    { name: "Invalid - impossible date Feb 30",    transaction: request({ requestedDate: "2030-02-30" }),                  valid: false },
    { name: "Invalid - incomplete time 10:",       transaction: request({ requestedTime: "10:" }),                         valid: false },
    { name: "Invalid - 45-minute session",         transaction: request({ requestedDuration: 45 }),                        valid: false },
    { name: "Invalid - no format",                 transaction: request({ format: "" }),                                   valid: false },

    // Business rules and boundaries
    { name: "Boundary - 9:00 AM opening",          transaction: request({ requestedTime: "09:00" }),                       valid: true },
    { name: "Boundary - 8:45 AM before opening",   transaction: request({ requestedTime: "08:45" }),                       valid: false },
    { name: "Rule - 10:10 AM not 15-minute step",  transaction: request({ requestedTime: "10:10" }),                       valid: false },
    { name: "Boundary - 4:00 PM + 60 ends 5:00",   transaction: request({ requestedTime: "16:00", requestedDuration: 60 }), valid: true },
    { name: "Boundary - 4:15 PM + 60 ends 5:15",   transaction: request({ requestedTime: "16:15", requestedDuration: 60 }), valid: false },
    { name: "Boundary - 4:30 PM + 30 ends 5:00",   transaction: request({ requestedTime: "16:30", requestedDuration: 30 }), valid: true },
    { name: "Boundary - 4:45 PM + 30 ends 5:15",   transaction: request({ requestedTime: "16:45", requestedDuration: 30 }), valid: false },
    { name: "Boundary - topic exactly 10 chars",   transaction: request({ topicDescription: "Help Excel" }),               valid: true },
    { name: "Boundary - topic 301 chars",          transaction: request({ topicDescription: "x".repeat(301) }),            valid: false }
];

let passed = 0;

for (const test of tests) {
    const result = processTutoringRequest(test.transaction);
    const didPass = result.valid === test.valid;
    if (didPass) {
        passed++;
    }
    console.log((didPass ? "PASS  " : "FAIL  ") + test.name + "  ->  " + result.message);
}

console.log("\n" + passed + "/" + tests.length + " tests passed");