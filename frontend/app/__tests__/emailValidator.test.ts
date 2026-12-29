import { suggestEmail, validateEmail } from "@/app/lib/validators/emailValidator";

describe("validateEmail", () => {
  it("rejects an empty or malformed address", () => {
    expect(validateEmail("  ")).toBe("Email is required");
    expect(validateEmail("student")).toBe("Enter a valid email address");
    expect(validateEmail("student@campus")).toBe("Enter a valid email address");
  });

  it("accepts a normal address, ignoring surrounding whitespace", () => {
    expect(validateEmail("  student@campus.com  ")).toBeUndefined();
  });
});

describe("suggestEmail", () => {
  it.each([
    ["sam@gmial.com", "sam@gmail.com"],
    ["sam@gmail.con", "sam@gmail.com"],
    ["sam@gmail.co", "sam@gmail.com"],
    ["sam@gamil.com", "sam@gmail.com"],
    ["sam@outlok.com", "sam@outlook.com"],
    ["sam@hotmial.com", "sam@hotmail.com"],
    ["sam@mail.mcgil.ca", "sam@mail.mcgill.ca"],
    ["sam@mial.mcgill.ca", "sam@mail.mcgill.ca"],
    ["sam@mcgil.ca", "sam@mcgill.ca"],
    [" Sam.Lee@GMIAL.com ", "Sam.Lee@gmail.com"],
  ])("corrects %s", (typed, expected) => {
    expect(suggestEmail(typed)).toBe(expected);
  });

  it.each([
    "sam@gmail.com",
    "sam@GMAIL.com",
    "sam@mail.mcgill.ca",
    // Real domains a letter or two from a popular one.
    "sam@ymail.com",
    "sam@mail.com",
    "sam@hotmail.ca",
    "sam@yahoo.ca",
    // Real domains that are nothing like one.
    "sam@concordia.ca",
    "sam@mail.concordia.ca",
    "sam@umontreal.ca",
    "sam@mail.utoronto.ca",
    "sam@proton.me",
    "sam@live.com",
    "sam@me.com",
    "sam@aol.com",
    "sam@gmx.com",
    "not-an-email",
  ])("leaves %s alone", (typed) => {
    expect(suggestEmail(typed)).toBeUndefined();
  });
});
