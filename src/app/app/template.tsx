/** Re-mounts on every move between dashboard sections, so each new page fades in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="pane-in">{children}</div>;
}
