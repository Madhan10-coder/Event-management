# EventSync Dashboard

A production-ready full-stack web application featuring a modern dashboard interface, secure JWT authentication, a Node.js/Express backend, MySQL database, and a real-time event synchronization engine powered by Socket.IO.

## Key Features
- **Premium UI/UX:** Glassmorphic elements, smooth micro-animations, tailored HSL colors, responsive CSS-Grid layouts, Dark/Light mode support.
- **Real-Time Sync:** WebSockets pushing live system activity logs and custom notifications directly to connected clients.
- **Secure Auth:** bcrypt hashed passwords, stateless JWT-bearer token sessions, and protected REST API endpoints.

## Project Structure
```text
/newevent
  /backend
    /controllers    # Endpoint logic (included inside routes for simplicity)
    /middleware     # auth.js (JWT Validation)
    /models         # Database interaction queries
    /routes         # auth.js, users.js, activities.js, notifications.js
    server.js       # Main entry with Express & Socket.io
    db.js           # MySQL connection pool
    .env            # Environment variables

  /database
    schema.sql      # Database table schemas

  /frontend
    /css            # index.css (Utility & Layout styling)
    /js             # app.js (Auth logic, DOM manip, Socket.io client)
    index.html      # Landing Page
    login.html      # Auth Login
    signup.html     # Auth Register
    dashboard.html  # Main App Container with real-time grids
    profile.html    # Profile viewing & updating
    settings.html   # Account preferences & themes
    notifications.html # Event stream view
    activities.html    # System logs table
```

## How to Run Locally

### 1. Database Setup
1. Ensure you have MySQL Server installed and running.
2. Log into MySQL and run the SQL instructions located in `database/schema.sql` to create the database:
   ```sql
   source database/schema.sql;
   ```

### 2. Backend Setup
1. Open a terminal and navigate to the backend directory:
   ```bash
   cd c:/Users/madha/Downloads/newevent/backend
   ```
2. Verify dependencies are installed:
   ```bash
   npm install
   ```
3. Update `.env` inside the `backend/` folder to match your MySQL root credentials:
   ```
   DB_PASSWORD=your_mysql_password
   ```
4. Start the Node backend Server:
   ```bash
   node server.js
   ```
   *(It should listen on port 5000 and log "Database connected successfully")*

### 3. Frontend Setup
The frontend is completely static using vanilla HTML/CSS/JS ES6 and communicates with the backend via REST and WebSockets.
1. Simply open up `c:/Users/madha/Downloads/newevent/frontend/index.html` in your web browser. Do not open from a restrictive local file protocol handler if it limits fetch API, better to use VS Code Live Server if available, though direct file opening works on modern browsers for simple configurations.

## API Testing & Real-Time Demo
1. Register a new user on the **Sign Up** page.
2. Upon login, open two separate browser tabs to the `dashboard.html` page.
3. In one tab, edit your profile on the **Profile** page and save.
4. Watch the other tab instantly receive the real-time push notification indicating the profile was updated via Socket.IO.
