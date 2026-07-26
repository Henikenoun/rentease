import { initials } from "@/lib/formatters";

export function Avatar({
  firstName,
  lastName,
  tone = "sage",
}: {
  firstName: string;
  lastName: string;
  tone?: "sage" | "coral" | "blue" | "amber";
}) {
  return (
    <span className={`avatar avatar--${tone}`} aria-label={`${firstName} ${lastName}`}>
      {initials(firstName, lastName)}
    </span>
  );
}
