import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/use-auth";
import { ProtectedRoute } from "@/lib/protected-route";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import AdminDashboard from "@/pages/admin-dashboard";
import ExamCreation from "@/pages/exam-creation";
import TokenGeneration from "@/pages/token-generation";
import AdminReports from "@/pages/admin-reports";
import CandidateLogin from "@/pages/candidate-login";
import ExamInterface from "@/pages/exam-interface";

function Router() {
  return (
    <Switch>
      <Route path="/auth" component={AuthPage} />
      <Route path="/candidate/login" component={CandidateLogin} />
      <Route path="/candidate/exam" component={ExamInterface} />
      <ProtectedRoute path="/" component={AdminDashboard} />
      <ProtectedRoute path="/admin/dashboard" component={AdminDashboard} />
      <ProtectedRoute path="/admin/create-exam" component={ExamCreation} />
      <ProtectedRoute path="/admin/tokens" component={TokenGeneration} />
      <ProtectedRoute path="/admin/reports" component={AdminReports} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
