const SECRET_FIELDS = new Set([
	"accesstoken",
	"apikey",
	"apitoken",
	"authorization",
	"captcha",
	"cardaccesscode",
	"cardid",
	"clientsecret",
	"code",
	"email",
	"invitecode",
	"newpassword",
	"oldpassword",
	"password",
	"pin",
	"refreshtoken",
	"secret",
	"token",
]);

/** Copy diagnostic data while hiding credential fields, including nested fields. */
export function RedactForLog(value: unknown): unknown {
	const seen = new WeakSet<object>();

	function redact(current: unknown, depth: number): unknown {
		if (current === null || typeof current !== "object") {
			return current;
		}
		if (Buffer.isBuffer(current) || ArrayBuffer.isView(current)) {
			return "[BINARY]";
		}
		if (current instanceof Date) {
			return current.toISOString();
		}
		if (depth >= 16) {
			return "[NESTED]";
		}
		if (seen.has(current)) {
			return "[CIRCULAR]";
		}

		seen.add(current);
		const result = Array.isArray(current)
			? current.map((item) => redact(item, depth + 1))
			: Object.fromEntries(
					Object.entries(current).map(([key, item]) => {
						const normalized = key.replace(/[^a-z0-9]/giu, "").toLowerCase();
						return [
							key,
							key.startsWith("!") || SECRET_FIELDS.has(normalized)
								? "[OMITTED]"
								: redact(item, depth + 1),
						];
					}),
				);
		seen.delete(current);
		return result;
	}

	return redact(value, 0);
}
