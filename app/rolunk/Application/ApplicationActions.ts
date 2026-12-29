"use server";
import { Resend } from "resend";
import { validate, normalizePhone, type Errors } from "./Validation";

const resend = new Resend(process.env.RESEND_API_KEY);

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function toSafeFileSlug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // ékezetek levétele (pl. á -> a, ő -> o)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-") // minden más -> kötőjel
    .replace(/^-+|-+$/g, "") // szélső kötőjelek levágása
    .slice(0, 60);
}

async function verifyRecaptcha(token: string) {
  try {
    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      body: new URLSearchParams({
        secret: process.env.RECAPTCHA_SECRET_KEY!,
        response: token,
      }),
    });
    const json = await res.json();
    return json.success && json.score >= 0.3;
  } catch {
    return false;
  }
}

const row = (label: string, value: string) => `
  <tr>
    <td style="padding:6px 0;color:#6b7280;width:90px;font-weight:500;">${label}:</td>
    <td style="padding:6px 0;color:#111827;font-weight:600;">${value}</td>
  </tr>`;

//serverlessen nem megbízható.
const COOLDOWN = 5 * 60 * 1000;
const recent = new Map<string, number>();

export type Result = { ok: boolean; message: string; errors?: Errors };

async function toAttachment(file: File, filename: string) {
  const content = Buffer.from(await file.arrayBuffer());
  if (content.subarray(0, 5).toString() !== "%PDF-") return null;
  return { filename, content };
}

export async function apply(data: FormData): Promise<Result> {
  const success = { ok: true, message: "Köszönjük a jelentkezést!" };

  const token = String(data.get("recaptchaToken") ?? "");
  // fax_number: honeypot, ember nem látja
  if (!token) return { ok: false, message: "Spam gyanús levél." };

  const errors = validate(data);
  if (Object.keys(errors).length)
    return { ok: false, message: "Javítsd a hibás mezőket.", errors };

  const name = String(data.get("name")).trim();
  const email = String(data.get("email")).trim().toLowerCase();
  const telephone = normalizePhone(String(data.get("telephone")));
  const nameSlug = toSafeFileSlug(name) || "jelentkezo";

  const cv = await toAttachment(data.get("cv") as File, `${nameSlug}-cv.pdf`);
  if (!cv)
    return {
      ok: false,
      message: "Javítsd a hibás mezőket.",
      errors: { cv: "Ez nem érvényes PDF." },
    };

  const attachments = [cv];
  const letterFile = data.get("letter") as File | null;
  if (letterFile && letterFile.size > 0) {
    const letter = await toAttachment(
      letterFile,
      `${nameSlug}-motivacios-level.pdf`,
    );
    if (!letter)
      return {
        ok: false,
        message: "Javítsd a hibás mezőket.",
        errors: { letter: "Ez nem érvényes PDF." },
      };
    attachments.push(letter);
  }

  if (!(await verifyRecaptcha(token)))
    return { ok: false, message: "reCAPTCHA ellenőrzés sikertelen." };

  if (Date.now() - (recent.get(email) ?? 0) < COOLDOWN)
    return {
      ok: false,
      message:
        "Ezzel az e-mail címmel most küldtél jelentkezést. Próbáld újra pár perc múlva.",
    };
  recent.set(email, Date.now()); // küldés előtt, hogy a párhuzamos kérés is elakadjon

  const submittedAt = new Intl.DateTimeFormat("hu-HU", {
    timeZone: "Europe/Budapest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());

  try {
    const { error } = await resend.emails.send({
      from: "SYA Solutions <kapcsolat@sya-solutions.hu>",
      // to: "kapcsolat@sya-solutions.hu",
      to: "capitalboss75@gmail.com",
      replyTo: email,
      subject: `Állásjelentkezés: ${name}`,
      html: `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:2560px;margin:0 auto;color:#1f2937;line-height:1.5;border:1px solid #e5e7eb;border-radius:8px;padding:24px;background-color:#ffffff;">
  <h2 style="margin:0 0 16px;color:#111827;font-size:18px;font-weight:600;border-bottom:2px solid #f3f4f6;padding-bottom:12px;">
    Új jelentkezés érkezett a weboldalról. 
  </h2>
  <table style="width:100%;border-collapse:collapse;font-size:14px;">
    ${row("Név", escapeHtml(name))}
    ${row("E-mail", `<a href="mailto:${escapeHtml(email)}" style="color:#2563eb;text-decoration:none;">${escapeHtml(email)}</a>`)}
    ${row("Telefon", escapeHtml(telephone))}
    ${row("Jelentkezett", escapeHtml(submittedAt))}
  </table>
</div>`,
      attachments,
    });
    if (error) throw error;
    return success;
  } catch (error) {
    console.error("Resend hiba:", error);
    recent.delete(email);
    return { ok: false, message: "Nem sikerült elküldeni, próbáld újra." };
  }
}
