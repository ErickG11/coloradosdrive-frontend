export interface Eligibility {
  enrollmentId: string;
  eligible: boolean;
  exams: { fulfilled: boolean; approved: number; required: number };
  payments: { fulfilled: boolean; balance: number | null };
  practice: {
    fulfilled: boolean;
    attendedMinutes: number | null;
    attendedHours: number | null;
    requiredHours: number | null;
    requiresReview: boolean;
  };
}
export interface Certificate {
  id: string;
  enrollment_id: string;
  student_id: string;
  full_name: string;
  course_type: "A" | "B";
  graduation_date: string;
  verification_code: string;
  status: "vigente" | "revocado";
  issued_at: string;
  revoked_at: string | null;
  revoked_by: string | null;
  revoke_reason: string | null;
  regenerated_from: string | null;
}
export interface CertificateEnrollment {
  eligibility: Eligibility;
  certificate: Certificate | null;
}
export interface CertificatePage {
  items: Certificate[];
  total: number;
  page: number;
  pageSize: number;
}
export type Verification =
  | { estado: "válido"; nombre: string; tipoCurso: "A" | "B"; fechaGraduacion: string }
  | { estado: "revocado" };
