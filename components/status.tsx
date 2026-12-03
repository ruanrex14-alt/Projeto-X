"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Recarrega a página a cada poucos segundos enquanto houver vídeo na fila ou gerando. */
export function AutoRefresh({ ativo, ms = 4000 }: { ativo: boolean; ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!ativo) return;
    const t = setInterval(() => router.refresh(), ms);
    return () => clearInterval(t);
  }, [ativo, ms, router]);
  return null;
}

const LABEL: Record<string, { txt: string; cls: string }> = {
  na_fila: { txt: "Na fila", cls: "bg-zinc-800 text-zinc-200" },
  gerando: { txt: "Gerando", cls: "bg-amber-950 text-amber-200" },
  pronto: { txt: "Pronto", cls: "bg-emerald-950 text-emerald-200" },
  erro: { txt: "Erro", cls: "bg-red-950 text-red-200" },
};

export function StatusBadge({ status }: { status: string }) {
  const l = LABEL[status] ?? { txt: status, cls: "bg-zinc-800" };
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${l.cls}`}>{l.txt}</span>;
}
