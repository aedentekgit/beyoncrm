/** Moving between admin pages slides only the content; the sidebar stays put. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="pane-in">{children}</div>;
}
