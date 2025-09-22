# Online Exam Portal

A comprehensive online examination system with admin management, secure candidate access, anti-cheating measures, and automated grading capabilities.

## Features

### Admin Features
- **Secure Authentication**: Admin login with session management
- **Exam Management**: Create, edit, and manage exams with multiple question types
- **Question Builder**: Support for Multiple Choice Questions (MCQ) and Short Answer questions
- **Token Generation**: Create secure, time-limited access tokens for candidates
- **Real-time Monitoring**: Track candidate activities and security events
- **Comprehensive Reports**: View detailed analytics, scores, and anti-cheating logs
- **Dashboard Analytics**: Overview of exam statistics and candidate performance

### Candidate Features
- **Secure Login**: Token + PIN based authentication (no permanent accounts)
- **Timed Exams**: Automatic countdown with forced submission when time expires
- **Fullscreen Mode**: Enforced fullscreen examination environment
- **Question Navigation**: Easy navigation between questions with status indicators
- **Auto-save**: Automatic saving of answers as candidates type
- **Anti-cheating Detection**: Real-time monitoring of suspicious activities

### Security Features
- **Tab Switch Detection**: Logs when candidates switch browser tabs
- **Fullscreen Exit Monitoring**: Detects and logs fullscreen violations
- **Copy/Paste Prevention**: Prevents and logs copy/paste attempts
- **Keyboard Shortcuts Blocking**: Disables developer tools and system shortcuts
- **Context Menu Disabling**: Prevents right-click context menu access
- **Real-time Event Logging**: WebSocket-based security event transmission
- **Session Management**: Secure JWT-based session handling

### Technical Features
- **SQLite Database**: Built-in database with no external setup required
- **Auto-grading**: Automatic scoring for MCQ questions
- **Question Randomization**: Shuffled question order per candidate
- **Responsive Design**: Works on desktop and tablet devices
- **Real-time Updates**: WebSocket integration for live monitoring

## Tech Stack

### Backend
- **Node.js + Express**: Server framework
- **SQLite + better-sqlite3**: Database with file-based storage
- **Passport.js**: Authentication middleware
- **WebSocket (ws)**: Real-time communication
- **bcrypt**: Password hashing
- **express-session**: Session management

### Frontend
- **React 18**: Modern React with hooks
- **TypeScript**: Type-safe development
- **Tailwind CSS**: Utility-first styling
- **shadcn/ui**: Component library
- **TanStack Query**: Data fetching and state management
- **Wouter**: Lightweight routing
- **WebSocket API**: Real-time communication

## Getting Started

### Prerequisites
- Node.js 18+ installed
- npm or yarn package manager

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd online-exam-portal
   ```

2. **Install dependencies**
   ```bash
   npm install
   