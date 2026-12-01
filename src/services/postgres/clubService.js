const clubRepository = require(
  '../../data/postgres/clubRepository'
);

async function listClubs() {
  const clubs = await clubRepository.findActiveClubs();

  return clubs.map(club => ({
    id: club.id,
    name: club.name,
    description: club.description,
    category: club.category,
  }));
}

module.exports = {
  listClubs,
};
