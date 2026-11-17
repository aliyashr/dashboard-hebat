import React from 'react';

export const AdminBlueHeader: React.FC<{
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ title, description, actions }) => (
  <div className="relative mb-2">

    <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h3 className="text-2xl font-semibold tracking-tight text-[#0b2447] [&_svg]:text-blue-600">
          {title}
        </h3>
        {description && (
          <p className="mt-1 text-[15px] text-slate-500">{description}</p>
        )}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  </div>
);
