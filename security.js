const crypto = require("node:crypto");
const digest = (s) => crypto.createHash("sha256").update(s).digest("hex");
const owner = (email) =>
  !!email &&
  email === process.env.ADMIN_EMAIL?.trim().toLowerCase() &&
  digest(email) ===
    "3d20d1e03ea7f868795ab5f44c48bbff4a86bfa1ccb3271d10125d3d6a2d35d6";
function totp(secret, time = Date.now()) {
  if (!/^[A-Z2-7]{32}$/.test(secret || "")) return null;
  const bits = Array.from(secret, (c) =>
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0"),
  ).join("");
  const key = Buffer.from(bits.match(/.{8}/g).map((s) => parseInt(s, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 30000)));
  const h = crypto.createHmac("sha1", key).update(counter).digest(),
    at = h[19] & 15;
  return String((h.readUInt32BE(at) & 0x7fffffff) % 1000000).padStart(6, "0");
}
if (require.main === module)
  console.log(
    Array.from(
      crypto.randomBytes(32),
      (n) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[n % 32],
    ).join(""),
  );
module.exports = { owner, totp };
