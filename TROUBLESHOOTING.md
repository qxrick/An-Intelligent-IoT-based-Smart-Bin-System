# SmartBin System Fixes & Troubleshooting Guide

This guide details the problems discovered in the SmartBin workspace and explains the corrections made to allow it to run and debug seamlessly on Windows using Visual Studio Code.

---

## 🛠️ Actions Taken & Problems Solved

### 1. Fixed Backend Server Crash (`Router.use() requires a middleware function`)
*   **Problem:** The backend crashed immediately upon starting with: `TypeError: Router.use() requires a middleware function` originating from `smsRoutes.js`.
*   **Root Cause:** The `auth.js` middleware exports named exports (`protect` and `authorize`), but `smsRoutes.js` attempted to load it as a default import (`const auth = require('../middlewares/auth')`) and passed the object directly into `router.use(auth)`.
*   **Fix:** Updated `smsRoutes.js` to correctly destructure the middleware imports and apply them:
    ```javascript
    const { protect, authorize } = require('../middlewares/auth');
    router.use(protect);
    router.use(authorize('admin'));
    ```

### 2. Resolved Local Database Connection Failures (IPv6 vs IPv4 Bindings)
*   **Problem:** The frontend displayed "Login failed. Check credentials or backend connection." because the backend could not connect to MongoDB and terminated.
*   **Root Cause:** Windows resolves `localhost` to the IPv6 loopback address `[::1]`, whereas MongoDB defaults to binding only to IPv4 `127.0.0.1`.
*   **Fix:** Updated the `MONGO_URI` configuration in `backend/.env` to explicitly use the IPv4 loopback address:
    ```ini
    MONGO_URI=mongodb://127.0.0.1:27017/smartbin_udom
    ```

### 3. Corrected & Hardened the SMS Gateway Integration
We made two critical improvements to the backend SMS service (`smsService.js`) to support real Android SMS Gateways:
*   **Sanitized IP Address Input:** Users or developers frequently enter protocol prefixes (like `http://192.168.1.15`) or ports in the Gateway IP configuration. This caused node's `http.request` to fail with `ENOTFOUND`. We added automatic cleaning to strip `http://`, `https://`, paths, and extract any embedded ports.
*   **Multi-Key Request Body Compatibility:** Android gateway apps vary in payload format. We expanded the request body to send multiple standard keys (`to`, `phone`, `number`, and `phoneNumber`) alongside the message, guaranteeing compatibility with any gateway app (e.g. Capire or SMS Gateway API).
*   **Safe Port Updates:** Modified `smsController.js` to validate the gateway port update input, preventing crashes caused by saving `NaN` values to the database.

### 4. Corrected Visual Studio Code Workspace & Launch Configs
*   **Problem:** Debugging the backend in VS Code failed due to missing global dependencies or invalid paths.
*   **Root Cause 1:** The launch configuration had `"runtimeExecutable": "nodemon"`. If nodemon was not installed globally, debugging failed.
*   **Root Cause 2:** In multi-root workspaces, `${workspaceFolder}` varies depending on the active file in the editor, resulting in folder-in-folder paths like `backend/backend/server.js`.
*   **Fix:** 
    *   Replaced the global `nodemon` runtime dependency with `npx nodemon` to execute the local package safely.
    *   Scoped multi-root paths in `smartbin.code-workspace` to use specific folder contexts (e.g. `${workspaceFolder:🖥️ Backend (Node.js + Express)}`).
    *   Provided a standard `🚀 Debug Backend (Standard Node)` configuration for debugging with native breakpoints without any reloading wrapper.

### 5. Fixed Login Validation Issue
*   **Problem:** Attempting to log in as the default administrator (`admin`) resulted in a `Validation failed` error on the login screen.
*   **Root Cause:** The `authRoutes.js` route validator strictly required the input username field to be a valid email format (`body('email').isEmail()`), which rejected plain usernames like `admin`.
*   **Fix:** Updated the validator in `authRoutes.js` to dynamically accept either `username` or `email`, checking only that a password is provided and at least one identifier is present. This matches the flexible login controller behavior.

---

## 🚀 Running and Debugging the Application

### 📦 Prerequisites
1. Ensure **Node.js** (v18+) is installed.
2. Ensure **MongoDB** service is running on your system.

### 💻 Setup & Start (Terminal)
1. Open your terminal in the workspace root directory.
2. Run `npm install` followed by `npm run install:all` to install all packages.
3. Seed the database with default accounts:
   ```bash
   npm run seed
   ```
4. Start both servers concurrently:
   ```bash
   npm run dev
   ```

### 🐞 Running via VS Code Debugger
1. Open the project by opening the `smartbin.code-workspace` file in VS Code (`File > Open Workspace from File...`).
2. Go to the **Run and Debug** view (`Ctrl + Shift + D`).
3. Select one of the new launch configurations:
    *   **🚀 Debug Backend (Nodemon Watch):** Runs the backend using the local nodemon package and automatically restarts on save.
    *   **🚀 Debug Backend (Standard Node):** Runs the backend using native node process. Best for setting exact line breakpoints.
4. Press **F5** to start.

### 🔑 Seeder Credentials
After seeding, log in using:
*   **Role:** Admin
*   **Username:** `admin` (or Email: `admin@udom.ac.tz`)
*   **Password:** `grp009`
