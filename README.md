# MIS3371 Capstone Project: CougarTutor+ Tutoring Appointment Booking System

## I. Project Overview

<u>**Scenario:**</u>

**CougarTutor+** is a tutoring appointment booking system designed to improve the process of connecting students seeking academic assistance with available tutors. The system provides a centralized platform for organizing tutoring requests and appointment management, replacing informal coordination methods such as emails, sign-up sheets, and word-of-mouth communication.

<u>**Project Purpose:**</u>

The purpose of **CougarTutor+** is to create a more organized, efficient, and transparent process for managing tutoring appointment requests. The system provides a structured approach for students to request tutoring support and for tutoring activities to be coordinated through a centralized platform.

<u>**Project Focus**</u>

The project focuses on improving the tutoring appointment request process by providing a reliable system for submitting, managing, and tracking tutoring requests.

## II. Repository Structure

The repository is organized into the following sections to document the project development process, design artifacts, implementation files, testing, and AWS cloud deployment.

| Folder / File | Description |
|---|---|
| [AWS Deployment](./AWS%20Deployment) | Contains the AWS cloud deployment documentation, including the API contract ([API.md](./AWS%20Deployment/API.md)) that defines the POST and GET routes, request fields, validation messages, and DynamoDB table used by the application. |
| [Client Interface Development](./Client%20Interface%20Development) | Contains the CougarTutor+ frontend (HTML, CSS, and JavaScript) hosted on AWS Amplify, including the tutoring request form, the confirmation number display, and the Check Request Status section. |
| [Design & Planning](./Design%20%26%20Planning/) | Contains system design documents including workflow diagrams, state transition diagrams, data dictionary, architecture diagrams, and responsibility notes. |
| [In-Class Practice](./In-Class%20Practice) | Contains practice activities and exercises completed during class sessions. |
| [Milestone Documents](./Milestone%20Documents) | Contains project milestone deliverables, including requirements, user stories, business rules, and team documentation. |
| [Validation & Test Cases](./Validation%20%26%20Test%20Cases) | Contains the test case documents for form validation, backend testing, AWS deployment, and the final test matrix used to verify the application. |
| [backend](./backend) | Contains the backend business logic (`backend.js`) that validates each tutoring request and enforces the business rules; the local development server (`server.js`); and the automated tests for the rules (`test-backend.js`) and the HTTP API (`test-server.js`). |
| [package.json](./package.json) | Shortcuts for running the project locally: `npm start` (local server) and `npm test` (all automated tests). No packages need to be installed. |
| [index.js](./index.js) | The AWS Lambda handler. It receives requests from API Gateway, runs the validation in `backend/backend.js`, saves valid requests to DynamoDB with a confirmation number (POST), and retrieves saved requests by confirmation number (GET). |

**Live application:** [https://main.dz3mjcsko6gno.amplifyapp.com/](https://main.dz3mjcsko6gno.amplifyapp.com/)

**Architecture:** Frontend (AWS Amplify) → Amazon API Gateway → AWS Lambda → Backend business logic → Amazon DynamoDB → Response to frontend

### Running the project locally

Requires [Node.js](https://nodejs.org) 18 or later. No `npm install` is needed.

```bash
node backend/server.js        # or: npm start
```

Open **http://localhost:3000**. The local server serves the frontend and the same API routes as API Gateway (`POST /tutoring-requests`, `GET /tutoring-requests/{requestId}`). It runs the **same Lambda handler** (`index.js`) and the same business rules (`backend/backend.js`) that are deployed to AWS; the only difference is that DynamoDB is replaced by a local file, `backend/local-data.json` (ignored by Git).

| | Local development | Deployed on AWS |
|---|---|---|
| Frontend served by | `backend/server.js` | AWS Amplify |
| HTTP requests received by | Node `http` server (`backend/server.js`) | Amazon API Gateway |
| Request handling | `index.js` → `backend/backend.js` | `index.js` → `backend/backend.js` (AWS Lambda) |
| Storage | `backend/local-data.json` | Amazon DynamoDB (`TutoringRequests`) |

`app.js` picks the backend automatically: on `localhost` or `127.0.0.1` it calls the local server; on the Amplify site it calls API Gateway.

### Running the tests

```bash
npm test                      # runs both suites below
node backend/test-backend.js  # 21 unit tests of the validation and business rules
node backend/test-server.js   # 11 HTTP tests: starts the local server and sends real requests
```

### Deploying to AWS

- **Lambda:** ZIP `index.js` together with `backend/backend.js` (keep the `backend` folder) and upload it to the function (handler `index.handler`, environment variable `TABLE_NAME=TutoringRequests`).
- **Amplify:** ZIP the contents of `Client Interface Development`, with `CougarTutor.html` renamed to `index.html`, and deploy it without Git.

## III. Milestone Documents

- [01 - Business Problem + Scope](./Milestone%20Documents/01%20-%20Business%20Problem%20%2B%20Scope.docx)
- [02 - Stakeholders](./Milestone%20Documents/02%20-%20Stakeholders.docx)
- [03 - Main Transaction](./Milestone%20Documents/03%20-%20Main%20Transaction.docx)
- [04 - Functional Requirements](./Milestone%20Documents/04%20-%20Functional%20Requirements.docx)
- [05 - User Stories + Acceptance Criteria](./Milestone%20Documents/05%20-%20User%20Stories%20%2B%20Acceptance%20Criteria.docx)
- [06 - Business Rules](./Milestone%20Documents/06%20-%20Business%20Rules.docx)
- [07 - Team Charter](./Milestone%20Documents/07%20-%20Team%20Charter.docx)


## IV. Team Members

- Cordy Hoang
- Chloie Miclat
- Jessica Ngo
- Catherine Nguyen
- Tina Thay
