// Reading a public web page politely: named only as a catalogue import, one
// request at a time with a pause between, and loud when a site says no.

const USER_AGENT = "place-import/1.0";
const TIMEOUT_MS = 30_000;
const PAUSE_MS = 700;

export type ReadPage = (url: string) => Promise<string>;

export function politeReader(
  get: typeof fetch = fetch,
  pauseMs = PAUSE_MS,
): ReadPage {
  let free: Promise<unknown> = Promise.resolve();
  return (url) => {
    const page = free.then(async () => {
      const res = await get(url, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`${res.status} from ${url}`);
      return res.text();
    });
    free = page
      .catch(() => {})
      .then(() => new Promise((done) => setTimeout(done, pauseMs)));
    return page;
  };
}

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** The text of a fragment of markup: tags out, entities read, spaces folded. */
export const textOf = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, name: string) => {
      if (name[0] !== "#") return NAMED[name.toLowerCase()] ?? whole;
      const hex = name[1].toLowerCase() === "x";
      const code = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    })
    .replace(/\s+/g, " ")
    .trim();
