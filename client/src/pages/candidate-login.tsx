import { useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { GraduationCap, AlertTriangle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function CandidateLogin() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [form, setForm] = useState({
    token: "",
    pin: "",
  });
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const res = await apiRequest("POST", "/api/candidate/login", form);
      const data = await res.json();
      
      toast({
        title: "Success",
        description: "Exam session started successfully",
      });
      
      setLocation("/candidate/exam");
    } catch (error: any) {
      toast({
        title: "Login Failed",
        description: error.message || "Invalid token or PIN",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30">
      <div className="max-w-md w-full space-y-8 p-8">
        <Card className="shadow-lg">
          <CardContent className="p-8">
            <div className="text-center">
              <div className="mx-auto h-16 w-16 bg-green-600 rounded-full flex items-center justify-center mb-6">
                <GraduationCap className="h-8 w-8 text-white" />
              </div>
              <h2 className="text-3xl font-bold text-foreground" data-testid="page-title">
                Exam Portal
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Enter your credentials to start the exam
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-8 space-y-6">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="token">Exam Token</Label>
                  <Input
                    id="token"
                    required
                    value={form.token}
                    onChange={(e) => setForm({ ...form, token: e.target.value })}
                    placeholder="EXAM-2024-ABC123"
                    className="text-center font-mono"
                    data-testid="input-token"
                  />
                </div>
                <div>
                  <Label htmlFor="pin">PIN</Label>
                  <Input
                    id="pin"
                    type="password"
                    required
                    maxLength={4}
                    value={form.pin}
                    onChange={(e) => setForm({ ...form, pin: e.target.value })}
                    placeholder="4-digit PIN"
                    className="text-center font-mono tracking-widest"
                    data-testid="input-pin"
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-green-600 hover:bg-green-700"
                disabled={isLoading}
                data-testid="button-start-exam"
              >
                {isLoading ? "Starting Exam..." : "Start Exam"}
              </Button>
            </form>

            <Alert className="mt-6 border-yellow-200 bg-yellow-50">
              <AlertTriangle className="h-4 w-4 text-yellow-600" />
              <AlertDescription className="text-yellow-800">
                <strong>Important Notice:</strong> Your exam session will be monitored for security. 
                Please ensure you are in a quiet environment with stable internet.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
