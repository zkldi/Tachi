import type { Readable } from "node:stream";
import type { WebhookEvents } from "tachi-common";

import { log } from "#lib/log/log";
import DB from "#services/pg/db";
import fetch from "#utils/fetch";
import { isPublicWebhookAddress, validateWebhookUri } from "#utils/validate-webhook-uri";
import { lookup } from "node:dns/promises";
import { Agent } from "node:https";
import { isIP } from "node:net";

export async function GetWebhookUrlInfo() {
	const rows = await DB.selectFrom("priv_api_client")
		.select(["client_secret", "webhook_uri"])
		.where("webhook_uri", "is not", null)
		.execute();

	return rows.map((r) => ({ clientSecret: r.client_secret, webhookUri: r.webhook_uri }));
}

async function SendWebhook(uri: string, clientSecret: string, content: WebhookEvents) {
	const rejection = validateWebhookUri(uri);
	if (rejection) {
		throw new Error(rejection);
	}

	const hostname = new URL(uri).hostname.replace(/^\[|\]$/gu, "");
	const resolved = isIP(hostname)
		? { address: hostname, family: isIP(hostname) }
		: await lookup(hostname);

	if (!isPublicWebhookAddress(resolved.address)) {
		throw new Error("Webhook destination resolved to a private or reserved address.");
	}

	// Elaborate bullshit to ensure we don't get redirected somewhere or tricked by DNS - courtesy of daybreak
	const agent = new Agent({
		lookup: (_host, _options, callback) => callback(null, resolved.address, resolved.family),
	});
	const response = await fetch(uri, {
		method: "POST",
		body: JSON.stringify(content),
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${clientSecret}`,
		},
		agent,
		redirect: "error",
		timeout: 5_000,
	});
	// node-fetch v2 returns a Node stream, despite its broader response type.
	(response.body as Readable | null)?.destroy();
}

/** Emits a webhook event to all registered client webhooks. */
export async function EmitWebhookEvent(content: WebhookEvents) {
	const webhookUrls = await GetWebhookUrlInfo();

	log.debug(`Emitting webhook event ${content.type} to ${webhookUrls.length} clients.`);

	for (const client of webhookUrls) {
		void SendWebhook(client.webhookUri!, client.clientSecret, content).catch((err: Error) => {
			log.info(err.message);
		});
	}
}
