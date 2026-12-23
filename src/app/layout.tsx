import "@/styles/tokens.css";
import "@/styles/base.css";

export const metadata = { title: "PHINMA SLC Learning Analytics & Deliberation System" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
