import type { EmailDraft, SalesWorkspace } from "./model.ts";
export const recipientList = (text: string) =>
  text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
export function validRecipients(text: string) {
  return (
    !/[\r\n]/.test(text) &&
    (text.trim() === "" ||
      text
        .split(",")
        .every((s) => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(s.trim())))
  );
}
export function newEmailDraft(
  id: string,
  accountId: string | null = null,
  now = new Date().toISOString(),
): EmailDraft {
  return {
    id,
    title: "Untitled email",
    kind: "outreach",
    content: "",
    payload: {
      draftType: "email",
      schema_version: "0.1.0",
      accountId,
      contactId: null,
      opportunityId: null,
      sourceDocumentId: null,
      to: "",
      cc: "",
      subject: "",
      status: "draft",
      createdAt: now,
      updatedAt: now,
    },
  };
}
export function draftReview(w: SalesWorkspace, d: EmailDraft) {
  const contact = w.contacts.find((c) => c.id === d.payload.contactId);
  const recipients = [
    ...recipientList(d.payload.to),
    ...recipientList(d.payload.cc),
  ].map((s) => s.toLowerCase());
  const restricted = w.directory.people.some((person) =>
    person.contact_points.some(
      (p) =>
        p.type === "email" &&
        recipients.includes(p.value.toLowerCase()) &&
        ["restricted", "prohibited"].includes(p.consent_classification),
    ),
  );
  return {
    blocked: contact?.contactPolicy === "do-not-contact" || !!restricted,
    warning:
      contact?.contactPolicy === "do-not-contact"
        ? "This contact is marked do not contact. Keep this as internal drafting only."
        : restricted
          ? "A selected canonical contact point is restricted or prohibited. Keep this as internal drafting only."
          : contact?.contactPolicy === "approved"
            ? "Recorded purpose-specific approval exists. Check that this message matches that purpose and these exact recipients."
            : "Outreach permission is unknown. Verify the basis for contacting these recipients before using this draft.",
  };
}
export function emailCopyText(d: EmailDraft) {
  return `To: ${d.payload.to}\n${d.payload.cc ? `Cc: ${d.payload.cc}\n` : ""}Subject: ${d.payload.subject}\n\n${d.content}`;
}
