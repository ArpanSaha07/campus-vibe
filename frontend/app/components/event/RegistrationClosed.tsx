import Button from "@/app/components/ui/Button";
import { signUpOf } from "@/app/lib/event-text";
import { registrationWords } from "@/app/lib/registration";
import type { EventInstance } from "@/app/types";

/** Registration, or the sale, is over. Somebody who was in time can still say they are going. */
export default function RegistrationClosed({
  event,
  onSetGoing,
  className = "",
}: {
  event: EventInstance;
  onSetGoing: () => void;
  className?: string;
}) {
  const ticket = signUpOf(event) === "ticket";
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <Button size="lg" tone="ghost" disabled className="w-full">
        {registrationWords(event).closed}
      </Button>
      <Button tone="white" onClick={onSetGoing} className="w-full px-3!">
        {ticket ? "Already have a ticket? Set as going" : "Already registered? Set as going"}
      </Button>
    </div>
  );
}
