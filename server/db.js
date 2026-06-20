const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'blog.db');

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database.');
  }
});

// Helper functions to mimic better-sqlite3 API style for minimal route changes
const dbHelper = {
  exec(sql) {
    return new Promise((resolve, reject) => {
      db.exec(sql, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  },
  
  prepare(sql) {
    return {
      get(...params) {
        return new Promise((resolve, reject) => {
          db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
          });
        });
      },
      all(...params) {
        return new Promise((resolve, reject) => {
          db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
          });
        });
      },
      run(...params) {
        return new Promise((resolve, reject) => {
          db.run(sql, params, function(err) {
            if (err) reject(err);
            else resolve({ lastInsertRowid: this.lastID, changes: this.changes });
          });
        });
      }
    };
  }
};

// Create tables and seed data
async function initDb() {
  await dbHelper.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT '#6366f1',
      bio TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      content TEXT NOT NULL,
      cover_color TEXT NOT NULL DEFAULT '#6366f1',
      tags TEXT DEFAULT '[]',
      views INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(post_id, user_id),
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  const userCount = await dbHelper.prepare('SELECT COUNT(*) as count FROM users').get();
  if (userCount.count === 0) {
    const bcrypt = require('bcryptjs');
    
    const demoUsers = [
      { username: 'alice_dev', email: 'alice@demo.com', password: 'password123', color: '#6366f1' },
      { username: 'bob_writes', email: 'bob@demo.com', password: 'password123', color: '#ec4899' },
      { username: 'carol_tech', email: 'carol@demo.com', password: 'password123', color: '#14b8a6' },
    ];

    const insertUser = dbHelper.prepare(
      'INSERT INTO users (username, email, password_hash, avatar_color) VALUES (?, ?, ?, ?)'
    );

    const insertPost = dbHelper.prepare(
      'INSERT INTO posts (user_id, title, excerpt, content, cover_color, tags) VALUES (?, ?, ?, ?, ?, ?)'
    );

    const insertComment = dbHelper.prepare(
      'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)'
    );

    const userIds = [];
    for (const u of demoUsers) {
      const hash = bcrypt.hashSync(u.password, 10);
      const result = await insertUser.run(u.username, u.email, hash, u.color);
      userIds.push(result.lastInsertRowid);
    }

    const demoPosts = [
      {
        userId: userIds[0],
        title: 'Getting Started with JavaScript in 2024',
        excerpt: 'JavaScript continues to evolve at a rapid pace. Here\'s everything you need to know to hit the ground running this year.',
        content: `# Getting Started with JavaScript in 2024\n\nJavaScript continues to evolve at a rapid pace. Modern tooling, arrow functions, and async/await make JS the best tool for modern web development.`,
        color: '#6366f1',
        tags: '["JavaScript", "Web Dev", "Beginner"]'
      },
      {
        userId: userIds[1],
        title: 'The Art of Writing Clean Code',
        excerpt: 'Clean code is not just about making things work — it\'s about making your intentions crystal clear to the next developer.',
        content: `# The Art of Writing Clean Code\n\nClean code is readable, simple, testable, and maintainable. Use descriptive variable names and follow standard practices.`,
        color: '#ec4899',
        tags: '["Clean Code", "Best Practices", "Software Engineering"]'
      }
    ];

    const postIds = [];
    for (const p of demoPosts) {
      const result = await insertPost.run(p.userId, p.title, p.excerpt, p.content, p.color, p.tags);
      postIds.push(result.lastInsertRowid);
    }

    const demoComments = [
      { postId: postIds[0], userId: userIds[1], content: 'Great introduction!' },
      { postId: postIds[1], userId: userIds[0], content: 'The naming section is gold.' }
    ];

    for (const c of demoComments) {
      await insertComment.run(c.postId, c.userId, c.content);
    }

    console.log('✅ Database seeded with demo data');
  }
}

// Initialise DB Schema synchronously or at start
initDb().catch(err => console.error('Database initialization failed:', err));

module.exports = dbHelper;
