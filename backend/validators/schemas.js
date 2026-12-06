const { z } = require('zod');
const email = z.string().trim().max(254).email().toLowerCase();
const text = z.string().trim().min(1).max(100).refine(value => !/[\u0000-\u001f\u007f]/.test(value), 'Control characters are not allowed');
const username = z.string().trim().toLowerCase().min(3).max(30).regex(/^[a-z0-9_-]+$/);
const password = z.string().min(8).max(72)
  .refine(value => Buffer.byteLength(value, 'utf8') <= 72, 'Password must not exceed 72 UTF-8 bytes')
  .refine(value => /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value), 'Password needs uppercase, lowercase and a number');

const signup = z.strictObject({ username, email, password });
const login = z.strictObject({
  username: username.optional(),
  email: email.optional(),
  password: z.string().min(1).max(72).refine(value => Buffer.byteLength(value, 'utf8') <= 72)
}).refine(value => Boolean(value.username) !== Boolean(value.email), 'Provide exactly one of username or email');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine(value => {
    const parsed = new Date(value + 'T00:00:00.000Z');
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Date must be a real calendar date');
const employee = z.strictObject({
  first_name: text,
  last_name: text,
  email,
  position: text,
  salary: z.number().finite().min(0.01).max(1000000000),
  date_of_joining: date,
  department: text
});
const employeeId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Employee ID must be a 24-character hexadecimal ObjectId');
const idParams = z.strictObject({ eid: employeeId });
const emptyQuery = z.strictObject({});
const deleteQuery = z.strictObject({ eid: employeeId });
const search = z.strictObject({ department: text.optional(), position: text.optional() })
  .refine(query => Boolean(query.department || query.position), "Enter a department or position.");
module.exports = { search, signup, login, employee, employeeId, idParams, emptyQuery, deleteQuery };
