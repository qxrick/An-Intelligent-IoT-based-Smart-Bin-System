# SmartBin System: Real-Time Notifications & SMS Configuration Guide

This guide explains how to configure your current Android SMS Gateway to operate in near real-time, how to solve network restrictions, and how to upgrade to professional cloud-based real-time notification systems.

---

## 📱 Section 1: Optimizing the Android SMS Gateway for Real-Time

If you are using an Android phone with a Tanzanian SIM card (Vodacom, Tigo, Airtel, Halotel) as a local gateway, follow these settings to prevent delays and offline timeouts.

### 1. Network Topology (Same LAN)
*   **The Rule:** The Node.js server and the Android phone must be connected to the **same Wi-Fi router or subnet**.
*   **Verification:** Try pinging the Android phone's IP address from the server computer terminal:
    ```bash
    ping 192.168.1.15
    ```

### 2. Configure a Static IP for the Phone
By default, routers assign dynamic IPs via DHCP. If the phone disconnects and reconnects, its IP address might change (e.g., from `192.168.1.15` to `192.168.1.18`), which breaks the server connection.
*   **Fix:** Open your Wi-Fi router's admin panel, find the **DHCP Reservation** or **Static IP** settings, and bind the Android phone's MAC address to a fixed IP (e.g., `192.168.1.15`).
*   **Alternative (On Phone):** In Android Wi-Fi settings, modify the connection properties, change IP Settings from `DHCP` to `Static`, and type in the desired IP address manually.

### 3. Disable Android Battery Optimization (Critical)
Android aggressively puts background apps and Wi-Fi cards to sleep to save power, causing the gateway app to shut down or delay messages by minutes.
*   **Fix:** On the Android phone:
    1. Go to **Settings > Apps > SMS Gateway App** (the app you are running).
    2. Tap **Battery** or **Power Management**.
    3. Change settings to **Unrestricted** (or disable "Optimise battery usage").
    4. Ensure "Keep Wi-Fi on during sleep" is enabled in Android system settings.

### 4. Enable "Keep Awake / Wake Lock" in the Gateway App
*   Open the gateway app and search for settings like **Keep CPU Awake**, **Acquire WakeLock**, or **Run Foreground Service**. Enable these options.

### 5. Exposing Local Gateway to Cloud Servers (Ngrok Tunneling)
If your Node.js server is hosted on a cloud provider (e.g., Render, Heroku, AWS), it **cannot** reach a local IP address like `192.168.1.15`.
*   **Solution:** Use **Ngrok** to create a secure tunnel to your local Android phone.
    1. Download and install Ngrok on a computer running on the same local network as the phone.
    2. Run the following command in terminal:
       ```bash
       ngrok http 192.168.1.15:8080
       ```
    3. Ngrok will output a public HTTPS URL (e.g., `https://abc-123.ngrok-free.app`).
    4. Go to your SmartBin Dashboard settings panel, and configure the SMS Gateway settings:
       *   **Gateway IP/Host:** `abc-123.ngrok-free.app` (leave out the `https://`)
       *   **Port:** `443` (for HTTPS)
       *   **Endpoint:** `/send/sms`
       *   **Protocol:** Ensure you use the HTTPS route.

---

## ⚡ Section 2: Leveraging WebSockets (Socket.IO) for Instant Real-Time Reactions

SMS has inherent carrier delays (typically 2–10 seconds). For instant dashboard updates, the application utilizes **WebSockets (Socket.IO)**.

When a bin triggers an event (e.g. gets full, locked, or goes offline):
1. The hardware publishes an MQTT message or POSTs to `/api/iot/bin-data`.
2. The server processes the event and instantly broadcasts a WebSocket message:
   ```javascript
   // backend/services/notificationService.js
   emitAlert(notif); // Instantly pushes to the dashboard
   ```
3. The React dashboard receives the event inside `frontend/src/components/SmsGateway.jsx` or main app context in milliseconds, triggering immediate sound alerts and popup notifications.

To verify your WebSockets are running in real-time, inspect your browser's Developer Tools Console (`F12`), go to the **Network** tab, filter by **WS** (WebSockets), and check that `/socket.io/` maintains a `101 Switching Protocols` active connection.

---

## 🚀 Section 3: Upgrading to Professional Real-Time SMS Services

For enterprise-grade reliability (99.9% uptime and <2s delivery), you should transition from a local Android phone to a cloud-based SMS service.

### Option A: Africa's Talking (Highly Recommended for Tanzania/UDOM)
Africa's Talking is the primary choice for telecommunication integrations in East Africa (Vodacom, Tigo, Airtel, Halotel).

#### 1. Setup
1. Register for an account at [africastalking.com](https://africastalking.com).
2. Obtain your **API Key** and **Username** (use `sandbox` for testing).
3. Install the package in the backend:
   ```bash
   npm install africastalking --prefix backend
   ```

#### 2. Code Integration
Replace the contents of [smsService.js](file:///C:/Users/marik/OneDrive/Documents/grp_09/update/smartbin-workspace/backend/services/smsService.js#L35-L66) with this code:

```javascript
const africastalking = require('africastalking')({
  apiKey: process.env.AT_API_KEY || 'your_api_key_here',
  username: process.env.AT_USERNAME || 'sandbox'
});
const sms = africastalking.SMS;

const postToGateway = async (ip, port, endpoint, phoneNumber, message) => {
  try {
    // Tanzanian numbers must start with +255
    let formattedPhone = phoneNumber.trim();
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '+255' + formattedPhone.substring(1);
    }

    const result = await sms.send({
      to: [formattedPhone],
      message: message,
      enqueue: true // Enqueue for faster API response
    });

    return {
      success: true,
      statusCode: 200,
      response: JSON.stringify(result)
    };
  } catch (err) {
    throw new Error(`Africa's Talking error: ${err.message}`);
  }
};
```

---

### Option B: Twilio (Global Standard)
Twilio provides robust international delivery.

#### 1. Setup
1. Register at [twilio.com](https://twilio.com).
2. Obtain **Account SID**, **Auth Token**, and a **Twilio Phone Number**.
3. Install the package:
   ```bash
   npm install twilio --prefix backend
   ```

#### 2. Code Integration
Replace the contents of [smsService.js](file:///C:/Users/marik/OneDrive/Documents/grp_09/update/smartbin-workspace/backend/services/smsService.js#L35-L66) with:

```javascript
const twilio = require('twilio');

const postToGateway = async (ip, port, endpoint, phoneNumber, message) => {
  try {
    const client = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );

    const response = await client.messages.create({
      body: message,
      to: phoneNumber,
      from: process.env.TWILIO_PHONE_NUMBER
    });

    return {
      success: true,
      statusCode: 200,
      response: response.sid
    };
  } catch (err) {
    throw new Error(`Twilio error: ${err.message}`);
  }
};
```
