import React from 'react';

export const AdminBlueHeader: React.FC<{
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ title, description, actions }) => (
  <div className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-r from-[#17389a] via-[#1d48be] to-[#2557ce] p-6 text-white shadow-md sm:p-7">
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-white/5 blur-xl"
    />
    <div
      aria-hidden="true"
      className="pointer-events-none absolute right-10 top-1/2 h-48 w-48 -translate-y-1/2 rounded-full border border-white/10 bg-white/5"
    />

    <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h3 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
          {title}
        </h3>
        {description && (
          <p className="mt-1 text-xs text-white/80 sm:text-sm">{description}</p>
        )}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  </div>
);
