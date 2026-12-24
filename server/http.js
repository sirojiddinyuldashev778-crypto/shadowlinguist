import { createHash } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class RequestError extends Error {
  /** `code` lets the page tell apart answers that share a status; `details` are sent along with it. */
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const sha256 = (value) => createHash('sha256').update(value).digest('hex');

export const text = (value, name, max) => {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (!clean || clean.length > max || clean.includes('\0')) throw new RequestError(400, `Invalid ${name}`);
  return clean;
};

export const oneOf = (value, name, allowed) => {
  if (!allowed.includes(value)) throw new RequestError(400, `Invalid ${name}`);
  return value;
};

export const uuid = (value, name) => {
  if (typeof value !== 'string' || !UUID.test(value)) throw new RequestError(400, `Invalid ${name}`);
  return value.toLowerCase();
};

export const integer = (value, name, min, max) => {
  if (!Number.isInteger(value) || value < min || value > max) throw new RequestError(400, `Invalid ${name}`);
  return value;
};

/** A JSON part called `details` and one file. */
export const readMultipart = async (request, fileName) => {
  try {
    const form = await request.formData();
    return { details: JSON.parse(form.get('details')) ?? {}, file: form.get(fileName) };
  } catch {
    throw new RequestError(400, 'Invalid form');
  }
};

export const readJson = async (request) => {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') throw new RequestError(400, 'Invalid JSON');
  return body;
};

/** Runs a route and turns its result, or its error, into a response. */
export const answer = async (route) => {
  try {
    const result = await route();
    return result instanceof Response ? result : Response.json(result);
  } catch (error) {
    if (error instanceof RequestError) {
      return Response.json({ ...error.details, error: error.message, code: error.code }, { status: error.status });
    }
    console.error('API failed:', error);
    return Response.json({ error: 'Something went wrong' }, { status: 500 });
  }
};
