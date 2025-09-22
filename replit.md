# Online Exam Portal

## Overview

A comprehensive online examination system designed for secure, proctored testing environments. The application provides a complete solution for exam administration with anti-cheating measures, automated grading, and real-time monitoring capabilities. Built as a full-stack web application with both admin and candidate interfaces, it supports multiple question types, token-based authentication, and comprehensive reporting features.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **React-based SPA**: Single Page Application built with React and TypeScript for type safety
- **Component Library**: Utilizes Radix UI components with shadcn/ui styling system for consistent design
- **State Management**: React Query (TanStack Query) for server state management and caching
- **Routing**: Wouter for lightweight client-side routing with protected route implementation
- **Styling**: Tailwind CSS with CSS variables for theming and responsive design
- **Real-time Communication**: WebSocket integration for live exam monitoring and anti-cheating event transmission

### Backend Architecture
- **Node.js + Express**: RESTful API server with middleware-based architecture
- **Authentication Strategy**: 
  - Passport.js with local strategy for admin authentication
  - JWT-based session management for persistent login
  - Token + PIN authentication system for candidates (no permanent accounts)
- **Database Layer**: Drizzle ORM with SQLite for development and PostgreSQL for production
- **Session Management**: Express sessions with configurable storage backends
- **WebSocket Server**: Integrated WebSocket server for real-time candidate monitoring

### Security Implementation
- **Anti-Cheating Measures**:
  - Tab switch detection and logging
  - Fullscreen exit monitoring
  - Copy/paste prevention and detection
  - Keyboard shortcut blocking (developer tools, system shortcuts)
  - Context menu disabling
  - Real-time event logging via WebSocket
- **Exam Security**:
  - Enforced fullscreen mode during examination
  - Time-limited access tokens with configurable expiration
  - Single-use token system preventing reuse
  - Question randomization per candidate
  - Auto-save functionality to prevent data loss
  - Automatic submission when time expires

### Data Storage Design
- **Multi-Database Support**: Configured for both SQLite (development) and PostgreSQL (production)
- **Schema Design**: 
  - Separate tables for admins, exams, questions, tokens, candidates, answers, and security events
  - Foreign key relationships ensuring data integrity
  - JSON fields for flexible question data (choices, correct answers)
  - Timestamp tracking for audit trails
- **Migration Strategy**: Drizzle Kit for database schema migrations and version control

### Question System
- **Multiple Question Types**: Support for Multiple Choice Questions (MCQ) and Short Answer questions
- **Flexible Answer Storage**: JSON-based answer storage allowing for complex question structures
- **Auto-Grading Engine**: Automatic scoring for MCQ questions with manual review capability for short answers
- **Point System**: Configurable point values per question for weighted scoring

### Token Management System
- **Secure Token Generation**: Cryptographically secure token and PIN generation
- **Expiration Control**: Admin-configurable expiration times for exam access
- **Usage Tracking**: Single-use tokens that are invalidated after exam completion
- **Candidate Mapping**: Direct association between tokens and candidate sessions

## External Dependencies

### Core Framework Dependencies
- **@neondatabase/serverless**: PostgreSQL database connection for production deployment
- **better-sqlite3**: High-performance SQLite driver for development and testing
- **drizzle-orm**: Type-safe SQL query builder and ORM
- **express**: Web application framework for Node.js
- **passport**: Authentication middleware with local strategy support

### Frontend UI Dependencies
- **@radix-ui/react-\***: Comprehensive set of accessible UI primitives
- **@tanstack/react-query**: Powerful data synchronization for React applications
- **wouter**: Minimalist routing library for React
- **tailwindcss**: Utility-first CSS framework for styling
- **class-variance-authority**: Utility for creating variant-based component APIs

### Security and Session Management
- **express-session**: Session middleware for Express applications
- **connect-pg-simple**: PostgreSQL session store for production environments
- **bcrypt**: Password hashing library for secure credential storage
- **crypto**: Built-in Node.js cryptographic functionality for token generation

### Real-time Communication
- **ws**: WebSocket library for real-time bidirectional communication
- **WebSocket API**: Browser-native WebSocket implementation for client-side connections

### Development and Build Tools
- **vite**: Fast build tool and development server
- **typescript**: Static type checking for JavaScript
- **tsx**: TypeScript execution environment for Node.js
- **esbuild**: Fast JavaScript bundler for production builds
- **drizzle-kit**: Database migration and introspection toolkit

### Utility Libraries
- **date-fns**: Modern JavaScript date utility library
- **clsx**: Utility for constructing className strings conditionally
- **nanoid**: Unique ID generator for various application needs
- **zod**: TypeScript schema validation library