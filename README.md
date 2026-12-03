# Smart Campus Room Availability Checker

A small React and TypeScript application for checking whether one fictional campus room is available for a requested start time and duration. Availability is deterministic and read-only: the app does not create bookings, require login, use a backend, or mutate the fixture data.

## Requirements

- Node.js 20 or newer and npm
- Git

## Run locally

Install dependencies:


Clone the repository:

```bash
git clone https://github.com/k1ay0ffx/Smart-Campus.git
cd Smart-Campus
```

```bash
npm install
```

Start the Vite development server:

```bash
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

Create a production build and preview it locally with:

```bash
npm run build
npm run preview
```

## Tests

Run the full test suite with:

```bash
npm test
```
To run the tests once (for CI or evidence logs): `npm test -- --run`

The suite covers the existing availability regression tests, the explanation adapter, the pure validation/calculation layers, and the eight cases in `SPEC.md`.

## Live demo

- Live demo: [TODO: add deployed demo URL]
- Deployment dashboard: [TODO: add deployment/project URL]

## Project structure

```text
src/
├── validation.ts             # Pure input validation layer
├── logic.ts                  # Pure availability calculation layer
├── availability.ts           # Existing checker/time compatibility utilities
├── data.ts                   # Read-only fictional rooms and bookings
├── AvailabilityChecker.tsx   # Form and availability result UI
├── ExplainAvailability.tsx   # Optional explanation UI
├── explain.ts                # Explanation adapter, validation and fallback
├── App.tsx                   # Page layout, room selection and filters
├── RoomCard.tsx              # Room list cards
├── index.css                 # Responsive styling
├── main.tsx                  # React entry point
└── *.test.ts                 # Regression and layer tests
```

The implementation is organized into three main layers:

1. **Validation:** `validateInput(startTime, durationMinutes, now)` checks the request and returns a reason code and message.
2. **Availability:** `checkAvailability(input, bookings, roomBlocked, now)` applies the deterministic validation, blocked-room and overlap rules without mutating bookings.
3. **UI:** React components read form values, call the pure functions, and render the decision and feedback.

`SPEC.md` is the shared, technology-neutral contract for this implementation and a future low-code implementation. It defines the user story, acceptance criteria, fixture data, reason codes, check order, overlap formula and test cases.

## Team workflow

1. Every change starts with a GitHub issue (problem, expected behavior, acceptance criteria).
2. Work in a feature branch, e.g. `fix/duration-feedback` or `test/duration-121`.
3. Commit messages reference the issue, e.g. `Improve duration validation message (#1)`.
4. Open a pull request into `main`, link the issue and attach test evidence.
5. Merge only after tests pass and a teammate approves. Authors never approve their own PRs.
6. Nobody pushes directly to `main`.

## Team

| Member | Role |
|---|---|
| Atamuratov Nursultan | Author: repository setup, fix, pull request |
| Dyussembaikyzy Azhar  | Reviewer: issues, tests, code review |

## Security and data notes

- The project contains fictional room and booking data only.
- No API keys or real LLM integration are included in client code.
- User-provided values are rendered through React text nodes rather than injected HTML.
- Existing booking fixtures are read-only and are not changed by availability checks.
