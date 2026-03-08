# AquaVitals – Hydration Intelligence

AquaVitals is a **full‑stack health‑tech style web app** for tracking daily water intake with:

- Secure user accounts
- Persistent hydration history in a real database (SQLite)
- Smart reminders via browser notifications
- Analytics (daily / weekly / monthly) with charts
- Premium glassmorphism UI and dark mode

## Tech Stack

- **Frontend**: HTML, CSS, Vanilla JS, Chart.js
- **Backend**: Node.js, Express
- **Database**: SQLite (file: `aquavitals.sqlite`)
- **Auth**: JWT tokens, bcrypt‑hashed passwords

## Project Structure

- `index.html` – login / registration + forgot password
- `dashboard.html` – main hydration tracker, benefits, profile, reminders
- `analytics.html` – hydration analytics & charts
- `style.css` – glassmorphism + responsive, dark mode styling
- `script.js` – frontend logic (auth, tracker, reminders, analytics)
- `server.js` – Express API server
- `db.js` – SQLite connection and schema
- `aquavitals.sqlite` – created automatically on first run
- `package.json` – Node project metadata

## Setup & Run

1. **Install Node.js** (if you haven’t already).

2. From the project folder, install dependencies:

   ```bash
   npm install express sqlite3 bcryptjs jsonwebtoken cors
   npm install --save-dev nodemon
   ```

3. (Optional, but recommended) set a strong JWT secret:

   ```bash
   # PowerShell
   $env:JWT_SECRET = "a-strong-random-secret"
   ```

4. Start the backend server:

   ```bash
   npm run start
   # or during development:
   npx nodemon server.js
   ```

5. Open the app in your browser:

   ```text
   http://localhost:4000/
   ```

## Usage Overview

- **Register** with username, email, and password.
- **Login** to access the dashboard – your hydration data is stored per‑user in SQLite.
- Click **“Drink Water 💧”** to log a glass (375ml by default; 8 glasses = 3L).
- Adjust **daily goal**, **reminder interval**, and **dark mode** on the profile panel.
- Click **“Enable notifications”** to receive smart hydration reminders while the dashboard tab is open.
- Open the **Analytics** page to view daily / weekly / monthly trends and summaries.

## Notes

- Password reset is implemented as a **demo‑style instant reset** from the “Forgot password?” modal. For production, you’d replace this with an email‑based token flow.
- All data is local to your machine in `aquavitals.sqlite`. Backups and multi‑device sync can be added later if needed.

