# 🗑️ Intelligent IoT Smart Bin Monitoring System

A production-quality React dashboard for real-time smart bin monitoring across Doodma.

---

## 🚀 Quick Setup in VS Code

### Prerequisites

Install these first:

- [Node.js 18+](https://nodejs.org/) — download and install
- [VS Code](https://code.visualstudio.com/)

### Recommended VS Code Extensions

Install these from the Extensions panel (Ctrl+Shift+X):

- **ES7+ React/Redux/React-Native snippets** — `dsznajder.es7-react-js-snippets`
- **Tailwind CSS IntelliSense** — `bradlc.vscode-tailwindcss`
- **Prettier - Code formatter** — `esbenp.prettier-vscode`
- **Auto Rename Tag** — `formulahendry.auto-rename-tag`
- **GitLens** — `eamodio.gitlens` (optional)

### Steps to Run

```bash
# 1. Open the project folder in VS Code
# File → Open Folder → select the "smartbin" folder

# 2. Open the integrated terminal
# Terminal → New Terminal  (or Ctrl+`)

# 3. Install dependencies
npm install

# 4. Start the development server
npm run dev
```

Then open your browser to: **http://localhost:5173**

The app hot-reloads automatically on file changes.

---

## 📁 Project Structure

```
smartbin/
├── index.html                  # HTML entry point
├── vite.config.js              # Vite bundler config
├── tailwind.config.js          # Tailwind CSS config
├── postcss.config.js           # PostCSS config
├── package.json                # Dependencies
└── src/
    ├── main.jsx                # React root
    ├── App.jsx                 # Root component + state management
    ├── index.css               # Global styles + Tailwind
    └── components/
        ├── Sidebar.jsx         # Navigation sidebar
        ├── TopNav.jsx          # Top navigation bar
        ├── Dashboard.jsx       # Overview homepage
        ├── BinMonitoring.jsx   # Live bin monitoring cards
        ├── Collectors.jsx      # Garbage collector management
        ├── Messaging.jsx       # Chat/messaging system
        ├── Maintenance.jsx     # Sensor health & logs
        ├── Analytics.jsx       # Charts & statistics
        ├── Settings.jsx        # System settings
        ├── NotificationPanel.jsx # Notification center
        └── NotificationToast.jsx # Toast alerts
```

---

## ✨ Features

| Feature                | Details                                                      |
| ---------------------- | ------------------------------------------------------------ |
| 🟢 Live IoT Simulation | Bin levels, temperature, gas, battery update every 4 seconds |
| 🚨 Smart Alerts        | Toast notifications + bell badge when bins go full           |
| 🔔 Sound Alerts        | Optional audio alert when bins reach 90%+                    |
| 🌙 Dark / Light Mode   | Toggle in navbar or Settings                                 |
| 📊 Analytics           | Recharts area, bar, pie, line charts                         |
| 💬 Messaging           | Per-collector chat with quick action buttons                 |
| 👷 Collector CRUD      | Register, edit, remove, call, message collectors             |
| 🔧 Maintenance         | Sensor health, battery bars, maintenance log                 |
| 📱 Responsive          | Mobile-friendly sidebar and card layouts                     |
| 🔍 Search & Filter     | Filter bins by status, search collectors                     |

---

## 🛠️ Build for Production

```bash
npm run build
# Output in dist/ folder — ready to deploy to Netlify, Vercel, etc.

npm run preview
# Preview the production build locally
```

---

## 🧩 Technologies

- **React 18** — UI framework
- **Vite** — dev server & bundler (fast HMR)
- **Tailwind CSS 3** — utility-first styling
- **Recharts** — charts and analytics
- **Lucide React** — icon set
- **Google Fonts (Sora)** — typography

---

Built for Dar es Salaam Smart City Initiative · v2.4.1
