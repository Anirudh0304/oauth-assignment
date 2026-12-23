// Asks an MCP server, without signing in, which automatic registration methods it supports.
import { lookup } from "node:dns";
import { get } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

const blocked = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3]] as const) blocked.addSubnet(net, bits, "ipv4");

/** Only ordinary public addresses. For IPv6 that means 2000::/3, minus ranges that wrap an IPv4 address. */
export function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) return !blocked.check(address, "ipv4");
  return /^[23][0-9a-f]{3}:/i.test(address) && !/^(2002:|2001:0{0,4}:|2001:db8:)/i.test(address);
}

// Checked while connecting, so a name can't resolve to one address for the check and another for the request.
const publicOnly: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, []);
    if (!addresses.length || !addresses.every((a) => isPublicAddress(a.address))) return callback(new Error("not a public address"), []);
    if (options.all) callback(null, addresses);
    else callback(null, addresses[0].address, addresses[0].family);
  });
};

/** The address if we're willing to request it: HTTPS, a normal port and a real hostname. */
export function safeUrl(address: string): URL | null {
  if (!URL.canParse(address)) return null;
  const url = new URL(address);
  const plain = url.protocol === "https:" && !url.port && !url.username && !url.password;
  return plain && url.hostname.includes(".") && !url.hostname.startsWith("[") && !isIP(url.hostname) ? url : null;
}

export type GetJson = (address: string) => Promise<Record<string, unknown> | null>;

/** Reads a small JSON file. Doesn't follow redirects. */
const getJson: GetJson = (address) => new Promise((resolve) => {
  const url = safeUrl(address);
  if (!url) return resolve(null);
  const request = get(url, { lookup: publicOnly, headers: { accept: "application/json" }, signal: AbortSignal.timeout(8000) }, (response) => {
    if (response.statusCode !== 200) return response.destroy(), resolve(null);
    let body = "";
    response.setEncoding("utf8");
    response.on("data", (chunk) => { if ((body += chunk).length > 200_000) response.destroy(); });
    response.on("close", () => {
      try {
        const value = JSON.parse(body);
        resolve(value && typeof value === "object" ? value : null);
      } catch {
        resolve(null);
      }
    });
  });
  request.on("error", () => resolve(null));
});

export type GetStatus = (address: string) => Promise<number | null>;

/** The status an address answers with, without reading the rest. */
export const getStatus: GetStatus = (address) => new Promise((resolve) => {
  const url = safeUrl(address);
  if (!url) return resolve(null);
  const request = get(url, { lookup: publicOnly, headers: { accept: "application/json, text/event-stream" }, signal: AbortSignal.timeout(8000) }, (response) => {
    resolve(response.statusCode ?? null);
    response.destroy();
  });
  request.on("error", () => resolve(null));
});

// What an MCP server says to a plain request without a sign-in. A page that doesn't exist says 404, and a website says 200.
const MCP_ANSWERS = [400, 401, 405, 406];

export type McpResult = { server: string; metadata: string; clientIdDocument: "yes" | "no"; dynamic: "yes" | "no" };

const wellKnown = (base: string, name: string) => {
  const url = new URL(base);
  const path = url.pathname.replace(/\/$/, "");
  return [...new Set([`${url.origin}/.well-known/${name}${path}`, `${url.origin}/.well-known/${name}`])];
};

/** Pass `status` for an address we guessed, so that we only report it if something like an MCP server answers there. */
export async function checkMcpServer(server: string, read: GetJson = getJson, status?: GetStatus): Promise<McpResult | null> {
  if (!safeUrl(server)) return null;
  if (status && !MCP_ANSWERS.includes((await status(server)) ?? 0)) return null;
  const issuers = [new URL(server).origin];
  for (const address of wellKnown(server, "oauth-protected-resource")) {
    const listed = (await read(address))?.authorization_servers;
    if (Array.isArray(listed) && typeof listed[0] === "string" && safeUrl(listed[0])) {
      issuers.unshift(listed[0]);
      break;
    }
  }
  for (const issuer of issuers) {
    for (const metadata of [...wellKnown(issuer, "oauth-authorization-server"), ...wellKnown(issuer, "openid-configuration")]) {
      const found = await read(metadata);
      if (typeof found?.authorization_endpoint !== "string") continue;
      return {
        server, metadata,
        clientIdDocument: found.client_id_metadata_document_supported === true ? "yes" : "no",
        dynamic: typeof found.registration_endpoint === "string" ? "yes" : "no",
      };
    }
  }
  return null;
}
