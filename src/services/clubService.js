const clubRepository = require(
  '../data/clubRepository'
);

function listClubs() {
  return clubRepository
    .findActiveClubs()
    .map(club => ({
      id: club.id,
      name: club.name,
      description: club.description,
      category: club.category,
    }));
}

module.exports = {
  listClubs,
};