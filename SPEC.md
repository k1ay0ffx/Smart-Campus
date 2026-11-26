# Smart Campus Room Availability Checker — Shared Specification

## Scope and reference assumptions

This is a technology-neutral specification for checking one room at a time. It describes availability only; a check must not create, edit, or persist bookings. The reference current time is fixed at 600 minutes after midnight (10:00 AM). A start time must be strictly later than this reference time. Times are represented as minutes after midnight; human-readable times are included in examples for clarity.

## Assumptions

- The fixed reference moment is **2026-11-26 at 10:00 AM**.
- A start date before 2026-11-26 is in the past, even if its clock time is later than 10:00 AM.
- A start date after 2026-11-26 is in the future, even if its clock time is earlier than 10:00 AM.
- The fictional bookings are a recurring daily schedule. Therefore, future-date requests compare against the same booking intervals by time of day.

## User story

> As a student, I want to choose a start time and duration so that I can find out whether the room is available.

## Acceptance criteria

- **AC1 — Future start:** The start time must be in the future. A start time equal to or earlier than 600 minutes (10:00 AM) is invalid.
- **AC2 — Duration:** `durationMinutes` must be greater than 0 and less than or equal to 120.
- **AC3 — Overlap:** A request that overlaps an existing booking is **Unavailable**.
- **AC4 — Blocked room:** A blocked room is **Unavailable**, regardless of its booking list.
- **AC5 — Clear, read-only decision:** Display a clear availability decision and message without changing existing bookings.
- **AC6 — Invalid input feedback:** Invalid input receives understandable feedback.

## Inputs

- `startTime`: start time in minutes after midnight. It must be a valid same-day time.
- `durationMinutes`: requested duration in minutes.
- `roomBlocked`: boolean indicating whether the selected room is blocked.
- `bookings`: read-only list of existing bookings. Each booking contains `id`, `start`, `end`, and `bookedBy`; `start` and `end` are minutes after midnight. The `bookedBy` value is fixture data and must not be invented or changed.

### Canonical fictional booking fixtures

The following are the existing project fixtures. Rooms not listed as having bookings have an empty booking list. Blocked rooms are identified in the room table.

| Room | Blocked | Booking ID | Start | End | Booked by |
|---|---:|---|---:|---:|---|
| A-101 | false | b1 | 540 (9:00 AM) | 600 (10:00 AM) | Dr. Smith |
| A-101 | false | b2 | 780 (1:00 PM) | 870 (2:30 PM) | Eng Dept |
| A-102 | false | b3 | 600 (10:00 AM) | 720 (12:00 PM) | Prof. Lee |
| A-205 | true | — | — | — | — |
| B-110 | false | b4 | 870 (2:30 PM) | 930 (3:30 PM) | Chemistry Club |
| B-201 | false | b5 | 510 (8:30 AM) | 570 (9:30 AM) | Lab Session A |
| B-201 | false | b6 | 960 (4:00 PM) | 1020 (5:00 PM) | Lab Session B |
| B-310 | false | b7 | 720 (12:00 PM) | 840 (2:00 PM) | Guest Lecture |
| C-001 | false | — | — | — | — |
| C-002 | false | b8 | 840 (2:00 PM) | 900 (3:00 PM) | Study Group |
| D-101 | false | b9 | 630 (10:30 AM) | 750 (12:30 PM) | MBA Seminar |
| D-105 | true | — | — | — | — |
| E-AUD | false | b10 | 900 (3:00 PM) | 1080 (6:00 PM) | Rehearsal |
| E-102 | false | — | — | — | — |

## Outputs

Every check returns:

- `available`: boolean.
- `reasonCode`: one of `OK`, `PAST_START`, `INVALID_DURATION`, `ROOM_BLOCKED`, or `OVERLAP`.
- `message`: a clear, understandable message explaining the result.

`available` is `true` only with `reasonCode: OK`. All other reason codes produce `available: false`. The message must describe the selected room and requested interval without changing the decision or inventing booking details.

## Decision algorithm and check order

Calculate `newEnd = startTime + durationMinutes`, then evaluate in this order:

1. **Validation — start time:** reject a missing, malformed, non-numeric, or non-future `startTime` with `reasonCode: PAST_START` when it is not in the future.
2. **Validation — duration:** reject `durationMinutes <= 0` or `durationMinutes > 120` with `reasonCode: INVALID_DURATION`.
3. **Blocked room:** if `roomBlocked` is true, return `available: false` and `reasonCode: ROOM_BLOCKED`.
4. **Overlap:** compare the requested interval with each booking. If any booking overlaps, return `available: false` and `reasonCode: OVERLAP`.
5. If no rule rejects the request, return `available: true`, `reasonCode: OK`, and an understandable success message.

Validation must occur before blocked-room and overlap checks. The booking list is read-only; checking availability must not mutate it.

## Overlap definition

A new interval overlaps an existing booking when:

```text
newStart < existingEnd && newEnd > existingStart
```

Adjacent intervals do **not** overlap. In particular, `newEnd == existingStart` and `newStart == existingEnd` are allowed.

## Test cases

The reference current time for all cases is 2026-11-26 10:00 AM (600 minutes at the reference date).

| ID | Concrete input | Expected result | Reason |
|---|---|---|---|
| T1 | Room C-001; `startTime=610` (10:10 AM); `durationMinutes=60`; `roomBlocked=false`; `bookings=[]` | Available (`available=true`, `reasonCode=OK`) | The interval 610–670 is in the future, within the duration limit, and has no overlap. |
| T2 | Room A-101; `startTime=800` (1:20 PM); `durationMinutes=40`; `roomBlocked=false`; bookings include `b2: 780–870` | Unavailable (`available=false`, `reasonCode=OVERLAP`) | The requested interval 800–840 overlaps booking `b2`. |
| T3 | Room A-205; `startTime=610` (10:10 AM); `durationMinutes=60`; `roomBlocked=true`; `bookings=[]` | Unavailable (`available=false`, `reasonCode=ROOM_BLOCKED`) | The room is blocked. |
| T4 | Room C-001; `startTime=610` (10:10 AM); `durationMinutes=0`; `roomBlocked=false`; `bookings=[]` | Validation error (`available=false`, `reasonCode=INVALID_DURATION`) | Duration must be greater than zero. |
| T5 | Room C-001; `startTime=610` (10:10 AM); `durationMinutes=121`; `roomBlocked=false`; `bookings=[]` | Validation error (`available=false`, `reasonCode=INVALID_DURATION`) | Duration exceeds the 120-minute maximum. |
| T6 | Room C-001; `startTime=580` (9:40 AM); `durationMinutes=60`; `roomBlocked=false`; `bookings=[]` | Validation error (`available=false`, `reasonCode=PAST_START`) | The start is before the reference current time of 600. |
| T7 | Room A-101; `startTime=720` (12:00 PM); `durationMinutes=60`; `roomBlocked=false`; bookings include `b2: 780–870` | Available (`available=true`, `reasonCode=OK`) | The requested interval ends at 780, exactly when `b2` starts; adjacent intervals do not overlap. |
| T8 | Room A-101; `startTime=610` (10:10 AM); `durationMinutes=60`; `roomBlocked=false`; bookings are exactly `b1: 540–600` and `b2: 780–870` | Available (`available=true`, `reasonCode=OK`) and bookings unchanged | The check may read the bookings but must leave both booking records and the list unchanged. |

## Message requirements

Messages must be plain, understandable feedback. They may identify the selected room, requested interval, and applicable reason, but must not invent booking IDs, names, times, or policies. A message is not allowed to override `available` or `reasonCode`.
