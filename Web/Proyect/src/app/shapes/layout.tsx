import { notFound } from "next/navigation";

/** Dev-only gate: /shapes is the wireframe iteration page for hero
 * geometry. Production users should not see it. */
export default function ShapesLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV !== "development") notFound();
  return <>{children}</>;
}
