# 🖨️ PrintEase — AI-Powered Print Service Platform

> Connect users to nearby print shops. Upload → AI analyzes → File auto-prints. No shopkeeper intervention needed.

---

## 🏗️ Architecture Overview

```
USER (Browser/Mobile)
        │
        ▼
  React App (Firebase Hosting)
        │
        ├──► Firebase Firestore  (orders, shops, analytics)
        ├──► Firebase Storage    (uploaded files)
        ├──► Firebase Auth       (anonymous auth)
        │
        ▼
  Firebase Cloud Functions
        │
        ├──► Claude AI (document analysis, WhatsApp message generation)
        ├──► Twilio    (WhatsApp to shop + user notifications)
        │
        ▼
  Print Bridge Server (Node.js on shopkeeper's PC/Raspberry Pi)
        │
        ▼
  Physical Printer (via CUPS/IPP)
```

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 📍 Live Shop Map | Google Maps with real-time queue color indicators |
| 🤖 AI Document Analysis | Claude analyzes file, suggests color/paper/sides automatically |
| 🖨️ Auto-Print | File sent directly to printer — zero shopkeeper action |
| 📲 WhatsApp Alerts | Twilio sends formatted messages to shop + user |
| 💰 Auto Pricing | ₹/page calculation with GST, live preview |
| ⏳ Queue Management | Live queue depth, wait time estimation, position tracking |
| 📦 Order Tracking | Real-time status: Queued → Printing → Ready |
| 📊 Admin Dashboard | Revenue, order charts, AI business insights |

---

## 🚀 Deployment Guide

### Prerequisites
- Node.js 18+
- Firebase CLI: `npm install -g firebase-tools`
- A Firebase project (free Blaze plan needed for Cloud Functions)
- Twilio account (WhatsApp sandbox is free to test)
- Anthropic API key
- Google Maps API key (optional but recommended)

---

### Step 1 — Clone & Install

```bash
git clone https://github.com/yourusername/printease.git
cd printease

# Install React app dependencies
npm install

# Install Cloud Functions dependencies
cd functions && npm install && cd ..

# Install print bridge server dependencies
cd api && npm install && cd ..
```

---

### Step 2 — Firebase Setup

```bash
# Login to Firebase
firebase login

# Initialize Firebase in the project
firebase init

# Select: Firestore, Functions, Hosting, Storage, Emulators

# Set your project ID in .firebaserc
```

Create `.firebaserc`:
```json
{
  "projects": {
    "default": "your-firebase-project-id"
  }
}
```

---

### Step 3 — Environment Variables

Copy `.env.example` to `.env.local` and fill in:

```bash
cp .env.example .env.local
```

```env
REACT_APP_FIREBASE_API_KEY=AIza...
REACT_APP_FIREBASE_AUTH_DOMAIN=yourproject.firebaseapp.com
REACT_APP_FIREBASE_PROJECT_ID=yourproject
REACT_APP_FIREBASE_STORAGE_BUCKET=yourproject.appspot.com
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=123456789
REACT_APP_FIREBASE_APP_ID=1:123:web:abc

REACT_APP_GOOGLE_MAPS_API_KEY=AIza...
REACT_APP_ANTHROPIC_API_KEY=sk-ant-...
REACT_APP_PRINT_SERVER_SECRET=your-secret-key-here
```

---

### Step 4 — Set Firebase Cloud Functions Config

```bash
firebase functions:config:set \
  twilio.account_sid="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" \
  twilio.auth_token="your_auth_token" \
  twilio.whatsapp_from="whatsapp:+14155238886" \
  anthropic.api_key="sk-ant-..." \
  printserver.secret="your-secret-key-here"
```

---

### Step 5 — Seed Firestore with Shop Data

```bash
# Download serviceAccountKey.json from Firebase Console → Project Settings → Service Accounts
# Place it in functions/serviceAccountKey.json
node functions/seed.js
```

---

### Step 6 — Deploy Firebase

```bash
# Deploy everything
firebase deploy

# Or deploy individually
firebase deploy --only hosting
firebase deploy --only functions
firebase deploy --only firestore:rules
firebase deploy --only storage
```

---

### Step 7 — Set Up Print Bridge Server (On Shopkeeper's Machine)

The print bridge server must run on the **same machine connected to the printer**.

**Option A: Windows PC**
```bash
cd api
npm install
# Create .env file
echo "PORT=3001" > .env
echo "PRINT_SERVER_SECRET=your-secret-key-here" >> .env
npm start
```

**Option B: Raspberry Pi (recommended for always-on)**
```bash
# Install CUPS
sudo apt-get install cups
sudo usermod -aG lpadmin pi
# Add printer via http://localhost:631

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Clone and run print server
cd api && npm install
npm start

# Run as service (auto-start on boot)
sudo npm install -g pm2
pm2 start print-server.js --name printease
pm2 startup && pm2 save
```

**Option C: Use ngrok to expose local print server**
```bash
# Install ngrok: https://ngrok.com
ngrok http 3001
# Update shop's printServerUrl in Firestore with the ngrok URL
```

---

### Step 8 — Configure Google Maps

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Enable: Maps JavaScript API, Places API, Directions API
3. Create API key with HTTP referrer restrictions
4. Add to `.env.local`: `REACT_APP_GOOGLE_MAPS_API_KEY=AIza...`

---

### Step 9 — Configure Twilio WhatsApp

1. Sign up at [twilio.com](https://twilio.com)
2. Go to Messaging → Try it Out → WhatsApp
3. Follow sandbox setup (text "join <word>" to the Twilio number)
4. For production: apply for WhatsApp Business API
5. Set config with `firebase functions:config:set`

---

## 📁 Project Structure

```
printease/
├── public/                 # Static assets
├── src/
│   ├── App.js              # Root app with context
│   ├── index.js            # Entry point
│   ├── pages/
│   │   ├── HomePage.js     # Landing page
│   │   ├── ShopsPage.js    # Map + shop finder
│   │   ├── OrderPage.js    # Order flow + AI analysis
│   │   ├── TrackingPage.js # Live order tracking
│   │   └── AdminPage.js    # Shopkeeper dashboard
│   ├── components/
│   │   ├── Navbar.js       # Navigation
│   │   └── LoginModal.js   # Sign-in modal
│   ├── lib/
│   │   ├── firebase.js     # Firebase SDK + helpers
│   │   ├── ai.js           # Claude AI integration
│   │   ├── printer.js      # Print logic + pricing
│   │   └── whatsapp.js     # WhatsApp messaging
│   └── styles/
│       └── globals.css     # Global styles
├── functions/
│   ├── index.js            # Cloud Functions
│   ├── seed.js             # Firestore seed data
│   └── package.json
├── api/
│   ├── print-server.js     # Print bridge (runs on shop PC)
│   └── package.json
├── .env.example            # Environment variables template
├── firebase.json           # Firebase config
├── firestore.rules         # Security rules
├── storage.rules           # Storage security rules
└── README.md
```

---

## 💡 How Auto-Print Works

```
1. User uploads file → Firebase Storage
2. Cloud Function triggers (onOrderCreated)
3. Claude AI analyzes document (optional)
4. Function calls shop's Print Bridge Server API
5. Print Bridge downloads file from Storage
6. Sends to printer via CUPS lp command
7. Order status updated to "printing" in Firestore
8. React app shows live status update
9. When done → WhatsApp sent to user: "Your prints are ready!"
```

---

## 💰 Pricing Model

| Type | Rate | Notes |
|------|------|-------|
| B&W A4 | ₹1.00/page | Base rate |
| Color A4 | ₹3.00/page | |
| A3 premium | +₹1.00/page | Added to above |
| Double-sided | −₹0.50/page | Discount |
| GST | 18% | Applied to subtotal |

Rates are per-shop and configurable in Firestore.

---

## 🔒 Security Notes

- Never expose Twilio/Anthropic keys in the frontend
- All API calls go through Firebase Cloud Functions
- Print server uses Bearer token authentication
- Firestore rules restrict access by user/shop
- Files auto-delete after 30 days

---

## 🛠️ Local Development

```bash
# Start React app
npm start

# Start Firebase emulators (separate terminal)
firebase emulators:start

# Start print bridge locally (separate terminal)
cd api && npm start
```

---

## 📞 Support

Built with ❤️ in India 🇮🇳 | PrintEase v1.0.0
