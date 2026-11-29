
const bcrypt = require('bcryptjs');
const { openDatabase } = require('./database');

function seedDatabase(db) {
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(email) DO NOTHING
  `);

  const insertEvent = db.prepare(`
    INSERT INTO events (
      title,
      description,
      event_date,
      event_time,
      location,
      max_capacity,
      published
    )
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `);

  const findEvent = db.prepare(`
    SELECT 1 FROM events
    WHERE title = ? AND event_date = ?
  `);

  const seed = db.transaction(() => {
    insertUser.run(
      'Seeded Student',
      'student@example.com',
      bcrypt.hashSync('password123', 12),
      'user'
    );

    insertUser.run(
      'Seeded Administrator',
      'admin@example.com',
      bcrypt.hashSync('admin123', 12),
      'admin'
    );

    const events = [
      [
        'Winter Coding Meetup',
        'A collaborative evening for students to build projects and share coding ideas.',
        '2026-12-05',
        '18:00',
        'Engineering Building, Room 204',
        40
      ],
      [
        'Student Club Social',
        'Meet club members, learn about upcoming activities, and enjoy free refreshments.',
        '2026-12-12',
        '16:30',
        'University Student Center',
        30
      ],
      [
        'Project Showcase',
        'Students present completed projects and receive feedback from peers and mentors.',
        '2026-12-19',
        '17:00',
        'Innovation Lab',
        50
      ]
    ];

    for (const event of events) {
      const existing = findEvent.get(event[0], event[2]);

      if (!existing) {
        insertEvent.run(...event);
        console.log(`Added event: ${event[0]}`);
      } else {
        console.log(`Event already exists: ${event[0]}`);
      }
    }
  });

  seed();

  return true;
}

if (require.main === module) {
  const db = openDatabase();

  try {
    seedDatabase(db);
    console.log('Database initialized and seed data added.');
  } finally {
    db.close();
  }
}

module.exports = { seedDatabase };
