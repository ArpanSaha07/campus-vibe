"use client";

import { useState } from "react";
import Button from "@/app/components/ui/Button";
import PageTitle from "@/app/components/ui/PageTitle";
import { unsubscribe, unsubscribeLabel } from "@/app/lib/unsubscribe";

const SETTINGS = "/profile/edit/notifications";

/**
 * Turns off the one email its link came from. It waits for a press, because
 * mail scanners open every link in a message.
 */
export default function Unsubscribe({ token }: { token?: string }) {
  const [state, setState] = useState<"ready" | "sending" | "done" | "failed">("ready");
  const label = unsubscribeLabel(token);

  async function turnOff() {
    if (!token) return;
    setState("sending");
    try {
      await unsubscribe(token);
      setState("done");
    } catch {
      setState("failed");
    }
  }

  if (!label) {
    return (
      <Message title="This link is not complete">
        <p>Open it from the email again, or choose your emails in Settings.</p>
        <Button href={SETTINGS}>Email settings</Button>
      </Message>
    );
  }

  if (state === "done") {
    return (
      <Message title="Done">
        <p role="status">You won&apos;t get {label} any more. Your other emails stay as they were.</p>
        <Button href={SETTINGS} tone="ghost">
          All email settings
        </Button>
      </Message>
    );
  }

  return (
    <Message title={`Turn off ${label}?`}>
      <p>You can turn this back on in Settings at any time.</p>
      <Button onClick={turnOff} disabled={state === "sending"}>
        {state === "sending" ? "Turning off…" : "Turn off"}
      </Button>
      {state === "failed" && (
        <p role="alert" className="font-semibold text-neon-red">
          That didn&apos;t work. Try again, or change it in Settings.
        </p>
      )}
    </Message>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-5 text-[17px] text-haze-200">
      <PageTitle>{title}</PageTitle>
      {children}
    </div>
  );
}
