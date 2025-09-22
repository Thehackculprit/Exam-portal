import { useState, useEffect, useCallback, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Clock, Check, AlertTriangle, Flag, Eraser, ChevronLeft, ChevronRight } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useWebSocket } from "@/hooks/use-websocket";

interface ExamData {
  exam: {
    id: number;
    title: string;
    duration_min: number;
    instructions?: string;
  };
  questions: Array<{
    id: number;
    type: "mcq" | "short_answer";
    text: string;
    choices?: string[];
    points: number;
  }>;
}

interface Answer {
  question_id: number;
  answer: string | string[];
}

export default function ExamInterface() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Set<number>>(new Set());
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showFullscreenWarning, setShowFullscreenWarning] = useState(false);
  const [showAntiCheatWarning, setShowAntiCheatWarning] = useState(false);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [candidateId, setCandidateId] = useState<number | null>(null);
  const [examStartTime, setExamStartTime] = useState<Date | null>(null);
  const examContainerRef = useRef<HTMLDivElement>(null);
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout>();
  const timerRef = useRef<NodeJS.Timeout>();

  // Check candidate session
  const { data: session } = useQuery({
    queryKey: ["/api/candidate/session"],
    retry: false,
  });

  // Fetch exam data
  const { data: examData, isLoading } = useQuery<ExamData>({
    queryKey: ["/api/candidate/exam"],
    enabled: !!session?.authenticated,
    retry: false,
  });

  // WebSocket for security event logging
  const { sendMessage, isConnected } = useWebSocket();

  // Auto-save mutation
  const saveAnswerMutation = useMutation({
    mutationFn: async (answerData: { question_id: number; answer: string | string[] }) => {
      await apiRequest("POST", "/api/candidate/answer", answerData);
    },
  });

  // Submit exam mutation
  const submitExamMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/candidate/submit");
      return await res.json();
    },
    onSuccess: (result) => {
      toast({
        title: "Exam Submitted",
        description: `Your score: ${result.score}% (${result.correctAnswers}/${result.totalQuestions} correct)`,
      });
      setLocation("/candidate/login");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to submit exam",
        variant: "destructive",
      });
    },
  });

  // Initialize exam session
  useEffect(() => {
    if (!session?.authenticated) {
      setLocation("/candidate/login");
      return;
    }

    if (session.candidateId) {
      setCandidateId(session.candidateId);
    }

    if (examData?.exam) {
      const duration = examData.exam.duration_min * 60; // Convert to seconds
      setTimeRemaining(duration);
      setExamStartTime(new Date());
      
      // Enter fullscreen
      enterFullscreen();
    }
  }, [session, examData, setLocation]);

  // Timer countdown
  useEffect(() => {
    if (timeRemaining > 0) {
      timerRef.current = setTimeout(() => {
        setTimeRemaining(timeRemaining - 1);
      }, 1000);
    } else if (timeRemaining === 0 && examData) {
      // Auto-submit when time expires
      handleSubmitExam();
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [timeRemaining, examData]);

  // Fullscreen detection
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!document.fullscreenElement;
      setIsFullscreen(isCurrentlyFullscreen);
      
      if (!isCurrentlyFullscreen && examData && candidateId) {
        logSecurityEvent("fullscreen_exit", { timestamp: new Date().toISOString() });
        setShowFullscreenWarning(true);
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, [examData, candidateId]);

  // Visibility change detection (tab switching)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && examData && candidateId) {
        logSecurityEvent("tab_switch", { 
          timestamp: new Date().toISOString(),
          hidden: true 
        });
        showAntiCheatWarningMessage();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [examData, candidateId]);

  // Keyboard event detection (copy/paste prevention)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent copy, paste, cut, and other suspicious key combinations
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === "c" || e.key === "v" || e.key === "x" || e.key === "a" || e.key === "s")
      ) {
        e.preventDefault();
        if (candidateId) {
          logSecurityEvent("copy_paste_attempt", {
            key: e.key,
            ctrlKey: e.ctrlKey,
            metaKey: e.metaKey,
            timestamp: new Date().toISOString(),
          });
          showAntiCheatWarningMessage();
        }
      }

      // Prevent F12, Ctrl+Shift+I, etc.
      if (
        e.key === "F12" ||
        (e.ctrlKey && e.shiftKey && e.key === "I") ||
        (e.ctrlKey && e.shiftKey && e.key === "C") ||
        (e.ctrlKey && e.key === "u")
      ) {
        e.preventDefault();
        if (candidateId) {
          logSecurityEvent("dev_tools_attempt", {
            key: e.key,
            timestamp: new Date().toISOString(),
          });
          showAntiCheatWarningMessage();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [candidateId]);

  // Context menu prevention
  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      if (candidateId) {
        logSecurityEvent("context_menu_attempt", {
          timestamp: new Date().toISOString(),
        });
      }
    };

    document.addEventListener("contextmenu", handleContextMenu);
    return () => document.removeEventListener("contextmenu", handleContextMenu);
  }, [candidateId]);

  const logSecurityEvent = useCallback((eventType: string, details: any) => {
    if (candidateId && isConnected) {
      sendMessage({
        type: "security_event",
        candidateId,
        eventType,
        details,
      });
    }
  }, [candidateId, isConnected, sendMessage]);

  const showAntiCheatWarningMessage = () => {
    setShowAntiCheatWarning(true);
    setTimeout(() => setShowAntiCheatWarning(false), 5000);
  };

  const enterFullscreen = async () => {
    try {
      if (examContainerRef.current && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (error) {
      console.error("Failed to enter fullscreen:", error);
    }
  };

  const handleAnswerChange = (questionId: number, answer: string | string[]) => {
    const answerData = { question_id: questionId, answer };
    setAnswers(prev => ({ ...prev, [questionId]: answerData }));

    // Auto-save with debounce
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    autoSaveTimeoutRef.current = setTimeout(() => {
      saveAnswerMutation.mutate(answerData);
    }, 1000);
  };

  const handleFlagQuestion = () => {
    if (examData?.questions[currentQuestionIndex]) {
      const questionId = examData.questions[currentQuestionIndex].id;
      setFlaggedQuestions(prev => {
        const newSet = new Set(prev);
        if (newSet.has(questionId)) {
          newSet.delete(questionId);
        } else {
          newSet.add(questionId);
        }
        return newSet;
      });
    }
  };

  const handleClearAnswer = () => {
    if (examData?.questions[currentQuestionIndex]) {
      const questionId = examData.questions[currentQuestionIndex].id;
      handleAnswerChange(questionId, "");
    }
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < (examData?.questions.length || 0) - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const handlePreviousQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  const handleSubmitExam = () => {
    if (examData?.questions.length === 0) return;
    
    // Check if all questions are answered
    const answeredCount = Object.keys(answers).length;
    const totalQuestions = examData?.questions.length || 0;
    
    if (answeredCount < totalQuestions) {
      setShowSubmitDialog(true);
    } else {
      submitExamMutation.mutate();
    }
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const getQuestionStatus = (questionId: number) => {
    if (answers[questionId]) return "answered";
    if (flaggedQuestions.has(questionId)) return "flagged";
    return "unanswered";
  };

  const getCurrentAnswer = () => {
    if (!examData?.questions[currentQuestionIndex]) return "";
    const questionId = examData.questions[currentQuestionIndex].id;
    return answers[questionId]?.answer || "";
  };

  // Redirect if not authenticated
  if (!session?.authenticated) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Loading exam...</p>
      </div>
    );
  }

  if (!examData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card>
          <CardContent className="p-8 text-center">
            <h2 className="text-xl font-bold mb-4">Exam Not Found</h2>
            <p className="text-muted-foreground mb-4">
              The exam session could not be loaded.
            </p>
            <Button onClick={() => setLocation("/candidate/login")}>
              Return to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentQuestion = examData.questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === examData.questions.length - 1;

  return (
    <div ref={examContainerRef} className="min-h-screen bg-background" data-testid="exam-interface">
      {/* Fixed Header */}
      <div className="fixed top-0 left-0 right-0 bg-card border-b border-border z-50">
        <div className="flex justify-between items-center px-6 py-4">
          <div>
            <h1 className="text-xl font-bold text-foreground" data-testid="exam-title">
              {examData.exam.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              Question <span data-testid="current-question">{currentQuestionIndex + 1}</span> of{" "}
              <span data-testid="total-questions">{examData.questions.length}</span>
            </p>
          </div>
          <div className="flex items-center space-x-4">
            {/* Timer */}
            <div className="flex items-center bg-muted px-3 py-2 rounded-lg">
              <Clock className="h-4 w-4 text-muted-foreground mr-2" />
              <span 
                className={`font-mono text-lg font-medium ${timeRemaining < 300 ? "text-destructive animate-pulse" : ""}`}
                data-testid="timer"
              >
                {formatTime(timeRemaining)}
              </span>
            </div>
            {/* Auto-save indicator */}
            <div className="flex items-center text-green-600">
              <Check className="h-4 w-4 mr-1" />
              <span className="text-sm" data-testid="save-status">
                {saveAnswerMutation.isPending ? "Saving..." : "Saved"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Anti-cheat Warning */}
      {showAntiCheatWarning && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-40" data-testid="anticheat-warning">
          <div className="bg-destructive text-destructive-foreground px-6 py-3 rounded-lg shadow-lg flex items-center animate-pulse">
            <AlertTriangle className="h-5 w-5 mr-3" />
            <span>Security violation detected! Please focus on the exam.</span>
            <Button
              variant="ghost"
              size="sm"
              className="ml-4 text-destructive-foreground hover:text-destructive-foreground/80"
              onClick={() => setShowAntiCheatWarning(false)}
            >
              ×
            </Button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="pt-24 pb-24 min-h-screen">
        <div className="max-w-4xl mx-auto px-6">
          {/* Question Card */}
          <Card className="mb-6">
            <CardContent className="p-8">
              <div className="mb-6">
                <div className="flex items-center justify-between mb-4">
                  <Badge variant={currentQuestion.type === "mcq" ? "default" : "secondary"}>
                    {currentQuestion.type === "mcq" ? "Multiple Choice" : "Short Answer"}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    {currentQuestion.points} point{currentQuestion.points !== 1 ? "s" : ""}
                  </span>
                </div>
                <h2 className="text-xl font-semibold text-foreground leading-relaxed" data-testid="question-text">
                  {currentQuestion.text}
                </h2>
              </div>

              {/* Answer Options */}
              {currentQuestion.type === "mcq" && currentQuestion.choices ? (
                <div className="space-y-3">
                  {currentQuestion.choices.map((choice, index) => (
                    <label 
                      key={index}
                      className="flex items-center p-4 border border-border rounded-lg hover:bg-accent cursor-pointer transition-colors group"
                      data-testid={`choice-${index}`}
                    >
                      <input
                        type="radio"
                        name={`question-${currentQuestion.id}`}
                        value={choice}
                        checked={getCurrentAnswer() === choice}
                        onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                        className="w-4 h-4 text-primary border-border focus:ring-primary focus:ring-2"
                      />
                      <span className="ml-4 text-foreground group-hover:text-accent-foreground">
                        {String.fromCharCode(65 + index)}) {choice}
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <div>
                  <textarea
                    className="w-full h-32 px-3 py-2 border border-border rounded-md bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent resize-none"
                    placeholder="Enter your answer here..."
                    value={getCurrentAnswer() as string}
                    onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                    data-testid="short-answer-input"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Question Navigation */}
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-foreground mb-4">Question Navigation</h3>
              <div className="grid grid-cols-10 gap-2 mb-4">
                {examData.questions.map((question, index) => {
                  const status = getQuestionStatus(question.id);
                  const isCurrent = index === currentQuestionIndex;
                  
                  return (
                    <button
                      key={question.id}
                      onClick={() => setCurrentQuestionIndex(index)}
                      className={`w-10 h-10 rounded-lg border-2 text-sm font-medium transition-colors ${
                        isCurrent
                          ? "border-primary bg-primary text-primary-foreground"
                          : status === "answered"
                          ? "border-green-300 bg-green-100 text-green-800 hover:bg-green-200"
                          : status === "flagged"
                          ? "border-yellow-300 bg-yellow-100 text-yellow-800 hover:bg-yellow-200"
                          : "border-border hover:bg-accent"
                      }`}
                      data-testid={`nav-question-${index + 1}`}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>
              
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <div className="flex items-center space-x-4">
                  <div className="flex items-center">
                    <div className="w-4 h-4 bg-green-100 border border-green-300 rounded mr-2"></div>
                    <span>Answered</span>
                  </div>
                  <div className="flex items-center">
                    <div className="w-4 h-4 bg-yellow-100 border border-yellow-300 rounded mr-2"></div>
                    <span>Flagged</span>
                  </div>
                  <div className="flex items-center">
                    <div className="w-4 h-4 bg-primary rounded mr-2"></div>
                    <span>Current</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Fixed Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border z-50">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div className="flex space-x-3">
              <Button
                variant="outline"
                onClick={handleFlagQuestion}
                data-testid="button-flag"
              >
                <Flag className={`h-4 w-4 mr-2 ${flaggedQuestions.has(currentQuestion.id) ? "text-yellow-600" : ""}`} />
                {flaggedQuestions.has(currentQuestion.id) ? "Unflag" : "Flag for Review"}
              </Button>
              <Button
                variant="outline"
                onClick={handleClearAnswer}
                data-testid="button-clear"
              >
                <Eraser className="h-4 w-4 mr-2" />
                Clear Answer
              </Button>
            </div>
            
            <div className="flex space-x-3">
              <Button
                variant="outline"
                onClick={handlePreviousQuestion}
                disabled={currentQuestionIndex === 0}
                data-testid="button-previous"
              >
                <ChevronLeft className="h-4 w-4 mr-2" />
                Previous
              </Button>
              
              {!isLastQuestion ? (
                <Button
                  onClick={handleNextQuestion}
                  data-testid="button-next"
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-2" />
                </Button>
              ) : (
                <Button
                  onClick={handleSubmitExam}
                  disabled={submitExamMutation.isPending}
                  className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                  data-testid="button-submit"
                >
                  <Check className="h-4 w-4 mr-2" />
                  {submitExamMutation.isPending ? "Submitting..." : "Submit Exam"}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Warning Modal */}
      <Dialog open={showFullscreenWarning} onOpenChange={setShowFullscreenWarning}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <AlertTriangle className="h-5 w-5 text-destructive mr-2" />
              Fullscreen Mode Required
            </DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground mb-6">
            For security reasons, the exam must be taken in fullscreen mode. This violation has been logged.
          </p>
          <Button onClick={enterFullscreen} className="w-full" data-testid="button-enter-fullscreen">
            Return to Fullscreen
          </Button>
        </DialogContent>
      </Dialog>

      {/* Submit Confirmation Dialog */}
      <AlertDialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit Exam?</AlertDialogTitle>
            <AlertDialogDescription>
              You have answered {Object.keys(answers).length} out of {examData.questions.length} questions.
              Are you sure you want to submit your exam? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" onClick={() => setShowSubmitDialog(false)}>
              Continue Exam
            </Button>
            <AlertDialogAction
              onClick={() => {
                setShowSubmitDialog(false);
                submitExamMutation.mutate();
              }}
              data-testid="button-confirm-submit"
            >
              Submit Exam
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
