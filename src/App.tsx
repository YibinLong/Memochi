import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Dashboard } from "./pages/Dashboard";
import { Review } from "./pages/Review";
import { Browser } from "./pages/Browser";
import { Statistics } from "./pages/Statistics";
import { Settings } from "./pages/Settings";
import { ThemeProvider } from "./components/ThemeProvider";
import { GlobalShortcutsProvider } from "./components/GlobalShortcuts";
import { ToastContainer } from "./components/ToastContainer";
import { ErrorBoundary } from "./components/ErrorBoundary";

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <GlobalShortcutsProvider>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/review/:deckId" element={<Review />} />
              <Route path="/browser" element={<Browser />} />
              <Route path="/browser/:deckId" element={<Browser />} />
              <Route path="/statistics" element={<Statistics />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <ToastContainer />
          </GlobalShortcutsProvider>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
