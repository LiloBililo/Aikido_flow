import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Navigation } from "@/components/Navigation";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import Library from "@/pages/Library";
import Training from "@/pages/Training";
import Login from "@/pages/Login";
import SignUp from "@/pages/SignUp";
import Settings from "@/pages/Settings";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import { LanguageProvider } from "@/lib/i18n";

function Router() {
  const [location] = useLocation();
  const isTrainingMode = location === "/training";
  const isAuthPage = ["/login", "/signup", "/forgot-password", "/reset-password"].includes(location);

  return (
    <div className="flex min-h-dvh w-full bg-background text-foreground">
      {!isTrainingMode && !isAuthPage && <Navigation />}
      
      <main className={`min-w-0 flex-1 overflow-x-hidden ${!isTrainingMode && !isAuthPage ? "pt-16 md:ml-64 md:pt-0" : ""}`}>
        <div className={!isTrainingMode && !isAuthPage ? "mx-auto w-full max-w-7xl px-3 py-4 sm:px-5 md:p-8" : "min-h-full"}>
          <Switch>
            <Route path="/" component={Home} />
            <Route path="/login" component={Login} />
            <Route path="/signup" component={SignUp} />
            <Route path="/forgot-password" component={ForgotPassword} />
            <Route path="/reset-password" component={ResetPassword} />
            <Route path="/library">
              {() => <ProtectedRoute component={Library} />}
            </Route>
            <Route path="/training">
              {() => <ProtectedRoute component={Training} />}
            </Route>
            <Route path="/settings">
              {() => <ProtectedRoute component={Settings} />}
            </Route>
            <Route component={NotFound} />
          </Switch>
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <LanguageProvider>
          <Toaster />
          <Router />
        </LanguageProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
