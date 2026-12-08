const appointmentEvents = require('../events/appointmentEvents');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Simulates sending an asynchronous SMS reminder without blocking the HTTP response.
 */
async function handleAppointmentBooked(payload) {
  try {
    const { appointmentNo, doctorName, date, timeSlot } = payload;
    const formattedDate =
      date instanceof Date ? date.toISOString().slice(0, 10) : String(date);

    console.log(
      `[REMINDER] start | ${new Date().toISOString()} | ${appointmentNo} | ${doctorName} | ${formattedDate} ${timeSlot}`
    );

    await delay(2000);

    console.log(
      `[REMINDER] done  | ${new Date().toISOString()} | ${appointmentNo} | SMS reminder sent`
    );
  } catch (error) {
    console.error(
      `[REMINDER] error | ${new Date().toISOString()} | ${error.message}`
    );
  }
}

appointmentEvents.on('appointment-booked', handleAppointmentBooked);

appointmentEvents.on('error', (error) => {
  console.error(`[REMINDER] emitter error | ${error.message}`);
});

module.exports = {
  handleAppointmentBooked,
};
