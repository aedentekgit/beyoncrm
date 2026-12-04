import type { ReactNode } from "react";

/** A titled card on a Settings page. */
export function Section({ title, description, icon, badge, children }: { title: string; description?: ReactNode; icon?: ReactNode; badge?: ReactNode; children?: ReactNode }) {
  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-center gap-2.5">
        {icon && <span className="text-brand [&>svg]:size-[18px]">{icon}</span>}
        <h2 className="font-semibold">{title}</h2>
        {badge}
      </div>
      {description && <p className="text-sm text-muted mt-1 max-w-2xl">{description}</p>}
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}
