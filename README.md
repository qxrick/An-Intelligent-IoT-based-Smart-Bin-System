# 🗑️ An Intelligent IoT-based Smart-bin System

**University of Dodoma (UDOM) · Dodoma, Tanzania · Group 009**

---

## 📁 Project Structure

```
smartbin-workspace/
├── backend/              ← Node.js + Express + MongoDB + MQTT
├── frontend/             ← React + Vite + Tailwind CSS
├── package.json          ← Root: runs both with one command
├── smartbin.code-workspace
└── api-test.http         ← Test APIs (REST Client extension)
```

---

## ⚡ Quick Start

```bash
# 1. Install dependencies
npm install
npm run install:all

# 2. Seed the database
npm run seed

# 3. Start both servers
npm run dev
```

Open: **http://localhost:5173**

Login:

```
Username: admin
Password: grp009
```

---

## 🏫 System Details

| Property      | Value                                     |
| ------------- | ----------------------------------------- |
| Project Title | An Intelligent IoT-based Smart-bin System |
| Institution   | University of Dodoma (UDOM)               |
| Location      | Dodoma, Tanzania                          |
| Group         | Group 009                                 |
| Bins          | BIN001 · BIN002 · BIN003                  |
| Buildings     | New Block 1 · New Block 2 · New Block 3   |
| Hardware      | ESP32 + Ultrasonic Sensor                 |
| Protocol      | MQTT (mqtt://102.223.8.140:1883)          |

---

## 👷 Default Collectors

| Name    | Email                | Assigned Bin        |
| ------- | -------------------- | ------------------- |
| Jackson | jackson@smartbin.com | Bin 1 (New Block 1) |
| Arnold  | arnold@smartbin.com  | Bin 2 (New Block 2) |
| Hope    | hope@smartbin.com    | Bin 3 (New Block 3) |
| Evaline | evaline@smartbin.com | Backup (Any Bin)    |

---

## 📡 ESP32 Data Format

Send this JSON to the MQTT broker or POST to `/api/iot/bin-data`:

```json
{
  "binId": "BIN001",
  "fillLevel": 85,
  "status": "FULL",
  "mqttConnected": true,
  "lastSeen": "2024-01-01T12:00:00Z"
}
```

---

## 🔒 Bin Lock Feature

Lock a bin via the dashboard or API:

```
POST /api/bins/BIN001/lock
{ "reason": "Maintenance" }
```

Lock reasons: Maintenance · Full Capacity · Sensor Issue · Cleaning in Progress · Security Reason · Custom Reason

---

## 🌐 URLs

| Service      | URL                                         |
| ------------ | ------------------------------------------- |
| Dashboard    | http://localhost:5173                       |
| API Health   | http://localhost:5000/api/health            |
| IoT Endpoint | POST http://localhost:5000/api/iot/bin-data |
