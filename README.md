# 🎉 EventPro — AI Multilingual Voice Bot for Event Management

An AI-powered event management system with a smart voice bot that automatically calls customers after booking, detects their spoken language, and confirms orders using natural conversation.

---

## 🚀 Features

- **🔐 Secure Authentication** — JWT-based login/register for users and admins
- **🎈 3 Event Services** — Balloon Decoration, Wedding Planning, Photography
- **📸 Image Upload** — Reference photo upload via Cloudinary
- **🤖 AI Voice Bot** — Auto-calls customer 5 minutes after booking
- **🌐 Multilingual** — Detects & responds in English, Hindi, Kannada, Marathi, Hinglish
- **🧠 Intent Detection** — Understands "Yes/Haan/Ho/Howdu" and "No/Nahi/Illa/Nako"
- **📊 Admin Dashboard** — Real-time stats, charts, booking management
- **⚡ Real-time Updates** — Socket.IO for live admin notifications

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React.js, React Router, Recharts, Socket.IO Client |
| Backend | Node.js, Express.js |
| Database | MongoDB + Mongoose |
| Auth | JWT + bcryptjs |
| Voice Calls | Twilio Programmable Voice |
| AI/NLP | OpenAI GPT-4o-mini |
| Image Upload | Cloudinary |
| Real-time | Socket.IO |

---

## 📦 Project Structure

```
event-management-voice-bot/
├── backend/
│   ├── src/
│   │   ├── config/          # DB, Socket.IO, Cloudinary
│   │   ├── controllers/     # Auth, Booking, Admin
│   │   ├── middleware/      # JWT auth middleware
│   │   ├── models/          # User, Booking schemas
│   │   ├── routes/          # API routes
│   │   ├── services/        # Voice call, AI conversation
│   │   ├── utils/           # Seed admin
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # Layout components
│   │   ├── context/         # Auth, Socket contexts
│   │   ├── pages/           # All page components
│   │   └── services/        # Axios API client
│   └── package.json
└── README.md
```

---

## ⚙️ Setup Instructions

### 1. Clone & Install

```bash
# Install all dependencies
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment

```bash
cd backend
cp .env.example .env
# Edit .env with your credentials
```

Required environment variables:

| Variable | Description |
|----------|-------------|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret key for JWT tokens |
| `TWILIO_ACCOUNT_SID` | Twilio Account SID |
| `TWILIO_AUTH_TOKEN` | Twilio Auth Token |
| `TWILIO_PHONE_NUMBER` | Your Twilio phone number |
| `OPENAI_API_KEY` | OpenAI API key |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `APP_URL` | Your public URL (for Twilio webhooks) |

### 3. Start Development Servers

**Backend:**
```bash
cd backend
npm run dev
# Runs on http://localhost:5000
```

**Frontend:**
```bash
cd frontend
npm start
# Runs on http://localhost:3000
```

### 4. Twilio Webhook Setup

For real voice calls, expose your backend with ngrok:

```bash
ngrok http 5000
# Copy the HTTPS URL to APP_URL in .env
```

Twilio will call: `https://your-ngrok-url.ngrok.io/api/voice/incoming/:bookingId`

---

## 🎭 Demo Mode (No API Keys Required)

The system works without Twilio/OpenAI configured:

- **Voice calls are simulated** — After 5 minutes, a simulated call runs with random language detection
- **Language detection falls back** to rule-based detection
- **Image upload falls back** to local preview if Cloudinary not configured

---

## 👤 Default Admin Credentials

```
Email: admin@eventmanagement.com
Password: Admin@123456
```

---

## 📞 AI Voice Bot Flow

```
1. Customer books a service
2. System schedules call in 5 minutes
3. Twilio calls customer phone
4. Bot greets in English
5. Customer responds in any language
6. OpenAI detects language + intent
7. Bot responds in detected language
8. Booking status updated (confirmed/rejected)
9. Admin dashboard updates in real-time
```

### Supported Languages

| Language | Confirm Words | Reject Words |
|----------|--------------|-------------|
| English | Yes, Sure, OK | No, Cancel |
| Hindi | Haan, Bilkul, Theek | Nahi, Nai |
| Kannada | Howdu, Sari | Illa, Agalla |
| Marathi | Ho, Theek | Nako, Nahi |
| Hinglish | Haan, OK | Nahi, No |

---

## 🔌 API Endpoints

### Auth
- `POST /api/auth/register` — Register user
- `POST /api/auth/login` — Login
- `GET /api/auth/me` — Get current user

### Bookings
- `POST /api/bookings` — Create booking
- `GET /api/bookings/my-bookings` — User's bookings
- `GET /api/bookings/:id` — Single booking

### Admin
- `GET /api/admin/bookings` — All bookings (with filters)
- `GET /api/admin/stats` — Dashboard stats
- `GET /api/admin/bookings/:id` — Booking detail
- `PATCH /api/admin/bookings/:id/status` — Update status

### Voice (Twilio Webhooks)
- `POST /api/voice/incoming/:bookingId` — Initial call
- `POST /api/voice/response/:bookingId` — Handle speech
- `POST /api/voice/requirements/:bookingId` — Capture requirements
- `POST /api/voice/status/:bookingId` — Call status callback

### Upload
- `POST /api/upload/image` — Upload reference image

---

## 🏆 Key Innovation

1. **No keypad interaction** — Pure AI conversation, no "Press 1 for English"
2. **Real-time language detection** — Switches language mid-conversation
3. **Intent understanding** — Handles mixed languages (Hinglish)
4. **Voice requirements capture** — Extracts spoken requirements to database
5. **Full admin visibility** — Every interaction tracked and displayed
