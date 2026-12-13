const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

let lastTime = 0;
const lastRandom = new Uint8Array(10);

/**
 * Pure WebCrypto monotonic ULID generator (zero Node dependencies, safe in workerd).
 */
export function generateId(): string {
  const now = Date.now();
  const timeChars = new Array<string>(10);

  let t = now;
  for (let i = 9; i >= 0; i--) {
    timeChars[i] = CROCKFORD[t % 32] ?? "0";
    t = Math.floor(t / 32);
  }

  if (now === lastTime) {
    for (let i = 9; i >= 0; i--) {
      const nextVal = (lastRandom[i] ?? 0) + 1;
      if (nextVal < 256) {
        lastRandom[i] = nextVal;
        break;
      }
      lastRandom[i] = 0;
    }
  } else {
    lastTime = now;
    crypto.getRandomValues(lastRandom);
  }

  // Encode 80 bits of randomness into 16 Crockford base32 characters
  const randChars = new Array<string>(16);
  let buffer = 0;
  let bits = 0;
  let outIdx = 0;

  for (let i = 0; i < lastRandom.length; i++) {
    buffer = (buffer << 8) | (lastRandom[i] ?? 0);
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      randChars[outIdx++] = CROCKFORD[(buffer >>> bits) & 31] ?? "0";
    }
  }

  return `${timeChars.join("")}${randChars.join("")}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
