import { createFileRoute, redirect } from "@tanstack/react-router";
import { LAST_STAGE } from "../florist/stages";

// The florist page used to live here; it is now the home page, so old links are sent on.
export const Route = createFileRoute("/florist")({
  validateSearch: (search: Record<string, unknown>): { stage?: number } => {
    const value = Number(search["stage"]);
    return Number.isInteger(value) && value >= 1 && value <= LAST_STAGE ? { stage: value } : {};
  },
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/", search, statusCode: 301 });
  },
});
