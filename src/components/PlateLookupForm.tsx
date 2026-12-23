"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle, Search } from "lucide-react";
import { extractLookupPrefix } from "@/lib/domain/plate";
import { btnPrimary, inputBase } from "@/lib/ui";

export function PlateLookupForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = extractLookupPrefix(value);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    startTransition(() => {
      router.push(`/muayene/${encodeURIComponent(result.prefix)}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <label
        htmlFor="plate-lookup"
        className="block text-xs font-bold uppercase tracking-[0.14em] text-muted"
      >
        Plakanız
      </label>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <input
            id="plate-lookup"
            name="plate"
            type="text"
            inputMode="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={12}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              if (error) setError(null);
            }}
            placeholder="Örn. KA 123 veya sadece KA"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "plate-error" : "plate-help"}
            className={`${inputBase} pl-12 text-lg font-semibold tracking-wide uppercase`}
          />
        </div>
        <button type="submit" className={btnPrimary} disabled={isPending}>
          {isPending ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
          ) : (
            <ArrowRight className="size-4" aria-hidden />
          )}
          Tarihimi göster
        </button>
      </div>
      {error ? (
        <p id="plate-error" role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : (
        <p id="plate-help" className="text-sm leading-relaxed text-muted">
          Tam plakanızı yazabilirsiniz. Sistem yalnızca harf önekini (K, KA gibi)
          kullanır; plakanın tamamı kaydedilmez ve adres çubuğunda görünmez.
        </p>
      )}
    </form>
  );
}
