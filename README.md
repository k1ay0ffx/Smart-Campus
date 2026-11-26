# Smart Campus Room Availability Checker

A small React and TypeScript application for checking whether one fictional campus room is available for a requested start time and duration. Availability is deterministic and read-only: the app does not create bookings, require login, use a backend, or mutate the fixture data.

## Run locally

Install dependencies:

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

## Security and data notes

- The project contains fictional room and booking data only.
- No API keys or real LLM integration are included in client code.
- User-provided values are rendered through React text nodes rather than injected HTML.
- Existing booking fixtures are read-only and are not changed by availability checks.
