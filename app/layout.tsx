import type { Metadata } from 'next';
import AuthProvider from '@/components/AuthProvider';
import './globals.css';

export const metadata: Metadata = {
  title: '3D File Optimizer — Analyze & Optimize G-code, STL, OBJ',
  description: 'Free online tool to analyze and optimize your 3D print files. Parse G-code stats, reduce file size, remove redundant commands, and speed up your prints.',
  keywords: '3d printing, gcode optimizer, stl analyzer, 3d file tools, gcode parser, print optimization',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-50 text-gray-900 antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
