import { test, expect } from "./fixtures";
import { goTab, ndjson, newChat } from "./helpers";

const composer = (page: import("@playwright/test").Page) =>
  page.getByRole("textbox", { name: "Ask NishanthLM about Nishanth's projects, work, or anything else" });

test("greeting and suggested questions render", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Howdy! I'm Nishanth.");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ask me anything.");
  await expect(page.getByRole("button", { name: "How does Heimdall work?" })).toBeVisible();
});

test("asking shows the user turn and the calm offline reply", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "What did Nishanth build at Capital One?" }).click();
  await expect(page.getByText("What did Nishanth build at Capital One?").last()).toBeVisible();
  await expect(page.getByText(/chat is resting/)).toBeVisible();
});

test("asking from another tab switches to Ask me and keeps the thread across tabs", async ({ page }) => {
  await page.goto("/experience");
  await composer(page).fill("What classes have you taken?");
  await composer(page).press("Enter");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("What classes have you taken?")).toBeVisible();
  await goTab(page, "Projects");
  await expect(page).toHaveURL(/\/projects$/);
  await goTab(page, "Ask me");
  await expect(page.getByText("What classes have you taken?")).toBeVisible();
});

test("streamed answer survives a tab switch mid-stream", async ({ page }) => {
  await page.route("/api/chat", async (route) => {
    await new Promise((r) => setTimeout(r, 600));
    await route.fulfill({ status: 200, contentType: "application/x-ndjson",
      body: ndjson({ type: "token", text: "At Capital One " }, { type: "token", text: "I built it." }, { type: "done" }) });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "What did Nishanth build at Capital One?" }).click();
  await goTab(page, "Projects");
  await goTab(page, "Ask me");
  await expect(page.getByText("At Capital One I built it.")).toBeVisible();
});

test("diagram event renders a blueprint sheet", async ({ page }) => {
  await page.route("/api/chat", (route) => route.fulfill({ status: 200, contentType: "application/x-ndjson",
    body: ndjson({ type: "token", text: "Here is the flow:" },
      { type: "diagram", diagram: { slug: "heimdall", title: "Heimdall", figure: "Fig. 1", date: "Fall 2026", caption: "what happens to one tool call" } },
      { type: "done" }) }));
  await page.goto("/");
  await page.getByRole("button", { name: "How does Heimdall work?" }).click();
  await expect(page.getByText("what happens to one tool call")).toBeVisible();
});

test("sources show as a passage count and link to the right tab", async ({ page }) => {
  await page.route("/api/chat", (route) => route.fulfill({ status: 200, contentType: "application/x-ndjson",
    body: ndjson({ type: "retrieval", sources: [
        { id: "job:capital-one", title: "Software Engineering Intern, Capital One", href: "/experience#capital-one", passage: "Engineered an mDL authentication flow" },
        { id: "job:capital-one", title: "Software Engineering Intern, Capital One", href: "/experience#capital-one", passage: "Spring Boot" }] },
      { type: "token", text: "I built **mobile driver's license** sign-in." }, { type: "done" }) }));
  await page.goto("/");
  await page.getByRole("button", { name: "What did Nishanth build at Capital One?" }).click();
  await expect(page.getByText(/Found 2 passages/)).toBeVisible();
  await expect(page.locator("main b").getByText("mobile driver's license", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Software Engineering Intern, Capital One" })).toHaveAttribute("href", "/experience#capital-one");
});

test("answer text cannot inject HTML", async ({ page }) => {
  await page.route("/api/chat", (route) => route.fulfill({ status: 200, contentType: "application/x-ndjson",
    body: ndjson({ type: "token", text: "<img src=x onerror=alert(1)> [bad](javascript:alert(1)) [evil](/\\evil.com) done" }, { type: "done" }) }));
  await page.goto("/");
  await page.getByRole("button", { name: "What does Nishanth do for fun?" }).click();
  await expect(page.getByText(/done$/)).toBeVisible();
  await expect(page.locator("main img")).toHaveCount(0);
  await expect(page.locator('a[href^="javascript"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: "evil" })).toHaveCount(0);
});

test("Ask NishanthLM about it from the panel asks on the Ask me tab", async ({ page }) => {
  await page.goto("/projects/heimdall");
  await page.getByRole("dialog", { name: "Heimdall" }).getByRole("link", { name: "Ask NishanthLM about Heimdall" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("How does Heimdall work?").last()).toBeVisible();
  await expect(page.getByText(/chat is resting/)).toBeVisible();
  await expect(page.getByRole("textbox").first()).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
});

test("questions over 500 characters can't be sent and show a count", async ({ page }) => {
  await page.goto("/");
  await composer(page).fill("a".repeat(501));
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
  await expect(page.getByText("501/500")).toBeVisible();
});

test("Shift+Enter adds a new line instead of sending", async ({ page }) => {
  await page.goto("/");
  await composer(page).fill("line one");
  await composer(page).press("Shift+Enter");
  await expect(composer(page)).toHaveValue("line one\n");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("an empty response still shows a calm reply instead of a blank answer", async ({ page }) => {
  await page.route("/api/chat", (route) => route.fulfill({ status: 200, contentType: "application/x-ndjson", body: "" }));
  await page.goto("/");
  await page.getByRole("button", { name: "What does Nishanth do for fun?" }).click();
  await expect(page.getByText(/chat is resting/)).toBeVisible();
});

test("a question asked while an answer is streaming is sent after it, not dropped", async ({ page }) => {
  let calls = 0;
  await page.route("/api/chat", async (route) => {
    calls++;
    const n = calls;
    if (n === 1) await new Promise((r) => setTimeout(r, 1200));
    await route.fulfill({ status: 200, contentType: "application/x-ndjson", body: ndjson({ type: "token", text: `Answer ${n}.` }, { type: "done" }) });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "How does Heimdall work?" }).click();
  await goTab(page, "Projects");
  await page.getByRole("list", { name: "Projects" }).getByRole("link").filter({ hasText: "CryptoPipeline" }).click();
  await page.getByRole("dialog", { name: "CryptoPipeline" }).getByRole("link", { name: "Ask NishanthLM about CryptoPipeline" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("How does CryptoPipeline work?").last()).toBeVisible();
  await expect(page.getByText("Answer 1.")).toBeVisible();
  await expect(page.getByText("Answer 2.")).toBeVisible();
});

test("New chat clears the conversation and returns to Ask me", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "What did Nishanth build at Capital One?" }).click();
  await expect(page.getByText(/chat is resting/)).toBeVisible();
  await goTab(page, "Projects");
  await newChat(page);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ask me anything.");
  await expect(page.getByText(/chat is resting/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "How does Heimdall work?" })).toBeVisible();
});

test("New chat in the middle of an answer stops it", async ({ page }) => {
  await page.route("/api/chat", async (route) => {
    await new Promise((r) => setTimeout(r, 1200));
    await route.fulfill({ status: 200, contentType: "application/x-ndjson",
      body: ndjson({ type: "token", text: "I built it." }, { type: "done" }) }).catch(() => {});
  });
  await page.goto("/");
  await page.getByRole("button", { name: "What did Nishanth build at Capital One?" }).click();
  await expect(page.getByText("What did Nishanth build at Capital One?").last()).toBeVisible();
  await newChat(page);
  await page.waitForTimeout(1800);
  await expect(page.getByText("I built it.")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ask me anything.");
  await composer(page).fill("What does Nishanth do for fun?");
  await expect(page.getByRole("button", { name: "Send" })).toBeEnabled();
});

test.describe("bot check and session", () => {
  const answer = ndjson({ type: "token", text: "Here you go." }, { type: "done" });

  test("each question carries the session token and an empty honeypot", async ({ page }) => {
    const bodies: { sessionToken?: string; hp?: string }[] = [];
    await page.route("/api/chat", async (r) => {
      bodies.push(JSON.parse(r.request().postData() ?? "{}"));
      await r.fulfill({ status: 200, contentType: "application/x-ndjson", body: answer });
    });
    await page.goto("/");
    await page.getByRole("button", { name: "How does Heimdall work?" }).click();
    await expect(page.getByText("Here you go.")).toBeVisible();
    expect(bodies[0].sessionToken).toBe("sess-1");
    expect(bodies[0].hp).toBe("");
  });

  test("one session serves several questions", async ({ page }) => {
    let sessions = 0;
    await page.route("/api/session", (r) => {
      sessions++;
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ token: "sess-1", expiresAt: Date.now() + 3600e3 }) });
    });
    await page.route("/api/chat", (r) => r.fulfill({ status: 200, contentType: "application/x-ndjson", body: answer }));
    await page.goto("/");
    await composer(page).fill("first question");
    await composer(page).press("Enter");
    await expect(page.getByText("Here you go.")).toHaveCount(1);
    await composer(page).fill("second question");
    await composer(page).press("Enter");
    await expect(page.getByText("Here you go.")).toHaveCount(2);
    expect(sessions).toBe(1);
  });

  test("an expired session is renewed once, and the question still gets answered", async ({ page }) => {
    let n = 0;
    await page.route("/api/session", (r) => {
      n++;
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ token: `sess-${n}`, expiresAt: Date.now() + 3600e3 }) });
    });
    const tokens: string[] = [];
    await page.route("/api/chat", async (r) => {
      const { sessionToken } = JSON.parse(r.request().postData() ?? "{}");
      tokens.push(sessionToken);
      if (sessionToken === "sess-1") return r.fulfill({ status: 401, contentType: "application/json", body: '{"error":"session"}' });
      return r.fulfill({ status: 200, contentType: "application/x-ndjson", body: answer });
    });
    await page.goto("/");
    await page.getByRole("button", { name: "How does Heimdall work?" }).click();
    await expect(page.getByText("Here you go.")).toBeVisible();
    expect(tokens).toEqual(["sess-1", "sess-2"]);
  });

  test("a session refused twice shows the resting note", async ({ page }) => {
    await page.route("/api/chat", (r) => r.fulfill({ status: 401, contentType: "application/json", body: '{"error":"session"}' }));
    await page.goto("/");
    await page.getByRole("button", { name: "How does Heimdall work?" }).click();
    await expect(page.getByText(/chat is resting/)).toBeVisible();
  });
});

test("a follow-up after a very long answer sends history the server accepts", async ({ page }) => {
  const bodies: { messages: { role: string; content: string }[] }[] = [];
  await page.route("/api/chat", async (r) => {
    bodies.push(JSON.parse(r.request().postData() ?? "{}"));
    const text = bodies.length === 1 ? "word ".repeat(600) : "Short follow-up.";
    await r.fulfill({ status: 200, contentType: "application/x-ndjson", body: ndjson({ type: "token", text }, { type: "done" }) });
  });
  await page.goto("/");
  await composer(page).fill("tell me everything");
  await composer(page).press("Enter");
  await expect(page.getByText(/word word word/).first()).toBeVisible();
  await composer(page).fill("and then?");
  await composer(page).press("Enter");
  await expect(page.getByText("Short follow-up.")).toBeVisible();
  const reply = bodies[1].messages.find((m) => m.role === "assistant");
  expect(reply?.content.length).toBeGreaterThan(0);
  expect(reply!.content.length).toBeLessThanOrEqual(2000);
});

test.describe("the conversation across full page loads", () => {
  const answer = (page: import("@playwright/test").Page) => page.route("/api/chat", (route) => route.fulfill({ status: 200, contentType: "application/x-ndjson",
    body: ndjson({ type: "retrieval", sources: [{ id: "note:contact", title: "Contact", href: "/about", passage: "My LinkedIn" }] },
      { type: "token", text: "My LinkedIn is on the Contact page." }, { type: "done" }) }));

  test("survives a full page load to another page and back", async ({ page }) => {
    await answer(page);
    await page.goto("/");
    await composer(page).fill("whats his linkedin");
    await composer(page).press("Enter");
    await expect(page.getByText("My LinkedIn is on the Contact page.")).toBeVisible();
    await page.goto("/about"); // a hard navigation, like the one after a new deploy
    await goTab(page, "Ask me");
    await expect(page.getByText("whats his linkedin")).toBeVisible();
    await expect(page.getByText("My LinkedIn is on the Contact page.")).toBeVisible();
    await page.goto("/");
    await expect(page.getByText("My LinkedIn is on the Contact page.")).toBeVisible();
  });

  test("a follow-up after the page load still sends the earlier turns", async ({ page }) => {
    await answer(page);
    await page.goto("/");
    await composer(page).fill("whats his linkedin");
    await composer(page).press("Enter");
    await expect(page.getByText("My LinkedIn is on the Contact page.")).toBeVisible();
    await page.goto("/");
    const sent = page.waitForRequest("/api/chat");
    await composer(page).fill("and his github?");
    await composer(page).press("Enter");
    const body = (await sent).postDataJSON() as { messages: { content: string }[] };
    expect(body.messages.map((m) => m.content)).toEqual(["whats his linkedin", "My LinkedIn is on the Contact page.", "and his github?"]);
  });

  test("refresh still starts a fresh chat", async ({ page }) => {
    await answer(page);
    await page.goto("/");
    await composer(page).fill("whats his linkedin");
    await composer(page).press("Enter");
    await expect(page.getByText("My LinkedIn is on the Contact page.")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "How does Heimdall work?" })).toBeVisible();
    await expect(page.getByText("whats his linkedin")).toHaveCount(0);
  });

  test("New chat is remembered too: a page load afterwards shows the greeting", async ({ page }) => {
    await answer(page);
    await page.goto("/");
    await composer(page).fill("whats his linkedin");
    await composer(page).press("Enter");
    await expect(page.getByText("My LinkedIn is on the Contact page.")).toBeVisible();
    await newChat(page);
    await page.goto("/about");
    await page.goto("/");
    await expect(page.getByRole("button", { name: "How does Heimdall work?" })).toBeVisible();
    await expect(page.getByText("whats his linkedin")).toHaveCount(0);
  });
});

test("the note under the chat box says unanswered questions go to Nishanth, and fits", async ({ page }) => {
  await page.goto("/about");
  const hint = page.locator("#chat-hint");
  await expect(hint).toHaveText("NishanthLM · questions it can't answer go to Nishanth");
  const fits = await hint.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= window.innerWidth);
  expect(fits).toBe(true);
});

test("answers are signed NishanthLM, and the chat box says who answers", async ({ page }) => {
  await page.route("/api/chat", (r) => r.fulfill({ status: 200, contentType: "application/x-ndjson",
    body: ndjson({ type: "token", text: "I like pickleball." }, { type: "done" }) }));
  await page.goto("/");
  await expect(page.locator("#chat-hint")).toContainText("NishanthLM");
  await page.getByRole("button", { name: "What does Nishanth do for fun?" }).click();
  await expect(page.getByText("I like pickleball.")).toBeVisible();
  await expect(page.getByRole("main").getByText("NishanthLM", { exact: true })).toBeVisible();
});
