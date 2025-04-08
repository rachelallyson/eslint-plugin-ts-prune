import React from 'react';

// This component will only be used in Next.js pages
export function Button({ text, onClick }: { text: string; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
    >
      {text}
    </button>
  );
}

// This component will also only be used in Next.js pages
export function IconButton({ icon, onClick }: { icon: string; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className="p-2 bg-gray-200 rounded-full hover:bg-gray-300"
    >
      <span>{icon}</span>
    </button>
  );
}

// This helper function will not be used anywhere (should be reported as unused)
export function formatButtonText(text: string): string {
  return text.toUpperCase();
}

// This constant won't be used anywhere (should be reported as unused)
export const BUTTON_VARIANTS = ['primary', 'secondary', 'danger'];