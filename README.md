# CampusPoints prototype (Node + SQLite)

    npm install
    npm start        # http://localhost:3000

Demo logins (password `campus123`): student `1RV25CD049`, teachers `FAC001` / `FAC002` (teacher sign in page), admin `ADMIN01` (teacher sign in page).
Environment: `PORT`, `ADMIN_PASSWORD` (first run only), `SEED_DEMO=0` for an empty database, `NODE_ENV=production` for Secure cookies (needs HTTPS).
Data lives in `data/campus.db`; evidence files in `uploads/` (never served statically, only through `/api/evidence/:id` after an access check).
Security notes: passwords bcrypt-hashed, signed httpOnly session cookie, roles checked on the server for every route, `/assets/admin.js` and `/api/admin/*` only for admins, login rate limit, upload type/size/magic-byte checks.
Not included: email sending, password reset, HTTPS, Supabase (this is a local prototype; the schema maps directly to Postgres).
