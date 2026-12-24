// How the teacher grades, shared by the API, the teacher's panel and the student's page.
import { LESSONS } from './course.js';

export const TEACHER = 'Malika Zafarova';
/** Each gets 1 to 5 stars. */
export const CRITERIA = ['pronunciation', 'intonation', 'fluency'];
/** The average, in percent, that the teacher's certificate needs. */
export const PASS = 70;

const starsOf = (grade) => CRITERIA.reduce((sum, name) => sum + grade[name], 0);
const share = (stars, grades) => (stars * 100) / (grades * CRITERIA.length * 5);

export const percentOf = (grade) => Math.round(share(starsOf(grade), 1));

/**
 * Where a student stands. `attempts` are theirs, oldest first. In every lesson the newest graded attempt counts;
 * a lesson is `waiting` when it has a newer recording without a grade.
 */
export const standingOf = (attempts, approvedAt = null) => {
  const lessons = LESSONS.map((_, i) => {
    const mine = attempts.filter((a) => a.lessonId === i + 1);
    return { attempts: mine, graded: mine.findLast((a) => a.grade) ?? null, waiting: mine.length > 0 && !mine.at(-1).grade };
  });
  const grades = lessons.flatMap(({ graded }) => (graded ? [graded.grade] : []));
  const done = lessons.filter((l) => l.attempts.length).length;
  const exact = grades.length ? share(grades.reduce((sum, g) => sum + starsOf(g), 0), grades.length) : null;
  const passed = grades.length === LESSONS.length && exact >= PASS;
  const status = approvedAt ? 'approved'
    : done < LESSONS.length ? 'learning'
      : passed ? 'ready'
        : lessons.some((l) => l.waiting) ? 'waiting' : 'below';
  return { lessons, done, graded: grades.length, average: exact === null ? null : Math.round(exact), passed, status };
};
