/** Switching settings tabs slides only the content, the header and tab list stay put. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="pane-in space-y-6">{children}</div>;
}
