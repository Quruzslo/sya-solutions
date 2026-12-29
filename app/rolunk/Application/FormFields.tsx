"use client";
import { useState } from "react";

const glow = "focus-within:shadow-[0px_0px_15px_10px_rgba(188,255,158,0.3)]";

type FieldProps = {
  name: string;
  label: string;
  required?: boolean;
  error?: string;
};

function ErrorText({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p
      id={id}
      role="alert"
      className="mt-[6px] px-[15px] text-[14px] text-red-600"
    >
      {error}
    </p>
  );
}

export function TextField({
  name,
  label,
  type = "text",
  required,
  error,
}: FieldProps & { type?: "text" | "email" | "tel" }) {
  return (
    <div>
      <div
        className={`relative flex min-h-[50px] flex-col rounded-[15px] border shadow-md transition-shadow duration-300 ${glow} ${error ? "border-red-600" : "border-zold"}`}
      >
        <input
          id={name}
          name={name}
          type={type}
          required={required}
          placeholder=" "
          aria-invalid={!!error}
          aria-describedby={error ? `${name}-error` : undefined}
          className="peer z-10 min-h-[50px] rounded-[5px] px-[15px] outline-none"
        />
        <label
          htmlFor={name}
          className="absolute z-0 left-[15px] top-1/2 -translate-y-1/2 text-[20px] bg-feher rounded-[5px] font-semibold text-zold transition-all duration-300 peer-focus:z-20 peer-focus:text-white peer-focus:top-0 peer-focus:bg-zold peer-focus:px-[10px] peer-focus:text-[14px] peer-not-placeholder-shown:z-20 peer-not-placeholder-shown:top-0 peer-not-placeholder-shown:px-[5px] peer-not-placeholder-shown:text-[14px]"
        >
          {label}
        </label>
      </div>
      <ErrorText id={`${name}-error`} error={error} />
    </div>
  );
}

export function FileField({ name, label, required, error }: FieldProps) {
  const [fileName, setFileName] = useState("");

  return (
    <div>
      <label
        className={`flex min-h-[50px] cursor-pointer items-center justify-between gap-[10px] rounded-[15px] border border-dashed px-[15px] shadow-md transition-shadow duration-300 ${glow} ${error ? "border-red-600" : "border-zold"}`}
      >
        <span className="truncate text-[18px] font-semibold text-zold">
          {fileName || label}
        </span>
        <span className="shrink-0 rounded-[5px] bg-zold px-[10px] py-[5px] text-[14px] text-white">
          PDF feltöltése
        </span>
        <input
          type="file"
          name={name}
          accept="application/pdf"
          required={required}
          className="sr-only"
          aria-invalid={!!error}
          aria-describedby={error ? `${name}-error` : undefined}
          onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
        />
      </label>
      <ErrorText id={`${name}-error`} error={error} />
    </div>
  );
}
