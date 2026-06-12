# 🗑️ SmartBin IoT Backend v2.0

## Intelligent IoT Smart Bin Monitoring System

### MQTT + REST API + Socket.IO + MongoDB

---

## Architecture Overview

```
ESP32 Hardware
    │
    ├── MQTT publish ──► mqttManager.js ──► MongoDB
    │   (every 10-30s)       │
    │                        ▼
    │                   Socket.IO ──► React Dashboard (live)
    │
    └── HTTP fallback ──► /api/iot/bin-data ──► MongoDB
                                │
                                ▼
                           Socket.IO ──► React Dashboard

React Dashboard
    │
    ├── REST API  ──► /api/bins, /api/collectors, etc.
    ├── Socket.IO ──► live bin_update, new_alert events
    └── MQTT cmds ──► /api/mqtt/cmd/:bin/open-lid ──► MQTT ──► ESP32
```

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env — set MONGO_URI, MQTT_BROKER_URL, JWT_SECRET

# 3. Seed database
npm run seed

# 4. Start server
npm run dev
```

Server: **http://localhost:5000**
Health: **http://localhost:5000/api/health**

---

## MQTT Integration

### Broker Details (from your contract)

```
URL:      mqtt://102.223.8.140:1883
User:     mqtt_user
Password: ega12345
```

### Topics Subscribed (ESP32 → Server)

| Topic                                | Purpose                           |
| ------------------------------------ | --------------------------------- |
| `smartbin/discovery/announce`        | Bin announces itself + fill + GPS |
| `smartbin/bin/<mac>/state`           | Detailed state every 30s          |
| `smartbin/cloud/bin/<mac>/heartbeat` | Lightweight fill+GPS ping         |
| `smartbin/bin/<mac>/lwt`             | Bin went offline (LWT)            |
| `devices/<mac>/data`                 | Sensor data every 10s             |
| `devices/<mac>/response`             | Bin replies to commands           |
| `devices/<mac>/status/online`        | Bin boot announcement             |

### Topics Published (Server → ESP32)

| REST Endpoint                       | MQTT Topic          | Action                       |
| ----------------------------------- | ------------------- | ---------------------------- |
| `POST /api/mqtt/cmd/:bin/open-lid`  | `devices/<mac>/cmd` | `{"action":"open_lid"}`      |
| `POST /api/mqtt/cmd/:bin/close-lid` | `devices/<mac>/cmd` | `{"action":"close_lid"}`     |
| `POST /api/mqtt/cmd/:bin/lock`      | `devices/<mac>/cmd` | `{"action":"lock_bin"}`      |
| `POST /api/mqtt/cmd/:bin/unlock`    | `devices/<mac>/cmd` | `{"action":"unlock_bin"}`    |
| `POST /api/mqtt/cmd/:bin/reboot`    | `devices/<mac>/cmd` | `{"action":"reboot"}`        |
| `POST /api/mqtt/cmd/:bin/location`  | `devices/<mac>/cmd` | add/remove/list locations    |
| `POST /api/mqtt/cmd/:bin/config`    | `devices/<mac>/cmd` | `{"action":"update_config"}` |

### Auto-Discovery

When a new ESP32 powers on and sends to `smartbin/discovery/announce`,
the server **automatically creates a new SmartBin record** in MongoDB
using the MAC address as the primary identifier.

Update the auto-created bin's `name` and `location.address` via REST:

```
PUT /api/bins/BIN001
{ "name": "Bin 1 – Main Street", "location": { "address": "Main Street Market" } }
```

---

## REST API Reference

### Authentication

```
POST /api/auth/register     Register user
POST /api/auth/login        Login → returns JWT token
GET  /api/auth/me           Get current user
POST /api/auth/logout       Logout
POST /api/auth/forgot-password
PUT  /api/auth/reset-password/:token
PUT  /api/auth/change-password
```

### Smart Bins

```
GET    /api/bins            All bins (query: ?status=full&zone=A)
GET    /api/bins/map        GPS map data for all bins
POST   /api/bins            Create bin (admin)
GET    /api/bins/:id        Single bin (by binId OR mac)
PUT    /api/bins/:id        Update bin (admin)
DELETE /api/bins/:id        Delete bin (admin)
GET    /api/bins/:id/history  Sensor reading history
PATCH  /api/bins/:id/assign-collector
```

### IoT HTTP Endpoint (ESP32 fallback)

```
POST /api/iot/bin-data      Push sensor data
GET  /api/iot/status        System status
POST /api/iot/sensor-fault  Report sensor fault
```

### MQTT Commands (Dashboard → Hardware)

```
GET  /api/mqtt/status                   MQTT broker connection status
GET  /api/mqtt/bins                     All MQTT-registered bins
POST /api/mqtt/cmd/:bin/open-lid        Open bin lid
POST /api/mqtt/cmd/:bin/close-lid       Close bin lid
POST /api/mqtt/cmd/:bin/lock            Lock bin
POST /api/mqtt/cmd/:bin/unlock          Unlock bin
POST /api/mqtt/cmd/:bin/reboot          Reboot ESP32
POST /api/mqtt/cmd/:bin/location        Manage named locations
GET  /api/mqtt/cmd/:bin/locations       Get stored locations
POST /api/mqtt/cmd/:bin/config          Update bin config
POST /api/mqtt/cmd/:bin/custom          Send custom command
```

### Collectors

```
GET    /api/collectors
POST   /api/collectors
GET    /api/collectors/:id
PUT    /api/collectors/:id
DELETE /api/collectors/:id
PATCH  /api/collectors/:id/assign-bins
PATCH  /api/collectors/:id/status
```

### Messages, Notifications, Maintenance, Analytics

```
GET/POST /api/messages
GET/POST /api/notifications
GET/POST /api/maintenance
GET      /api/analytics/overview
GET      /api/analytics/fill-trends
GET      /api/analytics/collector-performance
GET      /api/analytics/weekly-report
GET      /api/analytics/monthly-report
```

---

## Socket.IO Events

### Server → Frontend (subscribe in React)

| Event                     | Payload                 | Description                             |
| ------------------------- | ----------------------- | --------------------------------------- |
| `bin_update`              | bin object              | Any bin data change (from MQTT or HTTP) |
| `new_alert`               | notification            | Auto-generated alert                    |
| `new_notification`        | notification            | Targeted notification                   |
| `new_message`             | message                 | Incoming chat message                   |
| `collector_status_update` | {collectorId, isOnline} | Collector online/offline                |
| `system_alert`            | {type, mac, response}   | MQTT command responses                  |
| `mqtt_status`             | {connected, broker}     | MQTT broker status                      |

### Frontend → Server (emit from React)

| Event              | Payload                 |
| ------------------ | ----------------------- |
| `join_room`        | room name string        |
| `leave_room`       | room name string        |
| `collector_status` | {collectorId, isOnline} |
| `typing`           | {to, from}              |

---

## ESP32 Arduino Code Snippet

```cpp
// MQTT Discovery announce (every 30s)
String payload = "{";
payload += "\"id\":\"" + String(WiFi.macAddress()) + "\",";
payload += "\"lat\":" + String(gps_lat, 6) + ",";
payload += "\"lon\":" + String(gps_lon, 6) + ",";
payload += "\"fill\":" + String(fill_pct) + ",";
payload += "\"capacity\":100,";
payload += "\"status\":\"" + String(fill_pct>=91?"FULL":"AVAILABLE") + "\",";
payload += "\"timestamp\":" + String(millis()/1000);
payload += "}";
client.publish("smartbin/discovery/announce", payload.c_str());

// Device data (every 10s)
String data = "{\"fill\":" + String(fill_pct);
data += ",\"lat\":" + String(gps_lat,6);
data += ",\"lon\":" + String(gps_lon,6);
data += ",\"alt\":" + String(gps_alt,1) + "}";
client.publish(("devices/" + mac + "/data").c_str(), data.c_str());

// Subscribe to commands
client.subscribe(("devices/" + mac + "/cmd").c_str());
```

---

## Seed Accounts

After `npm run seed`:

- **Admin**: admin@smartbin.co.tz / Admin@2024!
- **Collector**: amina@smartbin.co.tz / Pass@2024!
- **Collector**: juma@smartbin.co.tz / Pass@2024!

---

## MAC Address Setup

Update each bin's MAC after ESP32 first connects:

```
PUT /api/bins/BIN001
Authorization: Bearer <token>
{ "mac": "your_actual_esp32_mac_here" }
```

Or the server will auto-discover and assign BIN001/BIN002/BIN003 on first MQTT message.
