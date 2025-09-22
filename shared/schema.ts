import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, blob } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const admins = sqliteTable("admins", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
});

export const exams = sqliteTable("exams", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  duration_min: integer("duration_min").notNull(),
  instructions: text("instructions"),
  created_at: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  status: text("status").notNull().default("draft"), // draft, active, archived
});

export const questions = sqliteTable("questions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  exam_id: integer("exam_id").notNull().references(() => exams.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // mcq, short_answer
  text: text("text").notNull(),
  choices_json: text("choices_json"), // JSON array for MCQ options
  correct_answer_json: text("correct_answer_json"), // JSON for correct answer(s)
  points: integer("points").notNull().default(1),
  order_index: integer("order_index").notNull(),
});

export const tokens = sqliteTable("tokens", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  exam_id: integer("exam_id").notNull().references(() => exams.id, { onDelete: "cascade" }),
  token_hash: text("token_hash").notNull().unique(),
  pin_hash: text("pin_hash").notNull(),
  candidate_name: text("candidate_name").notNull(),
  expires_at: text("expires_at").notNull(),
  used: integer("used").notNull().default(0), // 0 = false, 1 = true
  created_at: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const candidates = sqliteTable("candidates", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  token_id: integer("token_id").notNull().references(() => tokens.id, { onDelete: "cascade" }),
  started_at: text("started_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  finished_at: text("finished_at"),
  score: integer("score"), // percentage score
  total_questions: integer("total_questions"),
  correct_answers: integer("correct_answers"),
  status: text("status").notNull().default("in_progress"), // in_progress, completed, abandoned
});

export const answers = sqliteTable("answers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  candidate_id: integer("candidate_id").notNull().references(() => candidates.id, { onDelete: "cascade" }),
  question_id: integer("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
  answer_json: text("answer_json"), // JSON for the answer data
  saved_at: text("saved_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const events = sqliteTable("events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  candidate_id: integer("candidate_id").notNull().references(() => candidates.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // tab_switch, fullscreen_exit, copy_paste, webcam_snapshot
  details_json: text("details_json"), // JSON for additional event data
  timestamp: text("timestamp").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Insert schemas
export const insertAdminSchema = createInsertSchema(admins).pick({
  email: true,
  password: true,
}).extend({
  username: z.string().min(1), // Add username alias for email
});

// User types for authentication (using admin table for now)
export type User = typeof admins.$inferSelect;
export type InsertUser = z.infer<typeof insertAdminSchema>;
export const insertUserSchema = insertAdminSchema;

export const insertExamSchema = createInsertSchema(exams).pick({
  title: true,
  duration_min: true,
  instructions: true,
});

export const insertQuestionSchema = createInsertSchema(questions).pick({
  exam_id: true,
  type: true,
  text: true,
  choices_json: true,
  correct_answer_json: true,
  points: true,
  order_index: true,
});

export const insertTokenSchema = createInsertSchema(tokens).pick({
  exam_id: true,
  candidate_name: true,
});

export const insertAnswerSchema = createInsertSchema(answers).pick({
  candidate_id: true,
  question_id: true,
  answer_json: true,
});

export const insertEventSchema = createInsertSchema(events).pick({
  candidate_id: true,
  type: true,
  details_json: true,
});

// Types
export type InsertAdmin = z.infer<typeof insertAdminSchema>;
export type Admin = typeof admins.$inferSelect;
export type InsertExam = z.infer<typeof insertExamSchema>;
export type Exam = typeof exams.$inferSelect;
export type InsertQuestion = z.infer<typeof insertQuestionSchema>;
export type Question = typeof questions.$inferSelect;
export type InsertToken = z.infer<typeof insertTokenSchema>;
export type Token = typeof tokens.$inferSelect;
export type Candidate = typeof candidates.$inferSelect;
export type Answer = typeof answers.$inferSelect;
export type Event = typeof events.$inferSelect;

// Additional schemas for API validation
export const candidateLoginSchema = z.object({
  token: z.string().min(1),
  pin: z.string().length(4),
});

export const submitAnswerSchema = z.object({
  question_id: z.number(),
  answer: z.union([z.string(), z.array(z.string())]),
});

export const generateTokenRequestSchema = z.object({
  exam_id: z.number(),
  candidate_name: z.string().min(1),
  expiry_hours: z.number().min(1).max(168), // max 1 week
});

export type CandidateLoginRequest = z.infer<typeof candidateLoginSchema>;
export type SubmitAnswerRequest = z.infer<typeof submitAnswerSchema>;
export type GenerateTokenRequest = z.infer<typeof generateTokenRequestSchema>;
