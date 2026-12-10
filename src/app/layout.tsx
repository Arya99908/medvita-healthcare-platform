import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import "./medvita-demo.css";
import { DisplayPreferencesControl, DisplayPreferencesProvider } from "@/components/display-preferences";

export const metadata: Metadata = {
  title: "MEDVITA · Your connected care companion",
  description: "A fictional, frontend-only healthcare demonstration. Your Health. Your Life. One Connected Ecosystem.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <DisplayPreferencesProvider>
          <DisplayPreferencesControl />
          {children}
          <footer className="site-copyright-footer">
            <nav className="footer-legal-links" aria-label="Plans and legal policies">
              <Link href="/pricing">Plans &amp; Pricing</Link>
              <Link href="/privacy">Privacy Policy</Link>
              <Link href="/terms">Terms of Service</Link>
              <Link href="/refund-policy">Refund &amp; Cancellation</Link>
            </nav>
            <p>
              (© 2026 MedVita. All Rights Reserved. Original software, source code,
              design and documentation. Unauthorised reproduction or distribution
              is prohibited. Created by Rahul Arya AV )
            </p>
          </footer>
        </DisplayPreferencesProvider>
      </body>
    </html>
  );
}
