# AGENTS.md

## Project
Smart Campus room availability checker. One room is checked at a time,
fictional fixture data, fixed current time (10:00 AM). Availability decision only.

## Constraints
Preserve the current behavior of checkAvailability:
- reject invalid/NaN input
- reject times outside the same day
- reject start >= end
- reject requests in the past
- reject duration > 120 minutes
- reject overlaps with existing bookings (touching only at endpoints is allowed)
- reject blocked rooms
Do not mutate booking fixtures. Keep responsive desktop/mobile UI feedback.
No backend, login, database or booking creation.

## Engineering rules
Prefer pure functions and minimal changes. Use at most 2 justified patterns.
Do not introduce Singleton, Factory or class hierarchies without a concrete need.
Do not change UI layout, fixture data or acceptance behavior.

## Verification
No test runner exists yet: you may add Vitest as a devDependency and a
"test" script, nothing else. Add focused regression tests and never weaken
or delete existing assertions.
Report changed files, rationale and exact test output.