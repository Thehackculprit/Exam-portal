import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Key, Clock, Copy, Ban, ArrowLeft } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import type { Exam, GenerateTokenRequest } from "@shared/schema";

interface GeneratedCredentials {
  token: string;
  pin: string;
}

export default function TokenGeneration() {
  const { toast } = useToast();
  const [tokenForm, setTokenForm] = useState<GenerateTokenRequest>({
    exam_id: 0,
    candidate_name: "",
    expiry_hours: 24,
  });
  const [generatedCredentials, setGeneratedCredentials] = useState<GeneratedCredentials | null>(null);

  const { data: exams = [] } = useQuery<Exam[]>({
    queryKey: ["/api/admin/exams"],
  });

  const { data: tokens = [] } = useQuery({
    queryKey: ["/api/admin/tokens"],
  });

  const generateTokenMutation = useMutation({
    mutationFn: async (request: GenerateTokenRequest) => {
      const res = await apiRequest("POST", "/api/admin/generate-token", request);
      return await res.json();
    },
    onSuccess: (credentials: GeneratedCredentials) => {
      setGeneratedCredentials(credentials);
      setTokenForm({
        exam_id: 0,
        candidate_name: "",
        expiry_hours: 24,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tokens"] });
      toast({
        title: "Success",
        description: "Token generated successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to generate token",
        variant: "destructive",
      });
    },
  });

  const revokeTokenMutation = useMutation({
    mutationFn: async (tokenId: number) => {
      await apiRequest("POST", `/api/admin/tokens/${tokenId}/revoke`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tokens"] });
      toast({
        title: "Success",
        description: "Token revoked successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to revoke token",
        variant: "destructive",
      });
    },
  });

  const handleGenerateToken = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenForm.exam_id || !tokenForm.candidate_name.trim()) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }
    generateTokenMutation.mutate(tokenForm);
  };

  const copyCredentials = () => {
    if (generatedCredentials) {
      const text = `Token: ${generatedCredentials.token}\nPIN: ${generatedCredentials.pin}`;
      navigator.clipboard.writeText(text);
      toast({
        title: "Copied",
        description: "Credentials copied to clipboard",
      });
    }
  };

  const handleRevokeToken = (tokenId: number) => {
    if (confirm("Are you sure you want to revoke this token?")) {
      revokeTokenMutation.mutate(tokenId);
    }
  };

  const getTokenStatus = (token: any) => {
    if (token.used) return "used";
    if (new Date(token.expires_at) < new Date()) return "expired";
    return "active";
  };

  const formatExpiryTime = (expiresAt: string) => {
    const expiryDate = new Date(expiresAt);
    const now = new Date();
    const hoursLeft = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60));
    
    if (hoursLeft <= 0) return "Expired";
    if (hoursLeft < 24) return `${hoursLeft} hour${hoursLeft !== 1 ? "s" : ""} left`;
    
    const daysLeft = Math.ceil(hoursLeft / 24);
    return `${daysLeft} day${daysLeft !== 1 ? "s" : ""} left`;
  };

  const activeExams = exams.filter(exam => exam.status === "active");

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
            Generate Candidate Tokens
          </h1>
          <p className="text-muted-foreground">
            Create secure access tokens for candidates
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Token Generation Form */}
          <Card>
            <CardHeader>
              <CardTitle>Generate New Token</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerateToken} className="space-y-4">
                <div>
                  <Label htmlFor="exam-select">Select Exam</Label>
                  <Select
                    value={tokenForm.exam_id.toString()}
                    onValueChange={(value) => setTokenForm({ ...tokenForm, exam_id: parseInt(value) })}
                  >
                    <SelectTrigger data-testid="select-exam">
                      <SelectValue placeholder="Choose an exam..." />
                    </SelectTrigger>
                    <SelectContent>
                      {activeExams.length === 0 ? (
                        <SelectItem value="0" disabled>
                          No active exams available
                        </SelectItem>
                      ) : (
                        activeExams.map((exam) => (
                          <SelectItem key={exam.id} value={exam.id.toString()}>
                            {exam.title}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="candidate-name">Candidate Name</Label>
                  <Input
                    id="candidate-name"
                    required
                    value={tokenForm.candidate_name}
                    onChange={(e) => setTokenForm({ ...tokenForm, candidate_name: e.target.value })}
                    placeholder="John Doe"
                    data-testid="input-candidate-name"
                  />
                </div>

                <div>
                  <Label htmlFor="expiry-hours">Token Expiry</Label>
                  <Select
                    value={tokenForm.expiry_hours.toString()}
                    onValueChange={(value) => setTokenForm({ ...tokenForm, expiry_hours: parseInt(value) })}
                  >
                    <SelectTrigger data-testid="select-expiry">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 hour</SelectItem>
                      <SelectItem value="6">6 hours</SelectItem>
                      <SelectItem value="24">24 hours</SelectItem>
                      <SelectItem value="72">3 days</SelectItem>
                      <SelectItem value="168">1 week</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={generateTokenMutation.isPending || activeExams.length === 0}
                  data-testid="button-generate-token"
                >
                  <Key className="h-4 w-4 mr-2" />
                  {generateTokenMutation.isPending ? "Generating..." : "Generate Token & PIN"}
                </Button>
              </form>

              {/* Generated Token Display */}
              {generatedCredentials && (
                <div className="mt-6 p-4 bg-muted rounded-lg" data-testid="generated-credentials">
                  <h3 className="font-semibold text-foreground mb-3">Generated Credentials</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Token:</span>
                      <code className="bg-background px-2 py-1 rounded text-sm font-mono" data-testid="generated-token">
                        {generatedCredentials.token}
                      </code>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">PIN:</span>
                      <code className="bg-background px-2 py-1 rounded text-sm font-mono" data-testid="generated-pin">
                        {generatedCredentials.pin}
                      </code>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Expires:</span>
                      <span className="text-sm">
                        {new Date(Date.now() + tokenForm.expiry_hours * 60 * 60 * 1000).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <Button
                    className="mt-3 w-full"
                    variant="secondary"
                    onClick={copyCredentials}
                    data-testid="button-copy-credentials"
                  >
                    <Copy className="h-4 w-4 mr-2" />
                    Copy Credentials
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Active Tokens List */}
          <Card>
            <CardHeader>
              <CardTitle>Active Tokens ({tokens.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {tokens.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">No tokens generated yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {tokens.map((token: any) => {
                    const status = getTokenStatus(token);
                    return (
                      <div key={token.id} className="border border-border rounded-lg p-4" data-testid={`token-${token.id}`}>
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-medium text-foreground" data-testid={`token-candidate-${token.id}`}>
                              {token.candidate_name}
                            </h4>
                            <p className="text-sm text-muted-foreground" data-testid={`token-exam-${token.id}`}>
                              {token.exam_title}
                            </p>
                            <div className="flex items-center mt-2 text-xs text-muted-foreground">
                              <Clock className="h-3 w-3 mr-1" />
                              <span data-testid={`token-expiry-${token.id}`}>
                                {formatExpiryTime(token.expires_at)}
                              </span>
                            </div>
                          </div>
                          <div className="flex flex-col items-end">
                            <Badge
                              variant={
                                status === "active"
                                  ? "default"
                                  : status === "used"
                                  ? "secondary"
                                  : "destructive"
                              }
                              data-testid={`token-status-${token.id}`}
                            >
                              {status}
                            </Badge>
                            {status === "active" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="mt-2 text-destructive hover:text-destructive/80"
                                onClick={() => handleRevokeToken(token.id)}
                                disabled={revokeTokenMutation.isPending}
                                data-testid={`button-revoke-${token.id}`}
                              >
                                <Ban className="h-3 w-3 mr-1" />
                                Revoke
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
