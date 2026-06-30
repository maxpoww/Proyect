import { notFound } from "next/navigation";

/** Dev-only gate: the /logo whiteboard is for iterating on the wordmark
 * in isolation. Hide from production crawlers and users. */
export default function LogoLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV !== "development") notFound();
  return <>{children}</>;
}
