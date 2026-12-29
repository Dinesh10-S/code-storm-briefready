import React from 'react';

export default function Card({ className = '', padding = 'p-5 sm:p-6', children, ...props }) {
  return (
    <div
      className={`motion-card rounded-2xl border border-slate-200/90 bg-white shadow-xs ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
