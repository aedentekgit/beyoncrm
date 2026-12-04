/** Switching a CRM's tabs (modules, team, billing…) slides only the content below the header. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="pane-in">{children}</div>;
}
