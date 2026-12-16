import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { LocaleProvider } from "./components/misc/locale";
import { ThemeProvider } from "./components/misc/theme";
import { ToastProvider } from "./components/misc/toast";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mwanga — Sign in",
  description: "Sign in to Mwanga battery swap operations",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0f12" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable}`} data-locale="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("mwanga-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;var l=localStorage.getItem("mwanga-locale");if(l==="en"||l==="fr"){document.documentElement.lang=l;document.documentElement.dataset.locale=l;}}catch(e){}`,
          }}
        />
        <LocaleProvider>
          <ThemeProvider>
            <ToastProvider>
              {/* Modals and drawers portal outside this root and make it inert while open (use-dialog-layer). */}
              <div id="app-root">{children}</div>
            </ToastProvider>
          </ThemeProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
