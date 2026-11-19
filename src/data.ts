export interface Booking {
  id: string;
  start: number;
  end: number;
  bookedBy: string;
}

export interface Room {
  id: string;
  name: string;
  building: string;
  floor: number;
  capacity: number;
  type: string;
  blocked: boolean;
  bookings: Booking[];
}

export const rooms: Room[] = [
  {
    id: '1', name: 'A-101', building: 'Engineering Block', floor: 1, capacity: 120, type: 'Lecture Hall', blocked: false,
    bookings: [
      { id: 'b1', start: 540, end: 600, bookedBy: 'Dr. Smith' },
      { id: 'b2', start: 780, end: 870, bookedBy: 'Eng Dept' },
    ],
  },
  {
    id: '2', name: 'A-102', building: 'Engineering Block', floor: 1, capacity: 80, type: 'Lecture Hall', blocked: false,
    bookings: [
      { id: 'b3', start: 600, end: 720, bookedBy: 'Prof. Lee' },
    ],
  },
  {
    id: '3', name: 'A-205', building: 'Engineering Block', floor: 2, capacity: 40, type: 'Lab', blocked: true,
    bookings: [],
  },
  {
    id: '4', name: 'B-110', building: 'Science Block', floor: 1, capacity: 60, type: 'Seminar Room', blocked: false,
    bookings: [
      { id: 'b4', start: 870, end: 930, bookedBy: 'Chemistry Club' },
    ],
  },
  {
    id: '5', name: 'B-201', building: 'Science Block', floor: 2, capacity: 30, type: 'Lab', blocked: false,
    bookings: [
      { id: 'b5', start: 510, end: 570, bookedBy: 'Lab Session A' },
      { id: 'b6', start: 960, end: 1020, bookedBy: 'Lab Session B' },
    ],
  },
  {
    id: '6', name: 'B-310', building: 'Science Block', floor: 3, capacity: 200, type: 'Auditorium', blocked: false,
    bookings: [
      { id: 'b7', start: 720, end: 840, bookedBy: 'Guest Lecture' },
    ],
  },
  {
    id: '7', name: 'C-001', building: 'Library', floor: 0, capacity: 8, type: 'Study Room', blocked: false,
    bookings: [],
  },
  {
    id: '8', name: 'C-002', building: 'Library', floor: 0, capacity: 10, type: 'Study Room', blocked: false,
    bookings: [
      { id: 'b8', start: 840, end: 900, bookedBy: 'Study Group' },
    ],
  },
  {
    id: '9', name: 'D-101', building: 'Business Block', floor: 1, capacity: 90, type: 'Lecture Hall', blocked: false,
    bookings: [
      { id: 'b9', start: 630, end: 750, bookedBy: 'MBA Seminar' },
    ],
  },
  {
    id: '10', name: 'D-105', building: 'Business Block', floor: 1, capacity: 35, type: 'Seminar Room', blocked: true,
    bookings: [],
  },
  {
    id: '11', name: 'E-AUD', building: 'Arts Center', floor: 1, capacity: 300, type: 'Auditorium', blocked: false,
    bookings: [
      { id: 'b10', start: 900, end: 1080, bookedBy: 'Rehearsal' },
    ],
  },
  {
    id: '12', name: 'E-102', building: 'Arts Center', floor: 1, capacity: 25, type: 'Seminar Room', blocked: false,
    bookings: [],
  },
];
