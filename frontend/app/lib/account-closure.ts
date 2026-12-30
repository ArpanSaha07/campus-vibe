import { apiFetch } from "@/app/lib/api";
import { leaveClosedAccount } from "@/app/lib/session";
import { isAdmin } from "@/app/lib/user";
import type { ManagedClub, User } from "@/app/types";

/**
 * What someone must do before their account can be closed, in Arpan's words.
 *
 * The server decides (AccountClosureService, with the same three sentences).
 * This is so they read it on arrival rather than after pressing the button.
 */
export function closureBlockers(user: User, clubs: ManagedClub[]) {
  return {
    platform: isAdmin(user) ? "Transfer platform ownership to another person." : null,
    owned: clubs.filter((club) => club.role === "CLUB_OWNER"),
    ownedMessage: "Transfer club/s ownership to another person.",
    administered: clubs.filter((club) => club.role === "CLUB_ADMIN"),
    administeredMessage: "Leave the club/s you are admin of.",
  };
}

/** Deletes the account and everything about the person. There is no way back. */
export async function closeAccount(): Promise<void> {
  await apiFetch<void>("/api/v1/users/me", { method: "DELETE", auth: true });
  await leaveClosedAccount();
}
