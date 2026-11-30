require('dotenv').config();

const bcrypt = require('bcryptjs');
const { openDatabase } = require('./database');

// Seed demonstration student clubs.

function seedClubs(db) {
  const clubs = [
    {
      name: 'Programming Club',
      description:
        'Demonstration club for software development.',
      category: 'Technology',
    },
    {
      name: 'Robotics Club',
      description:
        'Demonstration club for robotics projects.',
      category: 'Engineering',
    },
    {
      name: 'Artificial Intelligence Club',
      description:
        'Demonstration club for AI and machine learning.',
      category: 'Technology',
    },
    {
      name: 'Photography Club',
      description:
        'Demonstration club for photography.',
      category: 'Arts',
    },
    {
      name: 'Cybersecurity Club',
      description:
        'Demonstration club for information security.',
      category: 'Technology',
    },
  ];

  const insertClub = db.prepare(`
    INSERT INTO clubs (
      name,
      description,
      category,
      active
    )
    VALUES (?, ?, ?, 1)
    ON CONFLICT(name) DO NOTHING
  `);

  const transaction = db.transaction(() => {
    for (const club of clubs) {
      insertClub.run(
        club.name,
        club.description,
        club.category
      );
    }
  });

  transaction();

  console.log(
    'Demonstration clubs seeded successfully.'
  );
}

// Seed users, events and clubs.

function seedDatabase(db, options = {}) {
  const users = [
    {
      name: 'Student Member',
      email: options.memberEmail || 'student@example.com',
      password: options.memberPassword || 'password123',
      role: 'user',
    },
    {
      name: 'Administrator',
      email: options.organizerEmail || 'admin@example.com',
      password: options.organizerPassword || 'admin123',
      role: 'admin',
    },
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (
      name,
      email,
      password_hash,
      role
    )
    VALUES (?, ?, ?, ?)
    ON CONFLICT(email) DO NOTHING
  `);

  const findUser = db.prepare(`
    SELECT id
    FROM users
    WHERE email = ?
  `);

  for (const user of users) {
    const email = user.email
      .trim()
      .toLowerCase();

    if (!findUser.get(email)) {
      const passwordHash = bcrypt.hashSync(
        user.password,
        12
      );

      insertUser.run(
        user.name,
        email,
        passwordHash,
        user.role
      );

      console.log(
        `Added user with role: ${user.role}`
      );
    }
  }

  // Demonstration events.

  const events = [
    {
      title: 'Winter Coding Meetup',

      description:
        'A meetup for students interested in programming and software development.',

      event_date: '2026-12-05',

      event_time: '10:00',

      location: 'Technical University - Sofia',

      max_capacity: 30,
    },
    {
      title: 'Student Club Social',

      description:
        'A social event for university students and student club members.',

      event_date: '2026-12-12',

      event_time: '14:00',

      location: 'Student Club Hall',

      max_capacity: 20,
    },
    {
      title: 'Project Showcase',

      description:
        'Students present their software and engineering projects.',

      event_date: '2026-12-19',

      event_time: '11:00',

      location: 'University Conference Hall',

      max_capacity: 50,
    },
  ];

  const findEvent = db.prepare(`
    SELECT id
    FROM events
    WHERE title = ?
      AND event_date = ?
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

  for (const event of events) {
    const existingEvent = findEvent.get(
      event.title,
      event.event_date
    );

    if (!existingEvent) {
      insertEvent.run(
        event.title,
        event.description,
        event.event_date,
        event.event_time,
        event.location,
        event.max_capacity
      );

      console.log(
        `Added event: ${event.title}`
      );
    }
  }

  // Seed clubs only when migration 006
  // has already created the clubs table.

  const clubsTable = db.prepare(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
      AND name = 'clubs'
  `).get();

  if (clubsTable) {
    seedClubs(db);
  }
}

// Allow execution through npm run db:seed.

if (require.main === module) {
  const db = openDatabase();

  try {
    seedDatabase(db, {
      memberEmail: process.env.SEED_MEMBER_EMAIL,
      memberPassword: process.env.SEED_MEMBER_PASSWORD,
      organizerEmail: process.env.SEED_ORGANIZER_EMAIL,
      organizerPassword: process.env.SEED_ORGANIZER_PASSWORD,
    });

    console.log('Database seeded successfully.');
  } catch (error) {
    console.error(
      'Database seed failed:',
      error.message
    );

    process.exitCode = 1;
  } finally {
    db.close();
  }
}

module.exports = {
  seedDatabase,
  seedClubs,
};