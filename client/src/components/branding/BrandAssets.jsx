import React from 'react';

/** CODE STORM team emblem supplied by the project team. */
export function TeamEmblem({ className = '', ...props }) {
  return (
    <img
      src="/brand/code-storm-emblem.png"
      alt="CODE STORM emblem"
      decoding="async"
      className={className}
      {...props}
    />
  );
}

/** CODE STORM wordmark supplied by the project team. */
export function TeamWordmark({ className = '', ...props }) {
  return (
    <img
      src="/brand/code-storm-wordmark.png"
      alt="CODE STORM"
      decoding="async"
      className={className}
      {...props}
    />
  );
}
