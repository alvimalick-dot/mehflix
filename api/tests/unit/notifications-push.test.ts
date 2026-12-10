import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  notificationDeviceRegistrationSchema,
} from "@mehflix/shared";
import {
  buildExpoPushMessages,
  sendExpoPushMessages,
} from "../../src/lib/notify";

describe("notification push", () => {
  test("validates Expo device tokens and native platform", () => {
    assert.equal(notificationDeviceRegistrationSchema.safeParse({
      token: "ExponentPushToken[valid-device-token-123456]",
      platform: "android",
    }).success, true);
    assert.equal(notificationDeviceRegistrationSchema.safeParse({
      token: "https://example.com/not-a-push-token",
      platform: "ios",
    }).success, false);
    assert.equal(notificationDeviceRegistrationSchema.safeParse({
      token: "ExponentPushToken[valid-device-token-123456]",
      platform: "web",
    }).success, false);
  });

  test("only sends approved update types and excludes arbitrary notification payload", () => {
    const messages = buildExpoPushMessages(
      ["ExponentPushToken[valid-device-token-123456]"],
      "plan.proposal_ready",
      {
        planId: "11111111-1111-4111-8111-111111111111",
        customerPhone: "+923001234567",
        vendorCostMinor: "250000",
      },
    );
    assert.equal(messages.length, 1);
    assert.equal(messages[0]?.title, "Your price proposal is ready");
    assert.deepEqual(messages[0]?.data, {
      type: "plan.proposal_ready",
      planId: "11111111-1111-4111-8111-111111111111",
    });
    const supportedTypes = [
      "plan.proposal_ready",
      "plan.message",
      "plan.booked",
      "plan.event_manager",
      "plan.completed",
    ];
    for (const type of supportedTypes) {
      assert.equal(buildExpoPushMessages(["token"], type).length, 1);
    }
    assert.deepEqual(buildExpoPushMessages(["token"], "plan.submitted"), []);
  });

  test("sends Expo batches of at most 100 and identifies invalid registrations", async () => {
    const messages = buildExpoPushMessages(
      Array.from({ length: 101 }, (_, index) => `ExponentPushToken[device-token-${index}-123456]`),
      "plan.message",
    );
    const batchSizes: number[] = [];
    const result = await sendExpoPushMessages(messages, async (_input, init) => {
      const batch = JSON.parse(String(init?.body)) as Array<{ to: string }>;
      batchSizes.push(batch.length);
      return new Response(JSON.stringify({
        data: batch.map((_item, index) => batchSizes.length === 1 && index === 0
          ? { status: "error", details: { error: "DeviceNotRegistered" } }
          : { status: "ok" }),
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    assert.deepEqual(batchSizes, [100, 1]);
    assert.equal(result.invalidTokens.length, 1);
    assert.equal(result.deliveredTokens.length, 100);
  });
});
