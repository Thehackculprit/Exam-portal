import Database from "better-sqlite3";
import { randomBytes, createHash } from "crypto";
import { randomUUID } from "crypto";
import session from "express-session";
import createMemoryStore from "memorystore";
import { hashPassword, migrateLegacyPassword } from "./password.js";
import type {
  Admin,
  InsertAdmin,
  Exam,
  InsertExam,
  Question,
  InsertQuestion,
  Token,
  InsertToken,
  Candidate,
  Answer,
  Event,
  GenerateTokenRequest,
  CandidateLoginRequest,
  SubmitAnswerRequest,
} from "@shared/schema";

const MemoryStore = createMemoryStore(session);

export interface IStorage {
  // Admin operations
  getAdmin(id: number): Promise<Admin | undefined>;
  getAdminByEmail(email: string): Promise<Admin | undefined>;
  createAdmin(admin: InsertAdmin): Promise<Admin>;

  // User operations (for auth compatibility)
  getUser(id: number): Promise<Admin | undefined>;
  getUserByUsername(username: string): Promise<Admin | undefined>;
  createUser(user: any): Promise<Admin>;

  // Exam operations
  createExam(exam: InsertExam): Promise<Exam>;
  getExam(id: number): Promise<Exam | undefined>;
  getExams(): Promise<Exam[]>;
  updateExam(id: number, exam: Partial<InsertExam>): Promise<void>;
  deleteExam(id: number): Promise<void>;

  // Question operations
  createQuestion(question: InsertQuestion): Promise<Question>;
  getQuestionsByExam(examId: number): Promise<Question[]>;
  updateQuestion(id: number, question: Partial<InsertQuestion>): Promise<void>;
  deleteQuestion(id: number): Promise<void>;

  // Token operations
  generateToken(request: GenerateTokenRequest): Promise<{ token: string; pin: string }>;
  validateTokenAndPin(request: CandidateLoginRequest): Promise<{ tokenId: number; examId: number } | null>;
  getActiveTokens(): Promise<(Token & { exam_title: string })[]>;
  revokeToken(tokenId: number): Promise<void>;

  // Candidate operations
  startExam(tokenId: number): Promise<number>; // returns candidate_id
  getCandidateByTokenId(tokenId: number): Promise<Candidate | undefined>;
  finishExam(candidateId: number, score: number, correctAnswers: number): Promise<void>;

  // Answer operations
  saveAnswer(candidateId: number, request: SubmitAnswerRequest): Promise<void>;
  getAnswersByCandidate(candidateId: number): Promise<Answer[]>;

  // Event logging
  logEvent(candidateId: number, type: string, details?: any): Promise<void>;
  getEventsByCandidate(candidateId: number): Promise<Event[]>;

  // Reporting
  getExamReport(examId: number): Promise<any>;
  getCandidateReport(candidateId: number): Promise<any>;

  sessionStore: session.SessionStore;
}

export class SQLiteStorage implements IStorage {
  private db: Database.Database;
  public sessionStore: session.SessionStore;

  constructor() {
    this.db = new Database("exam_portal.db");
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000,
    });
    this.initializeTables();
  }

  // Initialize just the database tables synchronously
  private initializeTables() {
    // Create tables
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS exams (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        duration_min INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id INTEGER NOT NULL,
        type TEXT CHECK(type IN ('mcq', 'short_answer')) NOT NULL,
        question_text TEXT NOT NULL,
        options TEXT,
        correct_answer TEXT,
        points INTEGER DEFAULT 1,
        FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token TEXT NOT NULL UNIQUE,
        pin TEXT NOT NULL,
        exam_id INTEGER NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS candidates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token_id INTEGER NOT NULL,
        started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        finished_at DATETIME,
        score INTEGER,
        correct_answers INTEGER,
        FOREIGN KEY (token_id) REFERENCES tokens(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS answers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        candidate_id INTEGER NOT NULL,
        question_id INTEGER NOT NULL,
        answer_text TEXT,
        is_correct BOOLEAN,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE,
        FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        candidate_id INTEGER NOT NULL,
        event_type TEXT NOT NULL,
        event_details TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE
      );
    `);
  }

  // Async initialization for default admin creation/migration
  async initialize() {
    await this.createOrMigrateDefaultAdmin();
  }

  private async createOrMigrateDefaultAdmin() {
    // Create or migrate default admin
    const existingAdmin = this.db.prepare("SELECT * FROM admins WHERE email = ?").get("admin@examportal.com") as Admin | undefined;
    if (!existingAdmin) {
      try {
        // Create new default admin with scrypt hashing
        const hashedPassword = await hashPassword("admin123");
        this.db.prepare("INSERT INTO admins (email, password) VALUES (?, ?)").run("admin@examportal.com", hashedPassword);
        console.log("Default admin created successfully");
      } catch (err) {
        console.error("Error creating default admin:", err);
      }
    } else {
      try {
        // Check if existing admin needs password migration from legacy SHA-256 to scrypt
        const migratedPassword = await migrateLegacyPassword("admin123", existingAdmin.password);
        if (migratedPassword !== existingAdmin.password) {
          this.db.prepare("UPDATE admins SET password = ? WHERE email = ?").run(migratedPassword, "admin@examportal.com");
          console.log("Default admin password migrated to scrypt");
        }
      } catch (err) {
        console.error("Error migrating default admin password:", err);
      }
    }
  }

  // Admin operations
  async getAdmin(id: number): Promise<Admin | undefined> {
    const stmt = this.db.prepare("SELECT * FROM admins WHERE id = ?");
    return stmt.get(id) as Admin | undefined;
  }

  async getAdminByEmail(email: string): Promise<Admin | undefined> {
    const stmt = this.db.prepare("SELECT * FROM admins WHERE email = ?");
    return stmt.get(email) as Admin | undefined;
  }

  async createAdmin(admin: InsertAdmin): Promise<Admin> {
    const stmt = this.db.prepare("INSERT INTO admins (email, password) VALUES (?, ?) RETURNING *");
    return stmt.get(admin.email, admin.password) as Admin;
  }

  // User operations (for auth compatibility) - map to admin operations
  async getUser(id: number): Promise<Admin | undefined> {
    return this.getAdmin(id);
  }

  async getUserByUsername(username: string): Promise<Admin | undefined> {
    return this.getAdminByEmail(username);
  }

  async createUser(user: any): Promise<Admin> {
    return this.createAdmin({
      email: user.username || user.email,
      password: user.password,
    });
  }

  // Exam operations
  async createExam(exam: InsertExam): Promise<Exam> {
    const stmt = this.db.prepare("INSERT INTO exams (title, duration_min, instructions) VALUES (?, ?, ?) RETURNING *");
    return stmt.get(exam.title, exam.duration_min, exam.instructions) as Exam;
  }

  async getExam(id: number): Promise<Exam | undefined> {
    const stmt = this.db.prepare("SELECT * FROM exams WHERE id = ?");
    return stmt.get(id) as Exam | undefined;
  }

  async getExams(): Promise<Exam[]> {
    const stmt = this.db.prepare("SELECT * FROM exams ORDER BY created_at DESC");
    return stmt.all() as Exam[];
  }

  async updateExam(id: number, exam: Partial<InsertExam>): Promise<void> {
    const fields = Object.keys(exam).map(key => `${key} = ?`).join(", ");
    const values = Object.values(exam);
    const stmt = this.db.prepare(`UPDATE exams SET ${fields} WHERE id = ?`);
    stmt.run(...values, id);
  }

  async deleteExam(id: number): Promise<void> {
    const stmt = this.db.prepare("DELETE FROM exams WHERE id = ?");
    stmt.run(id);
  }

  // Question operations
  async createQuestion(question: InsertQuestion): Promise<Question> {
    const stmt = this.db.prepare(`
      INSERT INTO questions (exam_id, type, text, choices_json, correct_answer_json, points, order_index) 
      VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *
    `);
    return stmt.get(
      question.exam_id,
      question.type,
      question.text,
      question.choices_json,
      question.correct_answer_json,
      question.points,
      question.order_index
    ) as Question;
  }

  async getQuestionsByExam(examId: number): Promise<Question[]> {
    const stmt = this.db.prepare("SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index");
    return stmt.all(examId) as Question[];
  }

  async updateQuestion(id: number, question: Partial<InsertQuestion>): Promise<void> {
    const fields = Object.keys(question).map(key => `${key} = ?`).join(", ");
    const values = Object.values(question);
    const stmt = this.db.prepare(`UPDATE questions SET ${fields} WHERE id = ?`);
    stmt.run(...values, id);
  }

  async deleteQuestion(id: number): Promise<void> {
    const stmt = this.db.prepare("DELETE FROM questions WHERE id = ?");
    stmt.run(id);
  }

  // Token operations
  async generateToken(request: GenerateTokenRequest): Promise<{ token: string; pin: string }> {
    const token = `EXAM-${Date.now()}-${randomBytes(4).toString("hex").toUpperCase()}`;
    const pin = Math.floor(1000 + Math.random() * 9000).toString();
    
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const pinHash = createHash("sha256").update(pin).digest("hex");
    
    const expiresAt = new Date(Date.now() + request.expiry_hours * 60 * 60 * 1000).toISOString();
    
    const stmt = this.db.prepare(`
      INSERT INTO tokens (exam_id, token_hash, pin_hash, candidate_name, expires_at) 
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(request.exam_id, tokenHash, pinHash, request.candidate_name, expiresAt);
    
    return { token, pin };
  }

  async validateTokenAndPin(request: CandidateLoginRequest): Promise<{ tokenId: number; examId: number } | null> {
    const tokenHash = createHash("sha256").update(request.token).digest("hex");
    const pinHash = createHash("sha256").update(request.pin).digest("hex");
    
    const stmt = this.db.prepare(`
      SELECT id, exam_id FROM tokens 
      WHERE token_hash = ? AND pin_hash = ? AND used = 0 AND expires_at > datetime('now')
    `);
    const result = stmt.get(tokenHash, pinHash) as { id: number; exam_id: number } | undefined;
    
    if (result) {
      // Mark token as used
      const updateStmt = this.db.prepare("UPDATE tokens SET used = 1 WHERE id = ?");
      updateStmt.run(result.id);
      return { tokenId: result.id, examId: result.exam_id };
    }
    
    return null;
  }

  async getActiveTokens(): Promise<(Token & { exam_title: string })[]> {
    const stmt = this.db.prepare(`
      SELECT t.*, e.title as exam_title 
      FROM tokens t 
      JOIN exams e ON t.exam_id = e.id 
      WHERE t.expires_at > datetime('now') 
      ORDER BY t.created_at DESC
    `);
    return stmt.all() as (Token & { exam_title: string })[];
  }

  async revokeToken(tokenId: number): Promise<void> {
    const stmt = this.db.prepare("UPDATE tokens SET used = 1 WHERE id = ?");
    stmt.run(tokenId);
  }

  // Candidate operations
  async startExam(tokenId: number): Promise<number> {
    const stmt = this.db.prepare("INSERT INTO candidates (token_id) VALUES (?) RETURNING id");
    const result = stmt.get(tokenId) as { id: number };
    return result.id;
  }

  async getCandidateByTokenId(tokenId: number): Promise<Candidate | undefined> {
    const stmt = this.db.prepare("SELECT * FROM candidates WHERE token_id = ?");
    return stmt.get(tokenId) as Candidate | undefined;
  }

  async finishExam(candidateId: number, score: number, correctAnswers: number): Promise<void> {
    const stmt = this.db.prepare(`
      UPDATE candidates 
      SET finished_at = datetime('now'), score = ?, correct_answers = ?, status = 'completed' 
      WHERE id = ?
    `);
    stmt.run(score, correctAnswers, candidateId);
  }

  // Answer operations
  async saveAnswer(candidateId: number, request: SubmitAnswerRequest): Promise<void> {
    const answerJson = JSON.stringify(request.answer);
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO answers (candidate_id, question_id, answer_json) 
      VALUES (?, ?, ?)
    `);
    stmt.run(candidateId, request.question_id, answerJson);
  }

  async getAnswersByCandidate(candidateId: number): Promise<Answer[]> {
    const stmt = this.db.prepare("SELECT * FROM answers WHERE candidate_id = ?");
    return stmt.all(candidateId) as Answer[];
  }

  // Event logging
  async logEvent(candidateId: number, type: string, details?: any): Promise<void> {
    const detailsJson = details ? JSON.stringify(details) : null;
    const stmt = this.db.prepare("INSERT INTO events (candidate_id, type, details_json) VALUES (?, ?, ?)");
    stmt.run(candidateId, type, detailsJson);
  }

  async getEventsByCandidate(candidateId: number): Promise<Event[]> {
    const stmt = this.db.prepare("SELECT * FROM events WHERE candidate_id = ? ORDER BY timestamp DESC");
    return stmt.all(candidateId) as Event[];
  }

  // Reporting
  async getExamReport(examId: number): Promise<any> {
    const examStmt = this.db.prepare("SELECT * FROM exams WHERE id = ?");
    const exam = examStmt.get(examId);

    const candidatesStmt = this.db.prepare(`
      SELECT c.*, t.candidate_name, COUNT(e.id) as security_events
      FROM candidates c
      JOIN tokens t ON c.token_id = t.id
      LEFT JOIN events e ON c.id = e.candidate_id
      WHERE t.exam_id = ?
      GROUP BY c.id
      ORDER BY c.started_at DESC
    `);
    const candidates = candidatesStmt.all(examId);

    const statsStmt = this.db.prepare(`
      SELECT 
        COUNT(*) as total_candidates,
        AVG(score) as avg_score,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_count
      FROM candidates c
      JOIN tokens t ON c.token_id = t.id
      WHERE t.exam_id = ?
    `);
    const stats = statsStmt.get(examId);

    return {
      exam,
      candidates,
      stats
    };
  }

  async getCandidateReport(candidateId: number): Promise<any> {
    const candidateStmt = this.db.prepare(`
      SELECT c.*, t.candidate_name, e.title as exam_title
      FROM candidates c
      JOIN tokens t ON c.token_id = t.id
      JOIN exams e ON t.exam_id = e.id
      WHERE c.id = ?
    `);
    const candidate = candidateStmt.get(candidateId);

    const answersStmt = this.db.prepare(`
      SELECT a.*, q.text as question_text, q.correct_answer_json
      FROM answers a
      JOIN questions q ON a.question_id = q.id
      WHERE a.candidate_id = ?
      ORDER BY q.order_index
    `);
    const answers = answersStmt.all(candidateId);

    const eventsStmt = this.db.prepare("SELECT * FROM events WHERE candidate_id = ? ORDER BY timestamp");
    const events = eventsStmt.all(candidateId);

    return {
      candidate,
      answers,
      events
    };
  }
}

export const storage = new SQLiteStorage();
