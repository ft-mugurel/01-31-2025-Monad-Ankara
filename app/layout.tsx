import './globals.css';

export const metadata = {
  title: 'DecentraX',
  description: 'Decentralized Text Sharing with Democratic Moderation',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
