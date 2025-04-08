import React from 'react';
import { Button, IconButton } from '../components/Button.js';

// This is a Next.js page component
export default function HomePage() {
  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Next.js Page Example</h1>

      <div className="flex space-x-4">
        <Button text="Click me" onClick={() => console.log('Button clicked')} />
        <IconButton icon="★" onClick={() => console.log('Icon button clicked')} />
      </div>

      <p className="mt-4">
        This page demonstrates imports from component files that should not be
        marked as unused exports.
      </p>
    </div>
  );
}