require('dotenv').config({ quiet: true });

const bcrypt = require('bcryptjs');

const {
  withTransaction,
  closePool,
} = require('./database');

const { migrateDatabase } = require('./migrate');

function readRequired(name) {
  const value = process.env[name];

  if (!value || !value.trim()) {
    throw new Error(`Missing ${name}`);
  }

  return value;
}

function readPassword(name) {
  const password = readRequired(name);

  if (
    password.length < 12 ||
    ['password123', 'admin123'].includes(password)
  ) {
    throw new Error(`Insecure ${name}`);
  }

  return password;
}

async function seedDatabase() {
  const users = [
    {
      name: 'Student Member',
      email: readRequired('SEED_MEMBER_EMAIL')
        .trim().toLowerCase(),
      password: readPassword('SEED_MEMBER_PASSWORD'),
      role: 'user',
    },
    {
      name: 'Administrator',
      email: readRequired('SEED_ORGANIZER_EMAIL')
        .trim().toLowerCase(),
      password: readPassword('SEED_ORGANIZER_PASSWORD'),
      role: 'admin',
    },
  ];

  if (users[0].email === users[1].email) {
    throw new Error('Seed emails must be different');
  }

  if (users[0].password === users[1].password) {
    throw new Error('Seed passwords must be different');
  }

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

  await withTransaction(async db => {
    await db.query(
      'SELECT pg_advisory_xact_lock($1)',
      [121326024]
    );

    let organizerId;

    for (const user of users) {
      const passwordHash = await bcrypt.hash(
        user.password,
        12
      );

      await db.query(`
        INSERT INTO users (
          name,
          email,
          password_hash,
          role
        )
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (email) DO NOTHING
      `, [
        user.name,
        user.email,
        passwordHash,
        user.role
      ]);

      const result = await db.query(`
        SELECT id, role
        FROM users
        WHERE email = $1
      `, [user.email]);

      const existing = result.rows[0];

      if (!existing || existing.role !== user.role) {
        throw new Error('Seed user role mismatch');
      }

      if (user.role === 'admin') {
        organizerId = existing.id;
      }

      console.log(`Verified user role: ${user.role}`);
    }

    for (const event of events) {
      const existing = await db.query(`
        SELECT id
        FROM events
        WHERE title = $1
          AND event_date = $2
      `, [
        event.title,
        event.event_date
      ]);

      if (existing.rowCount === 0) {
        await db.query(`
          INSERT INTO events (
            title,
            description,
            event_date,
            event_time,
            location,
            max_capacity,
            published,
            organizer_id
          )
          VALUES ($1, $2, $3, $4, $5, $6, 1, $7)
        `, [
          event.title,
          event.description,
          event.event_date,
          event.event_time,
          event.location,
          event.max_capacity,
          organizerId
        ]);

        console.log(`Added event: ${event.title}`);
      }
    }

    for (const club of clubs) {
      await db.query(`
        INSERT INTO clubs (
          name,
          description,
          category,
          active
        )
        VALUES ($1, $2, $3, 1)
        ON CONFLICT (name) DO NOTHING
      `, [
        club.name,
        club.description,
        club.category
      ]);
    }
  });

  console.log('PostgreSQL database seeded successfully.');
}

if (require.main === module) {
  migrateDatabase()
    .then(seedDatabase)
    .catch(error => {
      console.error(
        'PostgreSQL seed failed:',
        error.code || error.message
      );

      process.exitCode = 1;
    })
    .finally(closePool);
}

module.exports = {
  seedDatabase,
};
