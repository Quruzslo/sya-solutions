"use client";
import { useState, useTransition } from "react";
import Script from "next/script";
import { apply, type Result } from "./ApplicationActions";
import { TextField, FileField } from "./FormFields";
import { validate, type Errors } from "./Validation";

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      execute: (
        siteKey: string,
        options: { action: string },
      ) => Promise<string>;
    };
  }
}

const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY!;

function getToken() {
  return new Promise<string>((resolve, reject) => {
    const captcha = window.grecaptcha;
    if (!captcha) return reject(new Error("not loaded"));
    captcha.ready(() => {
      captcha.execute(siteKey, { action: "career_form" }).then(resolve, reject);
    });
  });
}

export default function AppForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [result, setResult] = useState<Result | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;

    const data = new FormData(e.currentTarget);
    const found = validate(data);
    setErrors(found);
    setResult(null);
    if (Object.keys(found).length) return;

    startTransition(async () => {
      try {
        data.set("recaptchaToken", await getToken());
      } catch {
        setResult({
          ok: false,
          message: "A biztonsági ellenőrzés még tölt, próbáld újra.",
        });
        return;
      }

      try {
        const res = await apply(data);
        setErrors(res.errors ?? {});
        setResult(res);
      } catch {
        setResult({ ok: false, message: "Hálózati hiba, próbáld újra." });
      }
    });
  }

  // gépelés közben eltűnik a hiba, fájlnál azonnal ellenőriz
  function handleChange(e: React.FormEvent<HTMLFormElement>) {
    const input = e.target as HTMLInputElement;
    const key = input.name as keyof Errors;
    const next =
      input.type === "file"
        ? validate(new FormData(e.currentTarget))[key]
        : undefined;
    setErrors((prev) => ({ ...prev, [key]: next }));
  }

  // mező elhagyásakor ellenőriz
  function handleBlur(e: React.FocusEvent<HTMLFormElement>) {
    const input = e.target as unknown as HTMLInputElement;
    if (input.type === "file" || !input.value) return;
    const key = input.name as keyof Errors;
    const next = validate(new FormData(e.currentTarget))[key];
    setErrors((prev) => ({ ...prev, [key]: next }));
  }

  // sikeres küldés után nincs form, nem lehet újraküldeni
  if (result?.ok)
    return (
      <p
        role="status"
        className="p-[10px] text-center text-[20px] font-semibold text-zold"
      >
        {result.message}
      </p>
    );

  return (
    <div className="w-full md:max-w-[1440px] flex flex-col mx-auto p-[10px]">
      <Script
        src={`https://www.google.com/recaptcha/api.js?render=${siteKey}`}
        strategy="afterInteractive"
      />
      <form
        noValidate
        onSubmit={handleSubmit}
        onChange={handleChange}
        onBlur={handleBlur}
        className="flex flex-col gap-[25px]"
      >
        <TextField name="name" label="Név" required error={errors.name} />
        <TextField
          name="email"
          type="email"
          label="E-mail cím"
          required
          error={errors.email}
        />
        <TextField
          name="telephone"
          type="tel"
          label="Telefonszámod"
          required
          error={errors.telephone}
        />
        <FileField name="cv" label="Önéletrajz" required error={errors.cv} />
        <FileField
          name="letter"
          label="Motivációs levél (opcionális)"
          error={errors.letter}
        />

        <div>
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="adatkezeles"
              className="mt-1 h-5 w-5 accent-zold"
            />
            <span>
              Elfogadom az{" "}
              <a
                href="/adatvedelem"
                target="_blank"
                className="text-arany underline"
              >
                adatkezelési tájékoztatóban
              </a>{" "}
              foglaltakat.
            </span>
          </label>
          {errors.adatkezeles && (
            <p role="alert" className="mt-[6px] text-[14px] text-red-600">
              {errors.adatkezeles}
            </p>
          )}
        </div>

        <input
          type="text"
          name="fax_number"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />

        {result && (
          <p role="alert" className="text-center text-red-600">
            {result.message}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="min-h-[50px] rounded-[15px] bg-zold font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Küldés..." : "Jelentkezem"}
        </button>
      </form>
    </div>
  );
}
