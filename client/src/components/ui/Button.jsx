import React from 'react';

const VARIANT_CLASSES = {
  primary:
    'bg-[#4F46E5] text-white hover:bg-indigo-700 focus:ring-indigo-500 border border-transparent shadow-xs',
  secondary:
    'bg-[#7C3AED] text-white hover:bg-violet-700 focus:ring-violet-500 border border-transparent shadow-xs',
  outline:
    'bg-white text-[#111827] hover:bg-slate-50 focus:ring-indigo-500 border border-slate-200',
  ghost:
    'bg-transparent text-slate-700 hover:bg-slate-100 focus:ring-indigo-500 border border-transparent',
  danger:
    'bg-white text-[#E11D48] hover:bg-rose-50 focus:ring-rose-400 border border-rose-200',
};

const SIZE_CLASSES = {
  sm: 'px-3 py-1.5 text-xs gap-1.5 rounded-lg',
  md: 'px-4 py-2.5 text-sm gap-2 rounded-xl',
  lg: 'px-5 py-3 text-sm gap-2 rounded-xl',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...props
}) {
  const hasDisplayOverride = /\b(hidden|block|flex|inline-flex|grid)\b/.test(className);
  return (
    <button
      type={type}
      className={`${hasDisplayOverride ? '' : 'inline-flex '}items-center justify-center font-semibold transition focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
