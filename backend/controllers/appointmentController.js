const mongoose = require('mongoose');
const Doctor = require('../models/Doctor');
const { Appointment } = require('../models/Appointment');
const appointmentEvents = require('../events/appointmentEvents');

const NEXT_STATUS_MAP = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

/**
 * Computes appointment fee on the server:
 * 100% of doctor's consultationFee for in-person, 80% (rounded) for video.
 */
function calculateFee(consultationFee, visitType) {
  if (visitType === 'video') {
    return Math.round(consultationFee * 0.8);
  }
  return consultationFee;
}

/**
 * Generates a unique appointment number such as MS1733645000123456.
 */
function generateAppointmentNo() {
  const randomDigits = Math.floor(100 + Math.random() * 900);
  return `MS${Date.now()}${randomDigits}`;
}

/**
 * POST /api/v1/appointments
 * Books an appointment after middleware validation, checking doctor availability and slot clash.
 */
async function bookAppointment(req, res, next) {
  try {
    const { doctorId, timeSlot } = req.body;
    const normalizedDate = req.normalizedDate;
    const visitType = req.resolvedVisitType;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor does not exist or is currently unavailable.',
      });
    }

    const existingBooking = await Appointment.findOne({
      doctorId,
      date: normalizedDate,
      timeSlot,
      status: { $ne: 'cancelled' },
    });

    if (existingBooking) {
      return res.status(409).json({
        success: false,
        message: 'This time slot is already booked for the selected doctor.',
      });
    }

    const fee = calculateFee(doctor.consultationFee, visitType);
    const appointmentNo = generateAppointmentNo();

    const appointment = await Appointment.create({
      appointmentNo,
      patientId: req.user.id,
      doctorId,
      date: normalizedDate,
      timeSlot,
      visitType,
      fee,
      status: 'booked',
    });

    const populated = await Appointment.findById(appointment._id).populate(
      'doctorId',
      'name specialization'
    );

    // Emit async reminder event without blocking the 201 response
    appointmentEvents.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: normalizedDate,
      timeSlot,
    });

    return res.status(201).json({
      success: true,
      message: 'Appointment booked successfully.',
      appointmentNo: appointment.appointmentNo,
      appointment: populated,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/v1/appointments/my
 * Lists the logged-in patient's appointments sorted by newest date first.
 */
async function getMyAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      count: appointments.length,
      appointments,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/v1/appointments
 * Lists all clinic appointments for the Doctor Panel.
 */
async function getAllAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find()
      .sort({ date: -1, timeSlot: 1 })
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name phone email');

    return res.status(200).json({
      success: true,
      count: appointments.length,
      appointments,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/v1/appointments/:id/cancel
 * Cancels an appointment if owned by the requester and currently in 'booked' status.
 */
async function cancelAppointment(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID.',
      });
    }

    const appointment = await Appointment.findById(id).populate(
      'doctorId',
      'name specialization'
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments.',
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: 'Only appointments with status "booked" can be cancelled.',
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully.',
      appointment,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/v1/appointments/:id/status
 * Advances appointment status strictly forward:
 * booked -> checked-in -> in-consultation -> completed.
 */
async function updateAppointmentStatus(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID.',
      });
    }

    const appointment = await Appointment.findById(id)
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name phone email');

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    const expectedNext = NEXT_STATUS_MAP[appointment.status];
    if (!expectedNext) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition appointment from "${appointment.status}".`,
      });
    }

    const requestedStatus = req.body?.status;
    if (requestedStatus && requestedStatus !== expectedNext) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from "${appointment.status}" to "${requestedStatus}". Next allowed status is "${expectedNext}".`,
      });
    }

    appointment.status = expectedNext;
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: `Appointment status updated to "${appointment.status}".`,
      appointment,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  bookAppointment,
  getMyAppointments,
  getAllAppointments,
  cancelAppointment,
  updateAppointmentStatus,
};
