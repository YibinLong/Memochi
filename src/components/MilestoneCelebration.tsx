// MilestoneCelebration component - Story 11.4
// Shows a celebratory modal when a streak milestone is achieved

import { useEffect, useState } from "react";

interface MilestoneCelebrationProps {
  milestone: number;
  onClose: () => void;
}

// Get celebration message based on milestone
function getMilestoneMessage(milestone: number): {
  title: string;
  message: string;
  emoji: string;
} {
  switch (milestone) {
    case 7:
      return {
        title: "One Week Streak!",
        message: "You've studied for 7 days in a row. Great start!",
        emoji: "🔥",
      };
    case 14:
      return {
        title: "Two Week Streak!",
        message: "14 days of consistent learning. You're building a habit!",
        emoji: "⭐",
      };
    case 30:
      return {
        title: "One Month Streak!",
        message: "30 days of dedication. You're unstoppable!",
        emoji: "🏆",
      };
    case 50:
      return {
        title: "50 Day Streak!",
        message: "Half a hundred days! Your commitment is remarkable.",
        emoji: "💪",
      };
    case 100:
      return {
        title: "100 Day Streak!",
        message: "A century of learning! You're a true champion.",
        emoji: "🎯",
      };
    case 150:
      return {
        title: "150 Day Streak!",
        message: "Five months of daily practice. Incredible!",
        emoji: "🚀",
      };
    case 200:
      return {
        title: "200 Day Streak!",
        message: "200 days! Your dedication is inspiring.",
        emoji: "💎",
      };
    case 365:
      return {
        title: "One Year Streak!",
        message: "365 days! A full year of daily learning. Legendary!",
        emoji: "👑",
      };
    case 500:
      return {
        title: "500 Day Streak!",
        message: "500 days! You've mastered consistency itself.",
        emoji: "🌟",
      };
    case 1000:
      return {
        title: "1000 Day Streak!",
        message: "1000 days! You are a learning legend!",
        emoji: "🏅",
      };
    default:
      return {
        title: `${milestone} Day Streak!`,
        message: "Keep up the amazing work!",
        emoji: "🎉",
      };
  }
}

export function MilestoneCelebration({
  milestone,
  onClose,
}: MilestoneCelebrationProps) {
  const [isVisible, setIsVisible] = useState(false);
  const { title, message, emoji } = getMilestoneMessage(milestone);

  useEffect(() => {
    // Trigger entrance animation
    const timer = setTimeout(() => setIsVisible(true), 50);
    return () => clearTimeout(timer);
  }, []);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(onClose, 300); // Wait for exit animation
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center transition-all duration-300 ${
        isVisible ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Modal */}
      <div
        className={`relative bg-[var(--bg-primary)] rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] p-8 max-w-md mx-4 transform transition-all duration-300 ${
          isVisible ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
        }`}
      >
        {/* Emoji */}
        <div className="text-center mb-4">
          <span className="text-6xl animate-bounce inline-block">{emoji}</span>
        </div>

        {/* Title */}
        <h2 className="text-display-sm text-[var(--text-primary)] text-center mb-2">
          {title}
        </h2>

        {/* Message */}
        <p className="text-body-lg text-[var(--text-secondary)] text-center mb-6">
          {message}
        </p>

        {/* Streak counter */}
        <div className="bg-[var(--bg-secondary)] rounded-[var(--radius-lg)] p-4 text-center mb-6">
          <div className="text-mono text-4xl font-bold text-[var(--warning)]">
            {milestone}
          </div>
          <div className="text-caption text-[var(--text-tertiary)] uppercase tracking-wider">
            Day Streak
          </div>
        </div>

        {/* Close button */}
        <button
          onClick={handleClose}
          className="w-full btn-primary py-3 text-body-lg"
        >
          Keep Going!
        </button>
      </div>
    </div>
  );
}
