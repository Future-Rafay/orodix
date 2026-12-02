import { describe, expect, it } from "vitest";

import {
  applyMergeFields,
  createUnsubscribeToken,
  formatPostalAddress,
  isUndeliverableEmail,
  pickTranslation,
  plainTextToEmailHtml,
  renderCampaignEmail,
  verifyUnsubscribeToken,
} from "@/features/email-marketing/content";
import { deliverPendingRecipients, type PendingRecipient, type RecipientStore, type SendContext } from "@/features/email-marketing/server/engine";

describe("plainTextToEmailHtml", () => {
  it("escapes HTML so authors cannot inject markup", () => {
    const html = plainTextToEmailHtml('<script>alert(1)</script> <img src=x onerror="hack()">');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
  });

  it("turns blank lines into paragraphs, single newlines into <br> and URLs into links", () => {
    const html = plainTextToEmailHtml("Hello\nthere\n\nVisit https://shop.ch/sale today.");
    expect(html).toBe(
      '<p style="margin:0 0 16px">Hello<br />there</p><p style="margin:0 0 16px">Visit <a href="https://shop.ch/sale" style="color:#1d4ed8">https://shop.ch/sale</a> today.</p>',
    );
  });

  it("does not let a quote in a URL break out of the href attribute", () => {
    const html = plainTextToEmailHtml('https://x.ch/a"onmouseover="hack()');
    expect(html).not.toMatch(/href="[^"]*"onmouseover/);
  });
});

describe("applyMergeFields", () => {
  it("fills name, first name and email, with a localized fallback name", () => {
    expect(applyMergeFields("Hi {{first_name}} ({{ email }}), {{name}}", { name: "Ada Lovelace", email: "ada@x.ch" }, "en")).toBe(
      "Hi Ada (ada@x.ch), Ada Lovelace",
    );
    expect(applyMergeFields("Hallo {{name}}", { name: null, email: "a@x.ch" }, "de")).toBe("Hallo Kundin, Kunde");
  });
});

describe("pickTranslation", () => {
  const translations = [
    { locale: "en" as const, subject: "Hi", body: "en" },
    { locale: "de" as const, subject: "Hallo", body: "de" },
  ];
  it("prefers the recipient's language, then the default", () => {
    expect(pickTranslation(translations, "de", "en")?.locale).toBe("de");
    expect(pickTranslation(translations, "fr", "en")?.locale).toBe("en");
    expect(pickTranslation([], "fr", "en")).toBeNull();
  });
});

describe("unsubscribe tokens", () => {
  it("round-trips and rejects tampering or another secret", () => {
    const token = createUnsubscribeToken("tenant-1", "customer-1", "secret");
    expect(verifyUnsubscribeToken(token, "secret")).toEqual({ tenantId: "tenant-1", customerId: "customer-1" });
    expect(verifyUnsubscribeToken(token, "other")).toBeNull();
    expect(verifyUnsubscribeToken(token.replace("customer-1", "customer-2"), "secret")).toBeNull();
    expect(verifyUnsubscribeToken("garbage", "secret")).toBeNull();
  });
});

describe("renderCampaignEmail", () => {
  it("adds the sender footer, address and unsubscribe link, and keeps the subject on one line", () => {
    const email = renderCampaignEmail({
      translation: { locale: "en", subject: "News\nfor {{first_name}}", body: "Hello {{name}}" },
      recipient: { name: "Ada <b>Lovelace</b>", email: "ada@x.ch" },
      sender: { tenantName: "Shop & Co", postalAddress: "Main 1, 8000 Zurich" },
      unsubscribeUrl: "https://app.ch/en/unsubscribe?token=abc",
    });
    expect(email.subject).toBe("News for Ada");
    expect(email.html).toContain("Hello Ada &lt;b&gt;Lovelace&lt;/b&gt;");
    expect(email.html).toContain("Shop &amp; Co");
    expect(email.html).toContain("Main 1, 8000 Zurich");
    expect(email.html).toContain('href="https://app.ch/en/unsubscribe?token=abc"');
    expect(email.text).toContain("Unsubscribe: https://app.ch/en/unsubscribe?token=abc");
  });
});

describe("HTML campaign bodies", () => {
  it("strips scripts, event handlers and non-https images, escapes merged names, and styles tags inline", () => {
    const email = renderCampaignEmail({
      translation: {
        locale: "en",
        subject: "Hi",
        body: '<h1>Sale</h1><p onclick="x()">Dear {{name}}</p><script>alert(1)</script><img src="http://x.ch/a.png"><img src="https://x.ch/b.png" alt="b"><p><span style="color:#ff0000;position:fixed">red</span></p>',
      },
      recipient: { name: "<b>Ada</b>", email: "ada@x.ch" },
      sender: { tenantName: "Shop", postalAddress: null },
      unsubscribeUrl: "https://app.ch/en/unsubscribe?token=t",
    });
    expect(email.html).not.toContain("<script");
    expect(email.html).not.toContain("onclick");
    expect(email.html).not.toContain("http://x.ch/a.png");
    expect(email.html).toContain('src="https://x.ch/b.png"');
    expect(email.html).toContain("Dear &lt;b&gt;Ada&lt;/b&gt;");
    expect(email.html).toContain('<h1 style="');
    expect(email.html).toContain("color:#ff0000");
    expect(email.html).not.toContain("position:fixed");
    expect(email.text).toContain("Sale");
  });
});

describe("helpers", () => {
  it("flags reserved domains as undeliverable", () => {
    expect(isUndeliverableEmail("a@example.com")).toBe(true);
    expect(isUndeliverableEmail("a@shop.test")).toBe(true);
    expect(isUndeliverableEmail("a@shop.ch")).toBe(false);
  });

  it("formats the tenant postal address and returns null when empty", () => {
    expect(formatPostalAddress({ address_line1: "Main 1", address_line2: null, postal_code: "8000", city: "Zurich", country: "Switzerland" })).toBe(
      "Main 1, 8000 Zurich, Switzerland",
    );
    expect(formatPostalAddress({ address_line1: null, address_line2: " ", postal_code: null, city: null, country: null })).toBeNull();
  });
});

function memoryStore(recipients: PendingRecipient[], eligibleCustomers: string[]) {
  const status = new Map(recipients.map((recipient) => [recipient.id, { state: "pending", error: null as string | null, providerId: null as string | null }]));
  const store: RecipientStore = {
    nextPending: async (limit) => recipients.filter((recipient) => status.get(recipient.id)!.state === "pending").slice(0, limit),
    stillEligible: async (ids) => new Set(ids.filter((id) => eligibleCustomers.includes(id))),
    markCancelled: async (ids, reason) => ids.forEach((id) => Object.assign(status.get(id)!, { state: "cancelled", error: reason })),
    markFailed: async (ids, reason) => ids.forEach((id) => Object.assign(status.get(id)!, { state: "failed", error: reason })),
    markSent: async (rows) => rows.forEach((row) => Object.assign(status.get(row.id)!, { state: "sent", providerId: row.providerMessageId })),
  };
  return { store, status };
}

const context: SendContext = {
  tenantId: "t1",
  campaignId: "c1",
  defaultLocale: "en",
  translations: [{ locale: "en", subject: "Hi {{first_name}}", body: "Body" }],
  sender: { tenantName: "Shop", postalAddress: null },
  from: "Shop <news@shop.ch>",
  replyTo: [],
  appBaseUrl: "https://app.ch/",
  unsubscribeSecret: "s",
};

const recipient = (index: number, overrides: Partial<PendingRecipient> = {}): PendingRecipient => ({
  id: `r${index}`,
  customerId: `cust${index}`,
  email: `user${index}@shop.ch`,
  name: `User ${index}`,
  locale: "en",
  ...overrides,
});

describe("deliverPendingRecipients", () => {
  it("sends in batches of 100 with one-click unsubscribe headers and records provider ids", async () => {
    const recipients = Array.from({ length: 150 }, (_, index) => recipient(index));
    const { store, status } = memoryStore(recipients, recipients.map((entry) => entry.customerId!));
    const batches: number[] = [];
    const keys = new Set<string>();

    const counts = await deliverPendingRecipients(context, store, async (messages, key) => {
      batches.push(messages.length);
      keys.add(key);
      expect(messages[0].headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
      expect(messages[0].headers?.["List-Unsubscribe"]).toMatch(/^<https:\/\/app\.ch\/api\/marketing\/unsubscribe\?token=/);
      return messages.map((_, index) => `msg-${index}`);
    });

    expect(batches).toEqual([100, 50]);
    expect(keys.size).toBe(2);
    expect(counts).toEqual({ sent: 150, failed: 0, cancelled: 0 });
    expect(status.get("r0")).toMatchObject({ state: "sent", providerId: "msg-0" });
  });

  it("cancels recipients who opted out since the list was saved and fails reserved addresses without sending them", async () => {
    const recipients = [recipient(1), recipient(2), recipient(3, { email: "x@example.com" }), recipient(4, { customerId: null })];
    const { store, status } = memoryStore(recipients, ["cust1", "cust3"]);
    const sentTo: string[] = [];

    const counts = await deliverPendingRecipients(context, store, async (messages) => {
      sentTo.push(...messages.map((message) => message.to[0]));
      return messages.map(() => "id");
    });

    expect(sentTo).toEqual(["user1@shop.ch"]);
    expect(counts).toEqual({ sent: 1, failed: 1, cancelled: 2 });
    expect(status.get("r2")?.state).toBe("cancelled");
    expect(status.get("r3")).toMatchObject({ state: "failed", error: "UNDELIVERABLE_ADDRESS" });
  });

  it("marks a whole batch failed when Resend rejects it, so it can be retried", async () => {
    const { store, status } = memoryStore([recipient(1), recipient(2)], ["cust1", "cust2"]);
    const counts = await deliverPendingRecipients(context, store, async () => {
      throw new Error("The from address domain is not verified");
    });
    expect(counts).toEqual({ sent: 0, failed: 2, cancelled: 0 });
    expect(status.get("r1")).toMatchObject({ state: "failed", error: "The from address domain is not verified" });
  });
});
