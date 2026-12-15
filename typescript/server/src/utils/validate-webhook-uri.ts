import { BlockList, isIP } from "node:net";
import { URL } from "node:url";

const blocked = new BlockList();
for (const [range, prefix] of [
	["0.0.0.0", 8],
	["10.0.0.0", 8],
	["100.64.0.0", 10],
	["127.0.0.0", 8],
	["169.254.0.0", 16],
	["172.16.0.0", 12],
	["192.0.0.0", 24],
	["192.0.2.0", 24],
	["192.168.0.0", 16],
	["198.18.0.0", 15],
	["198.51.100.0", 24],
	["203.0.113.0", 24],
	["224.0.0.0", 4],
	["240.0.0.0", 4],
] as const) {
	blocked.addSubnet(range, prefix, "ipv4");
}
for (const [range, prefix] of [
	["::", 128],
	["::1", 128],
	["fc00::", 7],
	["fe80::", 10],
	["ff00::", 8],
	["2001:db8::", 32],
	["2001::", 32],
	["2002::", 16],
	["64:ff9b::", 96],
] as const) {
	blocked.addSubnet(range, prefix, "ipv6");
}

export function isPublicWebhookAddress(address: string): boolean {
	const family = isIP(address);
	return family !== 0 && !blocked.check(address, family === 4 ? "ipv4" : "ipv6");
}

/** Validate the stored URL. DNS results are checked separately at request time. */
export function validateWebhookUri(uri: string): string | null {
	let parsed: URL;
	try {
		parsed = new URL(uri);
	} catch {
		return "webhookUri is not a valid URL.";
	}

	if (parsed.protocol !== "https:") {
		return "webhookUri must use https.";
	}

	const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/gu, "");
	if (!hostname || hostname === "localhost" || hostname.endsWith(".localhost")) {
		return "webhookUri must not target localhost.";
	}

	if (isIP(hostname) !== 0 && !isPublicWebhookAddress(hostname)) {
		return "webhookUri must not target a private or reserved IP address.";
	}

	return null;
}
