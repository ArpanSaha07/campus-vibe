"use client";

import { usePathname } from "next/navigation";
import { PanelLeftOpen } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import ChatDrawer from "@/app/components/planner/ChatDrawer";
import ConversationSidebar from "@/app/components/planner/ConversationSidebar";
import { usePlanner } from "@/app/components/planner/PlannerProvider";
import { activeChatId } from "@/app/lib/planner";

/**
 * Saved chats beside the conversation on desktop, where they can be hidden, and
 * in a drawer on a phone, where the conversation needs the whole width.
 */
export default function PlannerShell({ children }: { children: ReactNode }) {
  const { status, conversations, usage, threads, remove } = usePlanner();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const signedIn = status === "ready";

  // Any navigation closes the drawer, including Back.
  useEffect(() => setDrawerOpen(false), [pathname]);

  const list = {
    conversations,
    threads,
    usage,
    activeId: activeChatId(pathname),
    onDelete: remove,
  };
  const openButton =
    "h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-xl hover:bg-night-600";

  return (
    <main className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 lg:px-12 lg:pb-8">
      {signedIn && !hidden && (
        <aside className="hidden w-[328px] flex-none overflow-hidden rounded-3xl bg-night-800 lg:block">
          <ConversationSidebar {...list} onClose={() => setHidden(true)} closeLabel="Hide chats" />
        </aside>
      )}

      <div className="relative flex min-w-0 flex-1 flex-col">
        {signedIn && (
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open chats"
            aria-expanded={drawerOpen}
            className={`absolute top-6 left-1.5 z-10 flex lg:hidden ${openButton}`}
          >
            <PanelLeftOpen className="h-6 w-6" aria-hidden="true" />
          </button>
        )}
        {signedIn && hidden && (
          <button
            type="button"
            onClick={() => setHidden(false)}
            aria-label="Show chats"
            className={`absolute top-3 left-0 z-10 hidden lg:flex ${openButton}`}
          >
            <PanelLeftOpen className="h-6 w-6" aria-hidden="true" />
          </button>
        )}
        {children}
      </div>

      {signedIn && drawerOpen && (
        <ChatDrawer onClose={() => setDrawerOpen(false)}>
          <ConversationSidebar
            {...list}
            onClose={() => setDrawerOpen(false)}
            closeLabel="Close chats"
            newChatAtBottom
            onNavigate={() => setDrawerOpen(false)}
          />
        </ChatDrawer>
      )}
    </main>
  );
}
