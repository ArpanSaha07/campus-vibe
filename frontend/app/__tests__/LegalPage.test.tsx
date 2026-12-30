import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PrivacyPolicyPage from "@/app/(main)/privacy-policy/page";
import TermsOfServicePage from "@/app/(main)/terms-of-service/page";

jest.mock("next/navigation", () => ({ useRouter: () => ({}) }));

const contents = () => screen.getByRole("navigation", { name: "On this page" });

describe.each([
  ["Terms", TermsOfServicePage],
  ["Privacy", PrivacyPolicyPage],
])("the %s page", (label, LegalPage) => {
  it("lists every section, in order, and each link has its section", () => {
    const { container } = render(<LegalPage />);
    const links = [...contents().querySelectorAll("a")];
    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(links.map((link, i) => `${i + 1}. ${link.textContent}`)).toEqual(
      headings.map((heading) => heading.textContent),
    );
    links.forEach((link) =>
      expect(container.querySelector(link.getAttribute("href")!)).toBeInTheDocument(),
    );
  });

  it("marks which of the two documents this is", () => {
    render(<LegalPage />);
    const tabs = screen.getByRole("navigation", { name: "Terms and privacy" });
    expect(within(tabs).getByRole("link", { current: "page" })).toHaveTextContent(label);
  });
});

describe("the contents of a legal page", () => {
  it("closes the phone's list once a section is picked", async () => {
    render(<TermsOfServicePage />);
    const toggle = screen.getByRole("button", { name: "Jump to a section" });
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(within(contents()).getByRole("link", { name: "Acceptable use" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("follows the section being read", () => {
    render(<TermsOfServicePage />);
    const top = (y: number) => ({ top: y }) as DOMRect;
    screen.getAllByRole("heading", { level: 2 }).forEach((heading, i) => {
      heading.parentElement!.getBoundingClientRect = () => top(i < 3 ? 24 : 900);
    });
    fireEvent.scroll(window);
    expect(contents().querySelector("[aria-current]")).toHaveTextContent("User responsibilities");
  });
});
