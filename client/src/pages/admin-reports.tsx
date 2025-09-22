import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowLeft, Eye, Download } from "lucide-react";
import { Link } from "wouter";
import type { Exam } from "@shared/schema";

export default function AdminReports() {
  const [location] = useLocation();
  const searchParams = new URLSearchParams(location.split('?')[1] || '');
  const selectedExamId = searchParams.get('exam') ? parseInt(searchParams.get('exam')!) : null;
  const [filterExamId, setFilterExamId] = useState(selectedExamId || 0);

  const { data: exams = [] } = useQuery<Exam[]>({
    queryKey: ["/api/admin/exams"],
  });

  const { data: report } = useQuery({
    queryKey: ["/api/admin/reports", filterExamId],
    enabled: !!filterExamId,
  });

  const formatSecurityEvents = (eventCount: number) => {
    if (eventCount === 0) return "No Flags";
    return `${eventCount} Event${eventCount !== 1 ? "s" : ""}`;
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "completed":
        return "default";
      case "in_progress":
        return "secondary";
      case "abandoned":
        return "destructive";
      default:
        return "outline";
    }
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

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground" data-testid="page-title">
            Exam Reports & Analytics
          </h1>
          <p className="text-muted-foreground">
            Monitor candidate performance and security events
          </p>
        </div>

        {/* Report Filters */}
        <Card className="mb-8">
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Exam</label>
                <Select
                  value={filterExamId.toString()}
                  onValueChange={(value) => setFilterExamId(parseInt(value))}
                >
                  <SelectTrigger data-testid="select-exam-filter">
                    <SelectValue placeholder="Select an exam" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Select an exam...</SelectItem>
                    {exams.map((exam) => (
                      <SelectItem key={exam.id} value={exam.id.toString()}>
                        {exam.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Date Range</label>
                <Select defaultValue="all">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All time</SelectItem>
                    <SelectItem value="7">Last 7 days</SelectItem>
                    <SelectItem value="30">Last 30 days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Status</label>
                <Select defaultValue="all">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="abandoned">Abandoned</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button 
                  className="w-full"
                  disabled={!filterExamId}
                  data-testid="button-apply-filters"
                >
                  Apply Filters
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {!filterExamId ? (
          <Card>
            <CardContent className="p-12 text-center">
              <h3 className="text-lg font-semibold text-foreground mb-2">Select an Exam</h3>
              <p className="text-muted-foreground">
                Choose an exam from the filter above to view detailed reports and analytics.
              </p>
            </CardContent>
          </Card>
        ) : !report ? (
          <Card>
            <CardContent className="p-12 text-center">
              <p className="text-muted-foreground">Loading report...</p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Statistics Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Performance Overview</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Average Score:</span>
                      <span className="font-semibold text-foreground" data-testid="avg-score">
                        {report.stats?.avg_score ? `${Math.round(report.stats.avg_score)}%` : "N/A"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Completion Rate:</span>
                      <span className="font-semibold text-foreground" data-testid="completion-rate">
                        {report.stats?.total_candidates
                          ? `${Math.round((report.stats.completed_count / report.stats.total_candidates) * 100)}%`
                          : "N/A"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total Candidates:</span>
                      <span className="font-semibold text-foreground" data-testid="total-candidates">
                        {report.stats?.total_candidates || 0}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Security Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total Events:</span>
                      <span className="font-semibold text-foreground" data-testid="total-security-events">
                        {report.candidates?.reduce((sum: number, c: any) => sum + (c.security_events || 0), 0) || 0}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Flagged Candidates:</span>
                      <span className="font-semibold text-foreground" data-testid="flagged-candidates">
                        {report.candidates?.filter((c: any) => c.security_events > 0).length || 0}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Clean Sessions:</span>
                      <span className="font-semibold text-foreground" data-testid="clean-sessions">
                        {report.candidates?.filter((c: any) => c.security_events === 0).length || 0}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Exam Details</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Duration:</span>
                      <span className="font-semibold text-foreground" data-testid="exam-duration">
                        {report.exam?.duration_min} min
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Status:</span>
                      <Badge variant={report.exam?.status === "active" ? "default" : "secondary"} data-testid="exam-status">
                        {report.exam?.status}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Created:</span>
                      <span className="font-semibold text-foreground" data-testid="exam-created">
                        {report.exam?.created_at ? new Date(report.exam.created_at).toLocaleDateString() : "N/A"}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Detailed Results Table */}
            <Card>
              <CardHeader>
                <CardTitle>Candidate Results</CardTitle>
              </CardHeader>
              <CardContent>
                {!report.candidates || report.candidates.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">No candidate data available for this exam.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Candidate</TableHead>
                        <TableHead>Score</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Security Flags</TableHead>
                        <TableHead>Started</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.candidates.map((candidate: any) => (
                        <TableRow key={candidate.id} data-testid={`candidate-row-${candidate.id}`}>
                          <TableCell>
                            <div>
                              <div className="font-medium" data-testid={`candidate-name-${candidate.id}`}>
                                {candidate.candidate_name}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                ID: {candidate.id}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            {candidate.score !== null ? (
                              <div data-testid={`candidate-score-${candidate.id}`}>
                                <div className="font-medium">{candidate.score}%</div>
                                <div className="text-sm text-muted-foreground">
                                  {candidate.correct_answers}/{candidate.total_questions} correct
                                </div>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">In Progress</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge 
                              variant={getStatusBadgeVariant(candidate.status)}
                              data-testid={`candidate-status-${candidate.id}`}
                            >
                              {candidate.status.replace("_", " ")}
                            </Badge>
                          </TableCell>
                          <TableCell data-testid={`candidate-security-${candidate.id}`}>
                            {candidate.security_events > 0 ? (
                              <Badge variant="destructive">
                                {formatSecurityEvents(candidate.security_events)}
                              </Badge>
                            ) : (
                              <span className="text-green-600 text-sm">No Flags</span>
                            )}
                          </TableCell>
                          <TableCell data-testid={`candidate-started-${candidate.id}`}>
                            {new Date(candidate.started_at).toLocaleString()}
                          </TableCell>
                          <TableCell>
                            <div className="flex space-x-2">
                              <Button 
                                variant="ghost" 
                                size="sm"
                                data-testid={`button-view-${candidate.id}`}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                data-testid={`button-download-${candidate.id}`}
                              >
                                <Download className="h-4 w-4" />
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
          </>
        )}
      </div>
    </div>
  );
}
