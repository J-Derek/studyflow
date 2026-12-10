import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/cloud', () => ({
  syncAssignmentToFirestore: vi.fn(() => Promise.resolve()),
  deleteAssignmentFromFirestore: vi.fn(() => Promise.resolve()),
  syncSessionToFirestore: vi.fn(() => Promise.resolve()),
  deleteSessionFromFirestore: vi.fn(() => Promise.resolve()),
  syncGradeToFirestore: vi.fn(() => Promise.resolve()),
  deleteGradeFromFirestore: vi.fn(() => Promise.resolve()),
  syncNoteToFirestore: vi.fn(() => Promise.resolve()),
  deleteNoteFromFirestore: vi.fn(() => Promise.resolve()),
  syncDraftToFirestore: vi.fn(() => Promise.resolve()),
  deleteDraftFromFirestore: vi.fn(() => Promise.resolve()),
  syncProfileToFirestore: vi.fn(() => Promise.resolve()),
  pushTimerState: vi.fn(() => Promise.resolve()),
  completeFocusSession: vi.fn(() => Promise.resolve()),
  findCourseShare: vi.fn(() => Promise.resolve(null)),
  stopSharingCourse: vi.fn(() => Promise.resolve()),
  findNoteShare: vi.fn(() => Promise.resolve(null)),
  stopSharingNote: vi.fn(() => Promise.resolve())
}));

import { useStudyFlowStore } from './studyFlowStore';

describe('renameCourse', () => {
  beforeEach(() => {
    useStudyFlowStore.setState({
      userId: null,
      grades: [],
      assignments: [],
      sessions: [],
      notes: []
    });
  });

  it('updates courseCode, courseName, credits and cascades to linked assignments, sessions, and notes', () => {
    const s = useStudyFlowStore.getState();
    s.addCourseGrade({
      courseCode: 'ACS 211',
      courseName: 'Systems',
      credits: 3,
      targetLetter: 'A',
      color: '#4F46E5',
      assessments: []
    });
    const courseId = useStudyFlowStore.getState().grades[0]!.id;

    s.addAssignment({ title: 'CAT 1', course: 'ACS 211', dueDate: '2026-12-20', priority: 'high', status: 'pending', progress: 0 });
    s.addSession({ title: 'Lecture', course: 'ACS211', dayOfWeek: 1, startTime: '09:00', endTime: '11:00', type: 'lecture' });
    s.addNote({ title: 'Week 1', body: 'Notes', course: 'ACS 211', pinned: false });
    s.addNote({ title: 'Unrelated', body: 'Other', course: 'MAT 101', pinned: false });

    useStudyFlowStore.getState().renameCourse(courseId, { courseCode: 'CSC 211', courseName: 'Systems Analysis', credits: 4 });

    const next = useStudyFlowStore.getState();
    expect(next.grades[0]).toMatchObject({ courseCode: 'CSC 211', courseName: 'Systems Analysis', credits: 4 });
    expect(next.assignments[0]!.course).toBe('CSC 211');
    expect(next.sessions[0]!.course).toBe('CSC 211');
    expect(next.notes.find((n) => n.title === 'Week 1')!.course).toBe('CSC 211');
    expect(next.notes.find((n) => n.title === 'Unrelated')!.course).toBe('MAT 101');
  });
});
