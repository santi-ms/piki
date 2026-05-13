import type { ReactNode } from "react";

export type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={`bg-surface-container-lowest rounded-2xl p-8 shadow-card text-center ${className ?? ""}`}
    >
      {icon ? (
        <div className="size-20 mx-auto rounded-full bg-surface-container-high flex items-center justify-center mb-4 text-on-surface-variant">
          {icon}
        </div>
      ) : null}
      <h2 className="text-headline-md font-bold text-on-surface mb-2">
        {title}
      </h2>
      {description ? (
        <p className="text-body-md text-on-surface-variant mb-4 max-w-sm mx-auto">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
