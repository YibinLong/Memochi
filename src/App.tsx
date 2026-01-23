import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Dashboard } from "./pages/Dashboard";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/review/:deckId" element={<ReviewPlaceholder />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

// Placeholder for Review page (to be implemented in Story 7)
function ReviewPlaceholder() {
  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-display-md text-[var(--text-primary)] mb-4">
          Review Session
        </h1>
        <p className="text-body text-[var(--text-secondary)] mb-8">
          Coming soon in Story 7!
        </p>
        <a
          href="/"
          className="inline-flex items-center gap-2 text-[var(--brand-primary)] hover:underline"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>
          Back to Dashboard
        </a>
      </div>
    </div>
  );
}

export default App;
