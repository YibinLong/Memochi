// Toast Container Component
// Implements Story 10.3: Toast Notifications and Feedback
// - Task 10.3.3: Create toast store for managing notifications

import { useToastStore } from "../stores/toastStore";
import { Toast } from "./Toast";

/**
 * ToastContainer renders all active toasts from the global toast store.
 * It should be placed once at the root of your application (e.g., in App.tsx).
 *
 * Toasts are displayed in the top-right corner and stack vertically.
 */
export function ToastContainer() {
  const { toasts, removeToast } = useToastStore();

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      className="toast-container fixed top-4 right-4 z-[100] flex flex-col gap-3 pointer-events-none"
      aria-label="Notifications"
      role="region"
    >
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto">
          <Toast
            id={toast.id}
            message={toast.message}
            type={toast.type}
            onClose={removeToast}
          />
        </div>
      ))}
    </div>
  );
}
