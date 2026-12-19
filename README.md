# SAFE EYE — Road Hazard Intelligence & Civic Reporting

Dual-portal web application for real-time AI road hazard detection, interactive GPS mapping, and municipal maintenance dispatch.

- **Citizen Reporting Portal:** Live camera & MP4 video hazard detection, GPS tagging, Hazard Inbox, and official report submission.
- **Government Official Console:** Review incoming citizen/unit reports, verify AI evidence, assign repair crews, update hazard status, and export PDF work orders.

---

## Run Locally (Windows / macOS / Linux)

### 1. Prerequisites
- **Node.js 20+** (Node 22+ recommended) and **npm**

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your API keys:
```bash
cp .env.example .env
```

Required keys in `.env`:
```env
GEMINI_API_KEY="your_gemini_api_key"
VITE_GOOGLE_MAPS_API_KEY="your_google_maps_javascript_api_key"
APP_URL="http://localhost:3000"
```

### 4. Start Local Development Server
```bash
npm run dev
```
Open **http://localhost:3000** in your browser.

### 5. Build & Run Production Server Locally
```bash
npm run build
npm start
```
*(On Windows PowerShell, set `NODE_ENV` before starting: `$env:NODE_ENV="production"; node server.ts`)*

---

## Share on Local Network (Wi-Fi / LAN)

The server binds to `0.0.0.0:3000`, so teammates on the same Wi-Fi/LAN can open:
```text
http://<YOUR_COMPUTER_LOCAL_IP>:3000
```
> **Note:** Browsers restrict live camera and GPS access to `localhost` or `https://` URLs. To use live camera capture from another device over the network, access via HTTPS (e.g., via a local reverse proxy/tunnel) or publish the app directly from AI Studio.
