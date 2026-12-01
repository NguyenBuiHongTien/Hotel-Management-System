const asyncHandler = require('express-async-handler');
const mongoose = require('mongoose');
const Maintenance = require('../models/maintenanceModel');
const Room = require('../models/roomModel');

/**
 * @desc    Report a maintenance issue
 * @route   POST /api/maintenance/issues
 * @access  Private (Housekeeping, Receptionist, Manager)
 */
const reportMaintenanceIssue = asyncHandler(async (req, res, next) => {
  const { roomId, description, priority } = req.body;

  if (!roomId) {
    res.status(400);
    throw new Error('roomId is required');
  }
  const newRequest = await mongoose.connection.transaction(async (session) => {
    const room = await Room.findByIdAndUpdate(
      roomId, { $inc: { bookingVersion: 1 } }, { session }
    );
    if (!room) {
      res.status(404);
      throw new Error('Room not found');
    }

    const [request] = await Maintenance.create([{
      room: roomId,
      issueDescription: description,
      priority,
      reportedBy: req.user._id,
    }], { session });

    if (room.status !== 'occupied') {
      await Room.updateOne({ _id: roomId }, { $set: { status: 'maintenance' } }, { session });
    }
    return request;
  });

  res.status(201).json(newRequest);
});

/**
 * @desc    List maintenance requests
 * @route   GET /api/maintenance/requests
 * @access  Private (Maintenance, Manager)
 */
const getAllMaintenanceRequests = asyncHandler(async (req, res, next) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.roomId) filter.room = req.query.roomId;
  if (req.query.assignedToUserId) filter.assignedTo = req.query.assignedToUserId;

  const requests = await Maintenance.find(filter)
    .populate('room', 'roomNumber floor status')
    .populate('reportedBy', 'name')
    .populate('assignedTo', 'name')
    .sort('-createdAt');

  res.status(200).json(requests);
});

/**
 * @desc    Get maintenance request by ID
 * @route   GET /api/maintenance/requests/:requestId
 * @access  Private (Maintenance, Manager)
 */
const getMaintenanceRequestById = asyncHandler(async (req, res, next) => {
  const request = await Maintenance.findById(req.params.requestId);
  if (!request) {
    res.status(404);
    throw new Error('Maintenance request not found');
  }
  res.json(request);
});

/**
 * @desc    Update maintenance request (assign, status)
 * @route   PUT /api/maintenance/:requestId
 * @access  Private (Maintenance, Manager)
 */
const updateMaintenanceRequest = asyncHandler(async (req, res, next) => {
  const { status, assignedTo } = req.body;

  if (status !== 'in_progress' || !assignedTo) {
    res.status(400);
    throw new Error('Assign a reported request to start maintenance');
  }
  const request = await mongoose.connection.transaction(async (session) => {
    const task = await Maintenance.findById(req.params.requestId).session(session);
    if (!task) {
      res.status(404);
      throw new Error('Maintenance request not found');
    }
    const roomId = task.room?._id;
    const room = await Room.findOneAndUpdate(
      { _id: roomId, status: { $ne: 'occupied' } },
      { $set: { status: 'maintenance' }, $inc: { bookingVersion: 1 } },
      { session }
    );
    if (!room || task.status !== 'reported') {
      res.status(409);
      throw new Error('Only a reported request for an unoccupied room can be started');
    }
    task.status = 'in_progress';
    task.assignedTo = assignedTo;
    return task.save({ session });
  });
  res.status(200).json(request);
});

/**
 * @desc    Complete maintenance task
 * @route   PUT /api/maintenance/:requestId/complete
 * @access  Private (Maintenance, Manager)
 */
const completeMaintenanceTask = asyncHandler(async (req, res, next) => {
  const request = await mongoose.connection.transaction(async (session) => {
    const task = await Maintenance.findById(req.params.requestId).session(session);
    if (!task) {
      res.status(404);
      throw new Error('Maintenance request not found');
    }
    if (task.status === 'completed') return task;

    const roomId = task.room?._id;
    const room = await Room.findOneAndUpdate(
      { _id: roomId, status: { $ne: 'occupied' } },
      { $set: { status: 'maintenance' }, $inc: { bookingVersion: 1 } },
      { session }
    );
    if (!room || task.status !== 'in_progress') {
      res.status(409);
      throw new Error('Only an in-progress request for an unoccupied room can be completed');
    }

    task.status = 'completed';
    task.completedAt = Date.now();
    await task.save({ session });

    const otherOpenTasks = await Maintenance.exists({
      room: roomId, status: { $in: ['reported', 'in_progress'] },
    }).session(session);
    if (!otherOpenTasks) {
      await Room.updateOne({ _id: roomId }, { $set: { status: 'dirty' } }, { session });
    }
    return task;
  });

  res.status(200).json(request);
});

module.exports = {
  reportMaintenanceIssue,
  getAllMaintenanceRequests,
  getMaintenanceRequestById,
  updateMaintenanceRequest,
  completeMaintenanceTask,
};
