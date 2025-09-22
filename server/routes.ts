import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import {
  insertExamSchema,
  insertQuestionSchema,
  generateTokenRequestSchema,
  candidateLoginSchema,
  submitAnswerSchema,
} from "@shared/schema";

// Extend session interface to include custom properties
declare module "express-session" {
  interface SessionData {
    candidateId?: number;
    examId?: number;
    tokenId?: number;
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  setupAuth(app);

  // Admin exam management routes
  app.post("/api/admin/exams", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const examData = insertExamSchema.parse(req.body);
      const exam = await storage.createExam(examData);
      res.json(exam);
    } catch (error) {
      res.status(400).json({ error: "Invalid exam data" });
    }
  });

  app.get("/api/admin/exams", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const exams = await storage.getExams();
      res.json(exams);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch exams" });
    }
  });

  app.get("/api/admin/exams/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const exam = await storage.getExam(parseInt(req.params.id));
      if (!exam) return res.status(404).json({ error: "Exam not found" });
      res.json(exam);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch exam" });
    }
  });

  app.put("/api/admin/exams/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const examData = insertExamSchema.partial().parse(req.body);
      await storage.updateExam(parseInt(req.params.id), examData);
      res.json({ success: true });
    } catch (error) {
      res.status(400).json({ error: "Invalid exam data" });
    }
  });

  app.delete("/api/admin/exams/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      await storage.deleteExam(parseInt(req.params.id));
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete exam" });
    }
  });

  // Question management routes
  app.post("/api/admin/exams/:examId/questions", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const questionData = insertQuestionSchema.parse({
        ...req.body,
        exam_id: parseInt(req.params.examId),
      });
      const question = await storage.createQuestion(questionData);
      res.json(question);
    } catch (error) {
      res.status(400).json({ error: "Invalid question data" });
    }
  });

  app.get("/api/admin/exams/:examId/questions", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const questions = await storage.getQuestionsByExam(parseInt(req.params.examId));
      res.json(questions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch questions" });
    }
  });

  app.put("/api/admin/questions/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const questionData = insertQuestionSchema.partial().parse(req.body);
      await storage.updateQuestion(parseInt(req.params.id), questionData);
      res.json({ success: true });
    } catch (error) {
      res.status(400).json({ error: "Invalid question data" });
    }
  });

  app.delete("/api/admin/questions/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      await storage.deleteQuestion(parseInt(req.params.id));
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete question" });
    }
  });

  // Token generation routes
  app.post("/api/admin/generate-token", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const tokenRequest = generateTokenRequestSchema.parse(req.body);
      const credentials = await storage.generateToken(tokenRequest);
      res.json(credentials);
    } catch (error) {
      res.status(400).json({ error: "Invalid token request" });
    }
  });

  app.get("/api/admin/tokens", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const tokens = await storage.getActiveTokens();
      res.json(tokens);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tokens" });
    }
  });

  app.post("/api/admin/tokens/:id/revoke", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      await storage.revokeToken(parseInt(req.params.id));
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to revoke token" });
    }
  });

  // Reports routes
  app.get("/api/admin/reports/:examId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const report = await storage.getExamReport(parseInt(req.params.examId));
      res.json(report);
    } catch (error) {
      res.status(500).json({ error: "Failed to generate report" });
    }
  });

  app.get("/api/admin/candidate-report/:candidateId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const report = await storage.getCandidateReport(parseInt(req.params.candidateId));
      res.json(report);
    } catch (error) {
      res.status(500).json({ error: "Failed to generate candidate report" });
    }
  });

  // Candidate routes
  app.post("/api/candidate/login", async (req, res) => {
    try {
      const loginData = candidateLoginSchema.parse(req.body);
      const validation = await storage.validateTokenAndPin(loginData);
      
      if (!validation) {
        return res.status(401).json({ error: "Invalid token or PIN" });
      }
      
      const candidateId = await storage.startExam(validation.tokenId);
      
      // Store candidate session
      req.session.candidateId = candidateId;
      req.session.examId = validation.examId;
      req.session.tokenId = validation.tokenId;
      
      res.json({ 
        candidateId, 
        examId: validation.examId,
        message: "Exam started successfully" 
      });
    } catch (error) {
      res.status(400).json({ error: "Invalid login data" });
    }
  });

  app.get("/api/candidate/exam", async (req, res) => {
    if (!req.session.candidateId) return res.sendStatus(401);
    
    try {
      const exam = await storage.getExam(req.session.examId!);
      const questions = await storage.getQuestionsByExam(req.session.examId!);
      
      // Randomize question order for this candidate
      const shuffledQuestions = questions
        .map(q => ({ ...q, choices_json: q.choices_json ? JSON.parse(q.choices_json) : null }))
        .sort(() => Math.random() - 0.5);
      
      res.json({
        exam,
        questions: shuffledQuestions.map(q => ({
          id: q.id,
          type: q.type,
          text: q.text,
          choices: q.choices_json,
          points: q.points,
        }))
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch exam" });
    }
  });

  app.post("/api/candidate/answer", async (req, res) => {
    if (!req.session.candidateId) return res.sendStatus(401);
    
    try {
      const answerData = submitAnswerSchema.parse(req.body);
      await storage.saveAnswer(req.session.candidateId, answerData);
      res.json({ success: true });
    } catch (error) {
      res.status(400).json({ error: "Invalid answer data" });
    }
  });

  app.post("/api/candidate/submit", async (req, res) => {
    if (!req.session.candidateId) return res.sendStatus(401);
    
    try {
      // Calculate score
      const answers = await storage.getAnswersByCandidate(req.session.candidateId);
      const questions = await storage.getQuestionsByExam(req.session.examId!);
      
      let correctAnswers = 0;
      for (const answer of answers) {
        const question = questions.find(q => q.id === answer.question_id);
        if (question && question.correct_answer_json) {
          const correctAnswer = JSON.parse(question.correct_answer_json);
          const candidateAnswer = JSON.parse(answer.answer_json || "null");
          
          if (JSON.stringify(correctAnswer) === JSON.stringify(candidateAnswer)) {
            correctAnswers++;
          }
        }
      }
      
      const score = Math.round((correctAnswers / questions.length) * 100);
      
      await storage.finishExam(req.session.candidateId, score, correctAnswers);
      
      // Clear session
      req.session.candidateId = undefined;
      req.session.examId = undefined;
      req.session.tokenId = undefined;
      
      res.json({ 
        score,
        correctAnswers,
        totalQuestions: questions.length,
        message: "Exam submitted successfully"
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to submit exam" });
    }
  });

  app.get("/api/candidate/session", (req, res) => {
    if (!req.session.candidateId) {
      return res.json({ authenticated: false });
    }
    
    res.json({
      authenticated: true,
      candidateId: req.session.candidateId,
      examId: req.session.examId,
    });
  });

  const httpServer = createServer(app);

  // WebSocket server for real-time anti-cheating event logging
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws: WebSocket, req) => {
    console.log('WebSocket client connected');

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (message.type === 'security_event' && message.candidateId) {
          await storage.logEvent(
            message.candidateId,
            message.eventType,
            message.details
          );
          
          console.log(`Security event logged: ${message.eventType} for candidate ${message.candidateId}`);
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      console.log('WebSocket client disconnected');
    });
  });

  return httpServer;
}
