/** Only web redirects are safe to navigate to from the consent page. */
export function validateRedirectUri(uri: string): string | null {
	let url: URL;
	try {
		url = new URL(uri);
	} catch {
		return "redirectUri is not a valid URL.";
	}

	if (url.protocol === "https:") {
		return null;
	}

	if (url.protocol === "http:" && ["[::1]", "127.0.0.1", "localhost"].includes(url.hostname)) {
		return null;
	}

	return "redirectUri must use HTTPS or HTTP on a loopback host.";
}
