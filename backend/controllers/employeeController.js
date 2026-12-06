const Employee = require('../models/Employee');
const ApiError = require('../utils/ApiError');

async function ownedEmployee(req, id) {
  // Scope every read/write to the verified JWT owner, never a body/query user ID.
  const employee = await Employee.findOne({ _id: id, user: req.userId });
  if (employee) {
    return employee;
  }
  // Only existence is checked to distinguish the assignment's required 403 from 404.
  if (await Employee.exists({ _id: id })) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not own this employee');
  }
  throw new ApiError(404, 'EMPLOYEE_NOT_FOUND', 'Employee not found');
}

async function list(req, res) {
  const employees = await Employee.find({ user: req.userId }).sort({ created_at: 1, _id: 1 });
  res.json({ success: true, data: { employees } });
}

async function create(req, res) {
  const employee = new Employee({ ...req.validated.body, user: req.userId });
  await employee.save();
  req.log('employee_created', { requestId: req.requestId, status: 201 });
  res.status(201).json({ success: true, data: { employee } });
}

async function get(req, res) {
  const employee = await ownedEmployee(req, req.params.eid);
  res.json({ success: true, data: { employee } });
}

async function update(req, res) {
  const employee = await ownedEmployee(req, req.params.eid);
  const updated = await Employee.findOneAndUpdate(
    { _id: employee._id, user: req.userId },
    { $set: req.validated.body },
    { new: true, runValidators: true }
  );
  if (!updated) {
    throw new ApiError(404, 'EMPLOYEE_NOT_FOUND', 'Employee not found');
  }
  req.log('employee_updated', { requestId: req.requestId, status: 200 });
  res.json({ success: true, data: { employee: updated } });
}

async function remove(req, res) {
  const employee = await ownedEmployee(req, req.validated.query.eid);
  const result = await Employee.deleteOne({ _id: employee._id, user: req.userId });
  if (!result.deletedCount) {
    throw new ApiError(404, 'EMPLOYEE_NOT_FOUND', 'Employee not found');
  }
  req.log('employee_deleted', { requestId: req.requestId, status: 204 });
  res.status(204).end();
}

module.exports = { list, create, get, update, remove };
