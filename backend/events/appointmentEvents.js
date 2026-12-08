const EventEmitter = require('events');

/**
 * Custom EventEmitter for MediSlot appointment lifecycle events.
 */
class AppointmentEventEmitter extends EventEmitter {}

const appointmentEvents = new AppointmentEventEmitter();

module.exports = appointmentEvents;
