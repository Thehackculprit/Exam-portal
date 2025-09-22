import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, Edit, Trash2, ArrowLeft } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import type { Exam, Question, InsertExam, InsertQuestion } from "@shared/schema";

export default function ExamCreation() {
  const [, setLocation] = useLocation();
  const [location] = useLocation();
  const searchParams = new URLSearchParams(location.split('?')[1] || '');
  const editExamId = searchParams.get('edit') ? parseInt(searchParams.get('edit')!) : null;
  const { toast } = useToast();
  
  const [examForm, setExamForm] = useState<InsertExam>({
    title: "",
    duration_min: 120,
    instructions: "",
  });
  
  const [questionForm, setQuestionForm] = useState<Partial<InsertQuestion>>({
    type: "mcq",
    text: "",
    choices_json: "",
    correct_answer_json: "",
    points: 1,
  });
  
  const [isQuestionDialogOpen, setIsQuestionDialogOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [mcqChoices, setMcqChoices] = useState<string[]>(["", "", "", ""]);
  const [correctChoice, setCorrectChoice] = useState<number>(0);

  // Fetch exam data for editing
  const { data: exam, isLoading: examLoading } = useQuery<Exam>({
    queryKey: ["/api/admin/exams", editExamId],
    enabled: !!editExamId,
  });

  // Fetch questions for this exam
  const { data: questions = [], isLoading: questionsLoading } = useQuery<Question[]>({
    queryKey: ["/api/admin/exams", editExamId || examForm.title, "questions"],
    enabled: !!editExamId,
  });

  useEffect(() => {
    if (exam) {
      setExamForm({
        title: exam.title,
        duration_min: exam.duration_min,
        instructions: exam.instructions || "",
      });
    }
  }, [exam]);

  const createExamMutation = useMutation({
    mutationFn: async (examData: InsertExam) => {
      const res = await apiRequest("POST", "/api/admin/exams", examData);
      return await res.json();
    },
    onSuccess: (newExam) => {
      toast({
        title: "Success",
        description: "Exam created successfully",
      });
      setLocation(`/admin/create-exam?edit=${newExam.id}`);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/exams"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create exam",
        variant: "destructive",
      });
    },
  });

  const updateExamMutation = useMutation({
    mutationFn: async (examData: InsertExam) => {
      await apiRequest("PUT", `/api/admin/exams/${editExamId}`, examData);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Exam updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/exams"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update exam",
        variant: "destructive",
      });
    },
  });

  const createQuestionMutation = useMutation({
    mutationFn: async (questionData: InsertQuestion) => {
      await apiRequest("POST", `/api/admin/exams/${editExamId}/questions`, questionData);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Question added successfully",
      });
      setIsQuestionDialogOpen(false);
      resetQuestionForm();
      queryClient.invalidateQueries({ 
        queryKey: ["/api/admin/exams", editExamId, "questions"] 
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to add question",
        variant: "destructive",
      });
    },
  });

  const updateQuestionMutation = useMutation({
    mutationFn: async (questionData: Partial<InsertQuestion>) => {
      await apiRequest("PUT", `/api/admin/questions/${editingQuestion!.id}`, questionData);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Question updated successfully",
      });
      setIsQuestionDialogOpen(false);
      setEditingQuestion(null);
      resetQuestionForm();
      queryClient.invalidateQueries({ 
        queryKey: ["/api/admin/exams", editExamId, "questions"] 
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update question",
        variant: "destructive",
      });
    },
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: async (questionId: number) => {
      await apiRequest("DELETE", `/api/admin/questions/${questionId}`);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Question deleted successfully",
      });
      queryClient.invalidateQueries({ 
        queryKey: ["/api/admin/exams", editExamId, "questions"] 
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete question",
        variant: "destructive",
      });
    },
  });

  const resetQuestionForm = () => {
    setQuestionForm({
      type: "mcq",
      text: "",
      choices_json: "",
      correct_answer_json: "",
      points: 1,
    });
    setMcqChoices(["", "", "", ""]);
    setCorrectChoice(0);
  };

  const handleSubmitExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (editExamId) {
      updateExamMutation.mutate(examForm);
    } else {
      createExamMutation.mutate(examForm);
    }
  };

  const handleAddQuestion = () => {
    setEditingQuestion(null);
    resetQuestionForm();
    setIsQuestionDialogOpen(true);
  };

  const handleEditQuestion = (question: Question) => {
    setEditingQuestion(question);
    setQuestionForm({
      type: question.type,
      text: question.text,
      points: question.points,
    });
    
    if (question.type === "mcq" && question.choices_json) {
      const choices = JSON.parse(question.choices_json);
      setMcqChoices(choices);
      
      if (question.correct_answer_json) {
        const correctAnswer = JSON.parse(question.correct_answer_json);
        setCorrectChoice(choices.indexOf(correctAnswer));
      }
    }
    
    setIsQuestionDialogOpen(true);
  };

  const handleSubmitQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    
    let questionData: InsertQuestion = {
      exam_id: editExamId!,
      type: questionForm.type!,
      text: questionForm.text!,
      points: questionForm.points!,
      order_index: editingQuestion?.order_index || questions.length + 1,
      choices_json: null,
      correct_answer_json: null,
    };

    if (questionForm.type === "mcq") {
      const validChoices = mcqChoices.filter(choice => choice.trim());
      if (validChoices.length < 2) {
        toast({
          title: "Error",
          description: "MCQ questions need at least 2 choices",
          variant: "destructive",
        });
        return;
      }
      
      questionData.choices_json = JSON.stringify(validChoices);
      questionData.correct_answer_json = JSON.stringify(validChoices[correctChoice]);
    } else {
      questionData.correct_answer_json = JSON.stringify(questionForm.correct_answer_json || "");
    }

    if (editingQuestion) {
      updateQuestionMutation.mutate(questionData);
    } else {
      createQuestionMutation.mutate(questionData);
    }
  };

  const handleDeleteQuestion = (questionId: number) => {
    if (confirm("Are you sure you want to delete this question?")) {
      deleteQuestionMutation.mutate(questionId);
    }
  };

  const publishExam = async () => {
    if (questions.length === 0) {
      toast({
        title: "Error",
        description: "Add at least one question before publishing",
        variant: "destructive",
      });
      return;
    }
    
    await apiRequest("PUT", `/api/admin/exams/${editExamId}`, {
      ...examForm,
      status: "active",
    });
    
    toast({
      title: "Success",
      description: "Exam published successfully",
    });
    
    queryClient.invalidateQueries({ queryKey: ["/api/admin/exams"] });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <div className="bg-white border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex items-center py-4">
            <Link href="/admin/dashboard">
              <Button variant="ghost" size="sm" data-testid="button-back">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
            </Link>
          </nav>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground" data-testid="page-title">
            {editExamId ? "Edit Exam" : "Create New Exam"}
          </h1>
          <p className="text-muted-foreground">
            Set up your exam and add questions
          </p>
        </div>

        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Exam Details</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitExam} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="title">Exam Title</Label>
                  <Input
                    id="title"
                    required
                    value={examForm.title}
                    onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                    placeholder="e.g., Mathematics Final Exam"
                    data-testid="input-exam-title"
                  />
                </div>
                <div>
                  <Label htmlFor="duration">Duration (minutes)</Label>
                  <Input
                    id="duration"
                    type="number"
                    required
                    min={15}
                    max={300}
                    value={examForm.duration_min}
                    onChange={(e) => setExamForm({ ...examForm, duration_min: parseInt(e.target.value) })}
                    data-testid="input-exam-duration"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="instructions">Instructions</Label>
                <Textarea
                  id="instructions"
                  rows={3}
                  value={examForm.instructions}
                  onChange={(e) => setExamForm({ ...examForm, instructions: e.target.value })}
                  placeholder="Enter exam instructions for candidates..."
                  data-testid="textarea-exam-instructions"
                />
              </div>
              <Button 
                type="submit" 
                disabled={createExamMutation.isPending || updateExamMutation.isPending}
                data-testid="button-save-exam"
              >
                {editExamId ? "Update Exam" : "Create Exam"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {editExamId && (
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Questions ({questions.length})</CardTitle>
                <div className="space-x-2">
                  <Dialog open={isQuestionDialogOpen} onOpenChange={setIsQuestionDialogOpen}>
                    <DialogTrigger asChild>
                      <Button onClick={handleAddQuestion} data-testid="button-add-question">
                        <Plus className="h-4 w-4 mr-2" />
                        Add Question
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>
                          {editingQuestion ? "Edit Question" : "Add New Question"}
                        </DialogTitle>
                      </DialogHeader>
                      <form onSubmit={handleSubmitQuestion} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label htmlFor="question-type">Question Type</Label>
                            <Select
                              value={questionForm.type}
                              onValueChange={(value) => setQuestionForm({ ...questionForm, type: value as "mcq" | "short_answer" })}
                            >
                              <SelectTrigger data-testid="select-question-type">
                                <SelectValue placeholder="Select type" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="mcq">Multiple Choice</SelectItem>
                                <SelectItem value="short_answer">Short Answer</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label htmlFor="points">Points</Label>
                            <Input
                              id="points"
                              type="number"
                              min={1}
                              value={questionForm.points}
                              onChange={(e) => setQuestionForm({ ...questionForm, points: parseInt(e.target.value) })}
                              data-testid="input-question-points"
                            />
                          </div>
                        </div>
                        
                        <div>
                          <Label htmlFor="question-text">Question Text</Label>
                          <Textarea
                            id="question-text"
                            required
                            value={questionForm.text}
                            onChange={(e) => setQuestionForm({ ...questionForm, text: e.target.value })}
                            placeholder="Enter your question..."
                            data-testid="textarea-question-text"
                          />
                        </div>

                        {questionForm.type === "mcq" && (
                          <div>
                            <Label>Answer Choices</Label>
                            <div className="space-y-2">
                              {mcqChoices.map((choice, index) => (
                                <div key={index} className="flex items-center space-x-2">
                                  <input
                                    type="radio"
                                    name="correctChoice"
                                    checked={correctChoice === index}
                                    onChange={() => setCorrectChoice(index)}
                                    data-testid={`radio-correct-${index}`}
                                  />
                                  <Input
                                    value={choice}
                                    onChange={(e) => {
                                      const newChoices = [...mcqChoices];
                                      newChoices[index] = e.target.value;
                                      setMcqChoices(newChoices);
                                    }}
                                    placeholder={`Choice ${index + 1}`}
                                    data-testid={`input-choice-${index}`}
                                  />
                                </div>
                              ))}
                            </div>
                            <p className="text-sm text-muted-foreground mt-2">
                              Select the radio button to mark the correct answer
                            </p>
                          </div>
                        )}

                        {questionForm.type === "short_answer" && (
                          <div>
                            <Label htmlFor="correct-answer">Sample/Expected Answer</Label>
                            <Textarea
                              id="correct-answer"
                              value={questionForm.correct_answer_json as string}
                              onChange={(e) => setQuestionForm({ ...questionForm, correct_answer_json: e.target.value })}
                              placeholder="Enter a sample answer or keywords..."
                              data-testid="textarea-correct-answer"
                            />
                            <p className="text-sm text-muted-foreground">
                              This will be used for reference during manual grading
                            </p>
                          </div>
                        )}

                        <div className="flex justify-end space-x-2">
                          <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => setIsQuestionDialogOpen(false)}
                            data-testid="button-cancel-question"
                          >
                            Cancel
                          </Button>
                          <Button 
                            type="submit"
                            disabled={createQuestionMutation.isPending || updateQuestionMutation.isPending}
                            data-testid="button-save-question"
                          >
                            {editingQuestion ? "Update Question" : "Add Question"}
                          </Button>
                        </div>
                      </form>
                    </DialogContent>
                  </Dialog>
                  
                  {exam?.status === "draft" && questions.length > 0 && (
                    <Button onClick={publishExam} data-testid="button-publish-exam">
                      Publish Exam
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {questionsLoading ? (
                <div>Loading questions...</div>
              ) : questions.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">No questions added yet.</p>
                  <Button className="mt-4" onClick={handleAddQuestion} data-testid="button-add-first-question">
                    Add Your First Question
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {questions.map((question, index) => (
                    <div key={question.id} className="border border-border rounded-lg p-4" data-testid={`question-${question.id}`}>
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center space-x-2">
                          <Badge variant={question.type === "mcq" ? "default" : "secondary"}>
                            {question.type === "mcq" ? "MCQ" : "Short Answer"}
                          </Badge>
                          <span className="text-sm text-muted-foreground">
                            {question.points} point{question.points !== 1 ? "s" : ""}
                          </span>
                        </div>
                        <div className="space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditQuestion(question)}
                            data-testid={`button-edit-question-${question.id}`}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteQuestion(question.id)}
                            disabled={deleteQuestionMutation.isPending}
                            data-testid={`button-delete-question-${question.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <h4 className="font-medium text-foreground mb-2" data-testid={`question-text-${question.id}`}>
                        {index + 1}. {question.text}
                      </h4>
                      {question.type === "mcq" && question.choices_json && (
                        <div className="space-y-1 text-sm text-muted-foreground">
                          {JSON.parse(question.choices_json).map((choice: string, choiceIndex: number) => {
                            const correctAnswer = question.correct_answer_json ? JSON.parse(question.correct_answer_json) : null;
                            const isCorrect = choice === correctAnswer;
                            return (
                              <div
                                key={choiceIndex}
                                className={isCorrect ? "text-green-600 font-medium" : ""}
                                data-testid={`choice-${question.id}-${choiceIndex}`}
                              >
                                {String.fromCharCode(65 + choiceIndex)}) {choice}
                                {isCorrect && " ✓"}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
