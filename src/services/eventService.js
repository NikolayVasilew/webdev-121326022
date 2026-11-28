const eventRepository = require('../data/eventRepository');

function listUpcomingEvents() {
  return eventRepository.getUpcomingEvents();
}

function getEventDetails(id) {
  return eventRepository.getEventById(id);
}

module.exports = {
  listUpcomingEvents,
  getEventDetails,
};
