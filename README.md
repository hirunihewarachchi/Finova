# FINOVA – AI-Powered Personal Finance Management App

FINOVA is an AI-powered personal finance management mobile application designed to help users manage their daily financial activities, track expenses, control budgets, and achieve savings goals.

The application combines financial tracking features with Artificial Intelligence to provide personalized financial insights and support better financial decision-making.

## Features

- User Registration and Login
- Firebase Authentication
- Personal Finance Dashboard
- Income and Expense Management
- Transaction Management (Create, Read, Update, Delete)
- Monthly Budget Management
- Savings Goals Tracking
- Financial Analytics and Charts
- AI-Powered Financial Assistant
- AI Receipt Scanning
- User Profile Management
- Password Reset

## Technologies Used

### Mobile Application
- React Native
- Expo
- TypeScript
- Expo Router

### Backend and Database
- Firebase Authentication
- Cloud Firestore
- Firebase Storage
- Node.js
- Express.js

### Artificial Intelligence
- Google Gemini API
- Google GenAI SDK

### Development Tools
- Visual Studio Code
- Git and GitHub
- Expo Go
- EAS Build

## Project Architecture

FINOVA uses a modular architecture with separate components for authentication, services, custom hooks, application screens, and backend APIs.

```text
FINOVA/
├── src/
│   ├── app/
│   ├── components/
│   ├── constants/
│   ├── context/
│   ├── hooks/
│   └── service/
│
├── ai-backend/
│   └── src/
│       ├── middleware/
│       ├── routes/
│       └── services/
│
├── assets/
├── app.json
├── package.json
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate to the Project

```bash
cd Finova-Final_project
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the project root and configure the required Firebase and AI backend settings.

Never commit private API keys or service account credentials.

### 5. Start the Mobile Application

```bash
npx expo start
```

### 6. Start the AI Backend

```bash
cd ai-backend
npm install
npm run dev
```

## AI Integration

FINOVA integrates Google's Gemini AI to provide:

- Financial question answering
- Spending analysis
- Receipt information extraction
- Monthly financial insights

## Currency

The application is designed with Sri Lankan users in mind and uses LKR (Sri Lankan Rupees).

## Project Purpose

This project was developed as a Higher Diploma in Software Engineering final project to demonstrate mobile application development, cloud database integration, backend development, and Artificial Intelligence integration.

## APK Link
https://expo.dev/accounts/hirunihewarachchi/projects/finova-personal-finance/builds/c2a3c0cb-991c-48e7-b017-96f1a3fc8e92

## Author

**Hiruni Nimasha Hewaarachchi**

Software Engineering Student

GitHub: [hirunihewarachchi](https://github.com/hirunihewarachchi)

---

**FINOVA – Manage Your Money Smarter.**
