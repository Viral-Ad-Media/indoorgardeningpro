/**
 * Hosts whose links are affiliate or paid links. They are rendered with
 * rel="sponsored nofollow" (Google's rule for paid links), so they never count as
 * the DoFollow external link that Rank Math looks for. Every other external link is
 * rendered as a normal, followed link.
 */
const NOFOLLOW_HOSTS = ["amazon.com", "amzn.to", "amazon.co.uk", "amazon.ca", "shareasale.com", "awin1.com", "clickbank.net", "hop.clickbank.net"];

export function isNofollowHost(host: string) {
  const h = host.replace(/^www\./, "").toLowerCase();
  return NOFOLLOW_HOSTS.some((n) => h === n || h.endsWith(`.${n}`));
}
