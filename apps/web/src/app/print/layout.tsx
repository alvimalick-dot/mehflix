/** Bare, print-optimised pages: no workspace shell, A4 output. */
export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{`@page { size: A4; margin: 14mm; }`}</style>
      <main id="main" className="min-h-dvh bg-paper print:min-h-0 print:bg-white">
        {children}
      </main>
    </>
  );
}
