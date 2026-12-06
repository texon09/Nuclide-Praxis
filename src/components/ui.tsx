import type { ComponentProps, ReactNode } from "react";
export function Button(props: ComponentProps<"button">) {
  return <button type="button" {...props} />;
}
export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={"card " + className}>{children}</section>;
}
export function Chip({ children }: { children: ReactNode }) {
  return <span className="chip">{children}</span>;
}
export function Badge({
  children,
  tone = "",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={"badge " + tone}>{children}</span>;
}
export function Callout({
  children,
  tone = "warn",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <aside className={"callout " + tone}>{children}</aside>;
}
