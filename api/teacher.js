import { db } from '../server/db.js';
import { handleTeacherRequest } from '../server/teacherApi.js';

export const POST = (request) => handleTeacherRequest({ db, password: process.env.TEACHER_PASSWORD }, request);
