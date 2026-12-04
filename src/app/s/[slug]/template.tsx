/** Moving between a hosted CRM's modules fades the new screen in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="pane-in">{children}</div>;
}
