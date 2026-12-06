const Employee = require('../models/Employee');
const ApiError = require('../utils/ApiError');
const { savePicture, removePicture } = require('../utils/pictures');

async function ownedEmployee(req, id) {
  const employee = await Employee.findOne({ _id: id, user: req.userId });
  if (employee) return employee;
  if (await Employee.exists({ _id: id })) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not own this employee.');
  }
  throw new ApiError(404, 'EMPLOYEE_NOT_FOUND', 'Employee not found.');
}

async function list(req, res) {
  const employees = await Employee.find({ user: req.userId }).sort({ last_name: 1, first_name: 1, _id: 1 });
  res.json({ success: true, data: { employees } });
}

async function search(req, res) {
  const filter = { user: req.userId };
  for (const [field, value] of Object.entries(req.validated.query)) {
    const literal = value.replace(/[.*+?^\x24{}()|[\]\\]/g, '\\$&');
    filter[field] = new RegExp(literal, 'i');
  }
  const employees = await Employee.find(filter).sort({ last_name: 1, first_name: 1, _id: 1 });
  res.json({ success: true, data: { employees } });
}

async function create(req, res) {
  const picture = await savePicture(req.file);
  let employee;
  try {
    employee = await Employee.create({ ...req.validated.body, user: req.userId, profile_picture: picture });
  } catch (error) {
    await removePicture(picture, req);
    throw error;
  }
  req.log('employee_created', { requestId: req.requestId, status: 201 });
  res.status(201).json({ success: true, data: { employee } });
}

async function get(req, res) {
  const employee = await ownedEmployee(req, req.params.eid);
  res.json({ success: true, data: { employee } });
}

async function update(req, res) {
  const employee = await ownedEmployee(req, req.params.eid);
  const picture = await savePicture(req.file);
  const changes = { ...req.validated.body };
  if (picture) changes.profile_picture = picture;
  let previous;
  try {
    previous = await Employee.findOneAndUpdate(
      { _id: employee._id, user: req.userId }, { $set: changes }, { returnDocument: 'before', runValidators: true }
    );
    if (!previous) throw new ApiError(404, 'EMPLOYEE_NOT_FOUND', 'Employee not found.');
  } catch (error) {
    await removePicture(picture, req);
    throw error;
  }
  if (picture) await removePicture(previous.profile_picture, req);
  req.log('employee_updated', { requestId: req.requestId, status: 200 });
  res.json({ success: true, data: { employee: await ownedEmployee(req, employee._id) } });
}

async function remove(req, res) {
  const employee = await ownedEmployee(req, req.validated.query.eid);
  const removed = await Employee.findOneAndDelete({ _id: employee._id, user: req.userId });
  if (!removed) throw new ApiError(404, 'EMPLOYEE_NOT_FOUND', 'Employee not found.');
  await removePicture(removed.profile_picture, req);
  req.log('employee_deleted', { requestId: req.requestId, status: 204 });
  res.status(204).end();
}

module.exports = { list, search, create, get, update, remove };
