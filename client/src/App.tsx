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

function Router() {
  const [location] = useLocation();
  const isTrainingMode = location === "/training";
  const isAuthPage = location === "/login" || location === "/signup";

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      {!isTrainingMode && !isAuthPage && <Navigation />}
      
      <main className={`flex-1 overflow-auto ${!isTrainingMode && !isAuthPage ? "md:ml-64 pt-16 md:pt-0" : ""}`}>
        <div className={!isTrainingMode && !isAuthPage ? "container mx-auto p-4 md:p-8 max-w-7xl" : "h-full"}>
          <Switch>
            <Route path="/" component={Home} />
            <Route path="/login" component={Login} />
            <Route path="/signup" component={SignUp} />
            <Route path="/library">
              {() => <ProtectedRoute component={Library} />}
            </Route>
            <Route path="/training">
              {() => <ProtectedRoute component={Training} />}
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
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
