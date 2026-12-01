import type { Metadata } from "next";
import { CertificateVerification } from "@/components/certificates/CertificateVerification";

export const metadata: Metadata = {
  title: { absolute: "Verificación de certificado | Colorados Drive" },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function VerificationPage({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  return <CertificateVerification key={codigo} code={codigo} />;
}
