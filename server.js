const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'CHANGE_ME_IN_PRODUCTION';
const GLASS_ML = 375; // 8 glasses x 375ml = 3L

app.use(express.json());
app.use(cors());

// Serve static frontend files
app.use(express.static(path.join(__dirname)));

// ---------- Helpers ----------
function createToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      username: user.username
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Missing authorization token' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function getUserByEmail(email, cb) {
  db.get('SELECT * FROM users WHERE email = ?', [email], cb);
}

// ---------- Auth Routes ----------
app.post('/api/auth/register', (req, res) => {
  const { username, email, password } = req.body || {};

  if (!username || !email || !password) {
    return res.status(400).json({ message: 'Username, email and password are required.' });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Please provide a valid email address.' });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters.' });
  }

  getUserByEmail(email, (err, existing) => {
    if (err) {
      return res.status(500).json({ message: 'Database error.' });
    }
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const stmt =
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)';

    db.run(stmt, [username, email, passwordHash], function (insertErr) {
      if (insertErr) {
        return res.status(500).json({ message: 'Failed to create account.' });
      }

      const newUser = {
        id: this.lastID,
        username,
        email
      };

      const token = createToken(newUser);
      res.status(201).json({
        token,
        user: {
          id: newUser.id,
          username,
          email,
          dailyGoalMl: 3000,
          reminderIntervalMinutes: 60,
          darkModeEnabled: false
        }
      });
    });
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  getUserByEmail(email, (err, user) => {
    if (err) {
      return res.status(500).json({ message: 'Database error.' });
    }
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const valid = bcrypt.compareSync(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = createToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        dailyGoalMl: user.daily_goal_ml,
        reminderIntervalMinutes: user.reminder_interval_minutes,
        darkModeEnabled: !!user.dark_mode_enabled
      }
    });
  });
});

// Simple demo-style password reset: not production secure
app.post('/api/auth/reset-password', (req, res) => {
  const { email, newPassword } = req.body || {};

  if (!email || !newPassword) {
    return res.status(400).json({ message: 'Email and new password are required.' });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters.' });
  }

  getUserByEmail(email, (err, user) => {
    if (err) {
      return res.status(500).json({ message: 'Database error.' });
    }
    if (!user) {
      return res.status(404).json({ message: 'No account found for this email.' });
    }

    const passwordHash = bcrypt.hashSync(newPassword, 10);
    db.run(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [passwordHash, user.id],
      (updateErr) => {
        if (updateErr) {
          return res.status(500).json({ message: 'Failed to update password.' });
        }
        res.json({ message: 'Password updated successfully.' });
      }
    );
  });
});

// Quick demo login: creates or reuses a demo user and returns a token
app.post('/api/auth/demo-login', (req, res) => {
  const demoEmail = 'demo@aquavitals.local';
  const demoUsername = 'Demo User';

  getUserByEmail(demoEmail, (err, user) => {
    if (err) {
      return res.status(500).json({ message: 'Database error.' });
    }

    const respondWithUser = (u) => {
      const token = createToken(u);
      res.json({
        token,
        user: {
          id: u.id,
          username: u.username,
          email: u.email,
          dailyGoalMl: u.daily_goal_ml ?? 3000,
          reminderIntervalMinutes: u.reminder_interval_minutes ?? 60,
          darkModeEnabled: !!u.dark_mode_enabled
        }
      });
    };

    if (user) {
      return respondWithUser(user);
    }

    const passwordHash = bcrypt.hashSync('demo1234', 10);
    db.run(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [demoUsername, demoEmail, passwordHash],
      function (insertErr) {
        if (insertErr) {
          return res.status(500).json({ message: 'Failed to create demo user.' });
        }

        db.get('SELECT * FROM users WHERE id = ?', [this.lastID], (fetchErr, newUser) => {
          if (fetchErr || !newUser) {
            return res.status(500).json({ message: 'Failed to load demo user.' });
          }
          respondWithUser(newUser);
        });
      }
    );
  });
});

// ---------- User Profile ----------
app.get('/api/users/me', authMiddleware, (req, res) => {
  db.get(
    'SELECT id, username, email, daily_goal_ml, reminder_interval_minutes, dark_mode_enabled FROM users WHERE id = ?',
    [req.user.id],
    (err, user) => {
      if (err) {
        return res.status(500).json({ message: 'Database error.' });
      }
      if (!user) {
        return res.status(404).json({ message: 'User not found.' });
      }

      res.json({
        id: user.id,
        username: user.username,
        email: user.email,
        dailyGoalMl: user.daily_goal_ml,
        reminderIntervalMinutes: user.reminder_interval_minutes,
        darkModeEnabled: !!user.dark_mode_enabled
      });
    }
  );
});

app.put('/api/users/me', authMiddleware, (req, res) => {
  const {
    username,
    dailyGoalMl,
    reminderIntervalMinutes,
    darkModeEnabled
  } = req.body || {};

  db.get('SELECT * FROM users WHERE id = ?', [req.user.id], (err, user) => {
    if (err) {
      return res.status(500).json({ message: 'Database error.' });
    }
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const updated = {
      username: username || user.username,
      daily_goal_ml:
        typeof dailyGoalMl === 'number' && dailyGoalMl > 0
          ? dailyGoalMl
          : user.daily_goal_ml,
      reminder_interval_minutes:
        typeof reminderIntervalMinutes === 'number' && reminderIntervalMinutes > 0
          ? reminderIntervalMinutes
          : user.reminder_interval_minutes,
      dark_mode_enabled:
        typeof darkModeEnabled === 'boolean'
          ? (darkModeEnabled ? 1 : 0)
          : user.dark_mode_enabled
    };

    db.run(
      `
      UPDATE users
      SET username = ?, daily_goal_ml = ?, reminder_interval_minutes = ?, dark_mode_enabled = ?
      WHERE id = ?
    `,
      [
        updated.username,
        updated.daily_goal_ml,
        updated.reminder_interval_minutes,
        updated.dark_mode_enabled,
        req.user.id
      ],
      (updateErr) => {
        if (updateErr) {
          return res.status(500).json({ message: 'Failed to update profile.' });
        }

        res.json({
          id: req.user.id,
          username: updated.username,
          email: user.email,
          dailyGoalMl: updated.daily_goal_ml,
          reminderIntervalMinutes: updated.reminder_interval_minutes,
          darkModeEnabled: !!updated.dark_mode_enabled
        });
      }
    );
  });
});

// ---------- Hydration Tracking ----------
app.get('/api/hydration/today', authMiddleware, (req, res) => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  db.all(
    'SELECT * FROM hydration_logs WHERE user_id = ? AND timestamp >= ? ORDER BY timestamp ASC',
    [req.user.id, todayStart.toISOString()],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ message: 'Database error.' });
      }

      const totalMl = rows.reduce((sum, r) => sum + r.amount_ml, 0);
      const glasses = Math.round(totalMl / GLASS_ML);

      res.json({
        date: todayStart.toISOString().split('T')[0],
        glasses,
        totalMl,
        glassMl: GLASS_ML,
        history: rows.map((r) => ({
          id: r.id,
          time: r.timestamp,
          amountMl: r.amount_ml
        }))
      });
    }
  );
});

app.post('/api/hydration/drink', authMiddleware, (req, res) => {
  const amountMl = GLASS_ML;
  db.run(
    'INSERT INTO hydration_logs (user_id, amount_ml) VALUES (?, ?)',
    [req.user.id, amountMl],
    function (err) {
      if (err) {
        return res.status(500).json({ message: 'Failed to record intake.' });
      }

      // Return updated today summary
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      db.all(
        'SELECT * FROM hydration_logs WHERE user_id = ? AND timestamp >= ? ORDER BY timestamp ASC',
        [req.user.id, todayStart.toISOString()],
        (fetchErr, rows) => {
          if (fetchErr) {
            return res.status(500).json({ message: 'Database error.' });
          }

          const totalMl = rows.reduce((sum, r) => sum + r.amount_ml, 0);
          const glasses = Math.round(totalMl / GLASS_ML);

          res.json({
            date: todayStart.toISOString().split('T')[0],
            glasses,
            totalMl,
            glassMl: GLASS_ML,
            history: rows.map((r) => ({
              id: r.id,
              time: r.timestamp,
              amountMl: r.amount_ml
            }))
          });
        }
      );
    }
  );
});

// ---------- Hydration Analytics ----------
function groupByPeriod(rows, period) {
  const buckets = {};

  rows.forEach((row) => {
    const d = new Date(row.timestamp);
    let key;

    if (period === 'daily') {
      key = d.toISOString().split('T')[0];
    } else if (period === 'weekly') {
      const firstDayOfYear = new Date(d.getFullYear(), 0, 1);
      const pastDaysOfYear =
        (d - firstDayOfYear) / 86400000;
      const week = Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
      key = `${d.getFullYear()}-W${week}`;
    } else if (period === 'monthly') {
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    } else {
      key = 'unknown';
    }

    if (!buckets[key]) {
      buckets[key] = 0;
    }
    buckets[key] += row.amount_ml;
  });

  return Object.entries(buckets)
    .sort(([a], [b]) => (a > b ? 1 : -1))
    .map(([label, totalMl]) => ({
      label,
      totalMl,
      glasses: totalMl / GLASS_ML
    }));
}

app.get('/api/hydration/analytics', authMiddleware, (req, res) => {
  const range = req.query.range || 'daily'; // daily, weekly, monthly

  const monthsBack = range === 'monthly' ? 6 : 1;
  const fromDate = new Date();
  fromDate.setMonth(fromDate.getMonth() - monthsBack);

  db.all(
    'SELECT * FROM hydration_logs WHERE user_id = ? AND timestamp >= ? ORDER BY timestamp ASC',
    [req.user.id, fromDate.toISOString()],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ message: 'Database error.' });
      }

      const grouped = groupByPeriod(rows, range);
      res.json({
        range,
        glassMl: GLASS_ML,
        points: grouped
      });
    }
  );
});

// Fallback: send index.html for root
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`AquaVitals server running on http://localhost:${PORT}`);
});

