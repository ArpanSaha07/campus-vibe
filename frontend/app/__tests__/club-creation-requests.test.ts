import { proposeClub, uploadProposalPictures } from "@/app/lib/club-creation-requests";

const mockApiFetch = jest.fn();
jest.mock("@/app/lib/api", () => ({
  ...jest.requireActual("@/app/lib/api"),
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
}));

const file = (name: string) => new File(["x"], name, { type: "image/png" });

beforeEach(() => mockApiFetch.mockReset().mockResolvedValue({ id: 7 }));

it("sends whether the club asks to be promoted", async () => {
  await proposeClub({
    name: "Robotics",
    description: "We build robots.",
    category: "tech",
    interests: [],
    message: "",
    socialLinks: { email: "", website: "", facebook: "", instagram: "", linkedin: "", linktree: "" },
    featured: true,
  });
  expect(JSON.parse(mockApiFetch.mock.calls[0][1].body)).toMatchObject({ featured: true });
});

it("uploads one picture per request, the logo first and the photos in order", async () => {
  const [logo, a, b] = ["logo.png", "a.png", "b.png"].map(file);
  await expect(uploadProposalPictures(7, logo, [a, b])).resolves.toBe(true);

  const sent = mockApiFetch.mock.calls.map(([path, options]) => [
    path,
    (options.body.get("file") ?? options.body.get("files")).name,
  ]);
  expect(sent).toEqual([
    ["/api/v1/club-creation-requests/7/logo", "logo.png"],
    ["/api/v1/club-creation-requests/7/images", "a.png"],
    ["/api/v1/club-creation-requests/7/images", "b.png"],
  ]);
});

it("reports a picture that did not arrive instead of failing", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  mockApiFetch.mockRejectedValue(new Error("too large"));
  await expect(uploadProposalPictures(7, file("logo.png"), [])).resolves.toBe(false);
});
