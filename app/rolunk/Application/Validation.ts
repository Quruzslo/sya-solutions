export const MAX_SIZE = 2 * 1024 * 1024;

export type Errors = Partial<
  Record<
    "name" | "email" | "telephone" | "cv" | "letter" | "adatkezeles",
    string
  >
>;

export const normalizePhone = (value: string) =>
  value.replace(/[\s\-/()]/g, "");

const text = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim();

function fileError(value: FormDataEntryValue | null, required: boolean) {
  if (!(value instanceof File) || value.size === 0)
    return required ? "Töltsd fel az önéletrajzod." : undefined;
  if (!value.name.toLowerCase().endsWith(".pdf"))
    return "Csak PDF tölthető fel.";
  if (value.size > MAX_SIZE) return "A fájl legfeljebb 2 MB lehet.";
}

export function validate(data: FormData): Errors {
  const errors: Errors = {
    name: /^[\p{L} .'-]{3,100}$/u.test(text(data, "name"))
      ? undefined
      : "Add meg a teljes neved (csak betűk).",
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text(data, "email"))
      ? undefined
      : "Érvénytelen e-mail cím.",
    telephone: /^(\+36|06)(20|30|31|50|70)\d{7}$/.test(
      normalizePhone(text(data, "telephone")),
    )
      ? undefined
      : "Magyar mobilszámot adj meg, pl. +36 30 123 4567.",
    cv: fileError(data.get("cv"), true),
    letter: fileError(data.get("letter"), false),
    adatkezeles: data.get("adatkezeles")
      ? undefined
      : "Az adatkezelés elfogadása kötelező.",
  };

  // csak a tényleges hibák maradjanak
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v));
}
