// Milestone 4 - CougarTutor+ frontend
// The browser checks every field first (fast feedback); the backend checks everything
// again and makes the final decision, because a browser check can always be bypassed.

// ------------------------------------------------------------------
// Which backend to call
// ------------------------------------------------------------------
// Running locally (node backend/server.js, or VS Code Live Server) -> local Node server.
// Running on AWS Amplify -> API Gateway -> Lambda -> DynamoDB.
const AWS_API_URL = "https://2f5wr6pvo1.execute-api.us-east-1.amazonaws.com/tutoring-requests";
const LOCAL_API_URL = "http://localhost:3000/tutoring-requests";
const IS_LOCAL = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const API_URL = IS_LOCAL ? LOCAL_API_URL : AWS_API_URL;

// ------------------------------------------------------------------
// Business rules (same values as backend/backend.js)
// ------------------------------------------------------------------
const OPEN_TIME = "09:00";
const CLOSE_TIME = "17:00";
const ALLOWED_SUBJECTS = ["MIS3371", "accounting", "economics", "statistics", "other"];
const ALLOWED_DURATIONS = [30, 60];
const ALLOWED_FORMATS = ["online", "in-person"];
const UH_EMAIL_DOMAIN = "@cougarnet.uh.edu";

// Turns "HH:MM" into minutes after midnight
function toMinutes(time) {
    const parts = time.split(":");
    return Number(parts[0]) * 60 + Number(parts[1]);
}

// Today's date in Houston as "YYYY-MM-DD" (not UTC, which is already tomorrow after 6 PM)
function getTodayInHouston() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Chicago",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
}

// ------------------------------------------------------------------
// Form fields
// ------------------------------------------------------------------
const form = document.querySelector("form");
const studentId = document.querySelector("#studentId");
const studentEmail = document.querySelector("#studentEmail");
const subject = document.querySelector("#subject");
const topicDescription = document.querySelector("#topicDescription");
const requestedDate = document.querySelector("#requestedDate");
const requestedTime = document.querySelector("#requestedTime");
const requestedDuration = document.querySelector("#requestedDuration");
const timeMessage = document.querySelector("#timeMessage");
const requestStatus = document.querySelector("#requestStatus");
const submitButton = form.querySelector('button[type="submit"]');
// Confirmation box (shows the confirmation number from the backend)
const confirmationBox = document.querySelector("#confirmationBox");
const confirmationNumber = document.querySelector("#confirmationNumber");

// ------------------------------------------------------------------
// Live time feedback while the student is choosing
// ------------------------------------------------------------------
function updateTimeMessage() {
    const time = requestedTime.value;
    const duration = Number(requestedDuration.value);

    if (!time) {
        timeMessage.textContent = "Available hours: 9:00 AM - 5:00 PM.";
        return;
    }

    const minutes = Number(time.split(":")[1]);

    if (time < OPEN_TIME || time >= CLOSE_TIME || minutes % 15 !== 0) {
        timeMessage.textContent =
            "Please select a time between 9:00 AM and 5:00 PM in 15-minute increments.";
    } else if (duration && toMinutes(time) + duration > toMinutes(CLOSE_TIME)) {
        timeMessage.textContent =
            "This session would end after 5:00 PM. 30-minute sessions must start by 4:30 PM and 60-minute sessions by 4:00 PM.";
    } else {
        timeMessage.textContent = "Time is available.";
    }
}

requestedTime.addEventListener("change", updateTimeMessage);
requestedDuration.addEventListener("change", updateTimeMessage);

// ------------------------------------------------------------------
// Submit gate: checks the whole transaction before anything is sent.
// Returns null if everything passes, or { field, message } for the first problem.
// Messages match the backend so the student sees the same wording either way.
// ------------------------------------------------------------------
function validateTransaction(t) {
    if (!/^\d{7}$/.test(t.studentId)) {
        return { field: studentId, message: "Student ID must be exactly 7 digits, numbers only." };
    }
    if (!t.studentEmail.toLowerCase().endsWith(UH_EMAIL_DOMAIN) || t.studentEmail.length <= UH_EMAIL_DOMAIN.length) {
        return { field: studentEmail, message: "Please use your UH student email (@cougarnet.uh.edu)." };
    }
    if (!ALLOWED_SUBJECTS.includes(t.subject)) {
        return { field: subject, message: "Please choose a valid course or subject." };
    }
    if (t.topicDescription.length < 10 || t.topicDescription.length > 300) {
        return { field: topicDescription, message: "Tutoring topic must be between 10 and 300 characters." };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.requestedDate)) {
        return { field: requestedDate, message: "A valid preferred date is required." };
    }
    if (t.requestedDate < getTodayInHouston()) {
        return { field: requestedDate, message: "Preferred date must be today or a future date." };
    }
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t.requestedTime)) {
        return { field: requestedTime, message: "Requested time must use the complete HH:MM format." };
    }
    if (!ALLOWED_DURATIONS.includes(Number(t.requestedDuration))) {
        return { field: requestedDuration, message: "Session length must be 30 or 60 minutes." };
    }
    if (!ALLOWED_FORMATS.includes(t.format)) {
        return { field: document.querySelector('input[name="format"]'), message: "Please choose online or in-person." };
    }
    if (t.requestedTime < OPEN_TIME || t.requestedTime >= CLOSE_TIME) {
        return { field: requestedTime, message: "Please select a time between 9:00 AM and 5:00 PM." };
    }
    if (toMinutes(t.requestedTime) % 15 !== 0) {
        return { field: requestedTime, message: "Please select a time in 15-minute increments." };
    }
    if (toMinutes(t.requestedTime) + Number(t.requestedDuration) > toMinutes(CLOSE_TIME)) {
        return {
            field: requestedTime,
            message: "This session would end after 5:00 PM. 30-minute sessions must start by 4:30 PM and 60-minute sessions by 4:00 PM."
        };
    }
    return null;
}

// ------------------------------------------------------------------
// Submit: collect -> validate -> send to the backend -> show the result
// ------------------------------------------------------------------
form.addEventListener("submit", async function (event) {

    event.preventDefault();

    const selectedFormat = document.querySelector('input[name="format"]:checked');

    const transaction = {
        studentId: studentId.value.trim(),
        studentEmail: studentEmail.value.trim(),
        subject: subject.value,
        topicDescription: topicDescription.value.trim(),
        requestedDate: requestedDate.value,
        requestedTime: requestedTime.value,
        requestedDuration: requestedDuration.value,
        format: selectedFormat ? selectedFormat.value : ""
    };

    confirmationBox.hidden = true;

    // 1. Frontend gate: stop here if anything is wrong, nothing is sent
    const problem = validateTransaction(transaction);
    if (problem) {
        requestStatus.textContent = "Request status: " + problem.message;
        problem.field.focus();
        return;
    }

    // 2. Send to the backend, which validates again and saves the request
    requestStatus.textContent = "Request status: Sending...";
    submitButton.disabled = true;

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(transaction)
        });

        const result = await response.json();

        if (response.ok && result.success) {
            requestStatus.textContent =
                "Request status: " + result.status + " - " + result.message;

            // The backend only sends a requestId AFTER the request is saved
            if (result.requestId) {
                confirmationNumber.textContent = result.requestId;
                confirmationBox.hidden = false;
            }
        } else {
            requestStatus.textContent =
                "Request status: " + (result.message || "Something went wrong. Please try again.");
        }

    } catch (error) {
        requestStatus.textContent =
            "Request status: Could not reach the server. Please try again.";
    } finally {
        // The form stays usable after any error so the student can fix it and resubmit
        submitButton.disabled = false;
    }
});
