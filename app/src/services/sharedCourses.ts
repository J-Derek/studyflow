import { collection, doc, getDoc, getDocs, limit, query, serverTimestamp, Timestamp, where, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { COURSE_PARTS, type SharedCourseData } from '../utils/shareCourse';
import { isShareId, newShareId } from '../utils/shareNote';

/**
 * A course shared by link: a read-only snapshot at sharedCourses/{id} (only the parts the student ticked) and the same owner marker
 * as a shared note, users/{uid}/shares/{id}, naming the course. The snapshot never holds the uid or email.
 */

export interface SharedCourse extends SharedCourseData {
  id: string;
  sharedAt: string; // ISO
}

/** Publishes the snapshot and returns its new link id. */
export async function shareCourse(uid: string, courseId: string, data: SharedCourseData): Promise<string> {
  const id = newShareId();
  const batch = writeBatch(db);
  batch.set(doc(db, 'sharedCourses', id), { ...data, sharedAt: serverTimestamp(), updatedAt: serverTimestamp() });
  batch.set(doc(db, 'users', uid, 'shares', id), { id, courseId, sharedAt: serverTimestamp() });
  await batch.commit();
  return id;
}

/** Replaces the snapshot with the course as it is now and the parts ticked now (same link). sharedAt is kept. */
export async function updateSharedCourse(shareId: string, data: SharedCourseData): Promise<void> {
  const ref = doc(db, 'sharedCourses', shareId);
  const old = await getDoc(ref);
  const batch = writeBatch(db);
  // A full set (not a merge), so a part that was unticked is really gone from the copy.
  batch.set(ref, { ...data, sharedAt: old.data()?.sharedAt ?? serverTimestamp(), updatedAt: serverTimestamp() });
  await batch.commit();
}

/** The link this student already has for the course, if any. */
export async function findCourseShare(uid: string, courseId: string): Promise<string | null> {
  const snap = await getDocs(query(collection(db, 'users', uid, 'shares'), where('courseId', '==', courseId), limit(1)));
  return snap.empty ? null : snap.docs[0]!.id;
}

/** Deletes the snapshot and its marker: the link stops working at once. */
export async function stopSharingCourse(uid: string, shareId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'sharedCourses', shareId));
  batch.delete(doc(db, 'users', uid, 'shares', shareId));
  await batch.commit();
}

/** Reads a shared course for the public page. null when the link was stopped, never existed, or is malformed. */
export async function fetchSharedCourse(shareId: string): Promise<SharedCourse | null> {
  if (!isShareId(shareId)) return null;
  const snap = await getDoc(doc(db, 'sharedCourses', shareId));
  if (!snap.exists()) return null;
  const d = snap.data();
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const list = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : undefined);
  return {
    id: shareId,
    code: str(d.code) || 'Course',
    name: str(d.name),
    parts: (Array.isArray(d.parts) ? d.parts : []).filter((p: unknown): p is SharedCourseData['parts'][number] => COURSE_PARTS.includes(p as never)),
    sharedAt: d.sharedAt instanceof Timestamp ? d.sharedAt.toDate().toISOString() : '',
    ...(str(d.sharedBy) ? { sharedBy: str(d.sharedBy) } : {}),
    notes: list(d.notes),
    deadlines: list(d.deadlines),
    classes: list(d.classes),
    grades: d.grades && typeof d.grades === 'object' ? d.grades : undefined
  };
}
