import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="text-2xl font-black tracking-tight">
      Say<span className="text-brand">.</span>
    </Link>
  );
}

export function cssToObj(css: string): React.CSSProperties {
  return Object.fromEntries(
    css.split(";").filter(Boolean).map((d) => {
      const [k, ...v] = d.split(":");
      return [k.trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v.join(":").trim()];
    }),
  );
}
