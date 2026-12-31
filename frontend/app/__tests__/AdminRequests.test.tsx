import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminRequests from "@/app/components/admin/AdminRequests";
import type { PendingRequest } from "@/app/components/admin/RequestCard";

jest.mock("@/app/hooks/useClubCategories", () => ({
  useClubCategories: () => ({ categories: [{ slug: "tech", label: "Tech" }] }),
}));
jest.mock("@/app/hooks/useInterestCatalogue", () => ({
  useInterestCatalogue: () => ({ interests: [{ slug: "ai", label: "AI" }] }),
}));

const by = { userId: 7, userName: "Noor Haddad", userEmail: "noor@example.com" };
const at = "2026-12-30T18:00:00Z";

const proposal: PendingRequest = {
  kind: "proposal",
  id: 1,
  at,
  request: {
    ...by, id: 1, proposedSlug: "robotics", name: "Robotics Club", description: "We build robots.",
    category: "tech", interests: ["ai"], message: null, status: "PENDING", requestedAt: at,
    reviewedAt: null, featured: true, logo: null, images: [],
    socialLinks: JSON.stringify({ website: "javascript:alert(1)", instagram: "https://instagram.com/robots" }),
  } as unknown as Extract<PendingRequest, { kind: "proposal" }>["request"],
};
const claim: PendingRequest = {
  kind: "claim",
  id: 1,
  at,
  request: {
    ...by, id: 1, clubId: "chess", clubName: "Chess Club", message: "I am the president.",
    status: "PENDING", requestedAt: at, reviewedAt: null,
  } as unknown as Extract<PendingRequest, { kind: "claim" }>["request"],
};

const card = (name: string) =>
  within(screen.getByRole("heading", { name }).closest("li") as HTMLElement);

describe("AdminRequests", () => {
  it("tells a new club from a claim, and never links to a script", () => {
    render(<AdminRequests requests={[proposal, claim]} failed={false} onReview={jest.fn()} />);

    const robots = card("Robotics Club");
    expect(robots.getByText("New club")).toBeInTheDocument();
    expect(robots.getByText("Tech")).toBeInTheDocument();
    expect(robots.getByText("AI")).toBeInTheDocument();
    expect(robots.getByText("Asked to be promoted")).toBeInTheDocument();
    expect(robots.getByRole("link", { name: "Instagram" })).toBeInTheDocument();
    expect(robots.queryByRole("link", { name: "Website" })).not.toBeInTheDocument();
    expect(card("Chess Club").getByText("Ownership claim")).toBeInTheDocument();
  });

  it("approves at once", async () => {
    const onReview = jest.fn().mockResolvedValue(undefined);
    render(<AdminRequests requests={[proposal, claim]} failed={false} onReview={onReview} />);

    await userEvent.click(screen.getByRole("button", { name: "Approve Chess Club" }));
    expect(onReview).toHaveBeenCalledTimes(1);
    expect(onReview).toHaveBeenCalledWith(claim, "approve");
  });

  it("asks once before turning one down", async () => {
    const onReview = jest.fn().mockResolvedValue(undefined);
    render(<AdminRequests requests={[proposal]} failed={false} onReview={onReview} />);

    await userEvent.click(screen.getByRole("button", { name: "Reject Robotics Club" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Turn down this club?");
    await userEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(onReview).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Reject Robotics Club" }));
    await userEvent.click(screen.getByRole("button", { name: "Reject club" }));
    expect(onReview).toHaveBeenCalledWith(proposal, "reject");
  });

  it("says why an answer was refused and lets the admin answer again", async () => {
    const onReview = jest.fn().mockRejectedValue(new Error("boom"));
    render(<AdminRequests requests={[proposal]} failed={false} onReview={onReview} />);

    await userEvent.click(screen.getByRole("button", { name: "Approve Robotics Club" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve Robotics Club" })).toBeEnabled();
  });
});
