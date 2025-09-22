import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ClipboardList,
  Users,
  Clock,
  AlertTriangle,
  Plus,
  Edit,
  BarChart3,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import type { Exam } from "@shared/schema";

export default function AdminDashboard() {
  const { user, logoutMutation } = useAuth();
  const { toast } = useToast();

  const { data: exams = [], isLoading } = useQuery<Exam[]>({
    queryKey: ["/api/admin/exams"],
  });

  const { data: tokens = [] } = useQuery({
    queryKey: ["/api/admin/tokens"],
  });

  const deleteExamMutation = useMutation({
    mutationFn: async (examId: number) => {
      await apiRequest("DELETE", `/api/admin/exams/${examId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/exams"] });
      toast({
        title: "Success",
        description: "Exam deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete exam",
        variant: "destructive",
      });
    },
  });

  const handleDeleteExam = (examId: number) => {
    if (confirm("Are you sure you want to delete this exam?")) {
      deleteExamMutation.mutate(examId);
    }
  };

  // Calculate stats
  const totalExams = exams.length;
  const activeCandidates = tokens.filter((t) => !t.used).length;
  const activeExams = exams.filter((e) => e.status === "active").length;

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <div className="bg-white border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex justify-between items-center py-4">
            <div className="flex space-x-8">
              <Link href="/admin/dashboard">
                <Button variant="ghost" className="text-primary border-b-2 border-primary" data-testid="nav-dashboard">
                  Dashboard
                </Button>
              </Link>
              <Link href="/admin/create-exam">
                <Button variant="ghost" data-testid="nav-create-exam">Create Exam</Button>
              </Link>
              <Link href="/admin/tokens">
                <Button variant="ghost" data-testid="nav-tokens">Generate Tokens</Button>
              </Link>
              <Link href="/admin/reports">
                <Button variant="ghost" data-testid="nav-reports">Reports</Button>
              </Link>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-muted-foreground" data-testid="user-email">
                {user?.username}
              </span>
              <Button
                variant="outline"
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
                data-testid="button-logout"
              >
                Logout
              </Button>
            </div>
          </nav>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground" data-testid="page-title">
            Admin Dashboard
          </h1>
          <p className="text-muted-foreground">
            Manage your exams and monitor candidate activities
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <ClipboardList className="h-6 w-6 text-primary" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-muted-foreground">Total Exams</p>
                  <p className="text-2xl font-bold text-foreground" data-testid="stats-total-exams">
                    {totalExams}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Users className="h-6 w-6 text-green-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-muted-foreground">Active Tokens</p>
                  <p className="text-2xl font-bold text-foreground" data-testid="stats-active-tokens">
                    {activeCandidates}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-2 bg-yellow-100 rounded-lg">
                  <Clock className="h-6 w-6 text-yellow-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-muted-foreground">Active Exams</p>
                  <p className="text-2xl font-bold text-foreground" data-testid="stats-active-exams">
                    {activeExams}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-2 bg-red-100 rounded-lg">
                  <AlertTriangle className="h-6 w-6 text-red-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-muted-foreground">Draft Exams</p>
                  <p className="text-2xl font-bold text-foreground" data-testid="stats-draft-exams">
                    {exams.filter((e) => e.status === "draft").length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Exams Table */}
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Recent Exams</CardTitle>
              <Link href="/admin/create-exam">
                <Button data-testid="button-create-exam">
                  <Plus className="h-4 w-4 mr-2" />
                  Create New Exam
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">Loading exams...</div>
            ) : exams.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No exams created yet.</p>
                <Link href="/admin/create-exam">
                  <Button className="mt-4" data-testid="button-create-first-exam">
                    Create Your First Exam
                  </Button>
                </Link>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Exam Title</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {exams.map((exam) => (
                    <TableRow key={exam.id} data-testid={`exam-row-${exam.id}`}>
                      <TableCell>
                        <div>
                          <div className="font-medium" data-testid={`exam-title-${exam.id}`}>
                            {exam.title}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            ID: {exam.id}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell data-testid={`exam-duration-${exam.id}`}>
                        {exam.duration_min} min
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            exam.status === "active"
                              ? "default"
                              : exam.status === "draft"
                              ? "secondary"
                              : "outline"
                          }
                          data-testid={`exam-status-${exam.id}`}
                        >
                          {exam.status}
                        </Badge>
                      </TableCell>
                      <TableCell data-testid={`exam-created-${exam.id}`}>
                        {new Date(exam.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex space-x-2">
                          <Link href={`/admin/create-exam?edit=${exam.id}`}>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              data-testid={`button-edit-${exam.id}`}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Link href={`/admin/reports?exam=${exam.id}`}>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              data-testid={`button-report-${exam.id}`}
                            >
                              <BarChart3 className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteExam(exam.id)}
                            disabled={deleteExamMutation.isPending}
                            data-testid={`button-delete-${exam.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
