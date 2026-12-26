import React from 'react';

const TONES = {
  indigo: 'bg-indigo-50 text-[#4F46E5] border-indigo-200',
  violet: 'bg-violet-50 text-[#7C3AED] border-violet-200',
  confirmed: 'bg-green-50 text-[#16A34A] border-green-200',
  unclear: 'bg-amber-50 text-[#D97706] border-amber-200',
  missing: 'bg-rose-50 text-[#E11D48] border-rose-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function Badge({ tone = 'neutral', className = '', children, ...props }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        TONES[tone] || TONES.neutral
      } ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
