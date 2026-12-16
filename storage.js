const fs = require("node:fs/promises"),
  path = require("node:path");

function identify(data) {
  const head = data.subarray(0, 12).toString("hex");
  if (
    head.startsWith("89504e470d0a1a0a") &&
    data.toString("ascii", 12, 16) === "IHDR"
  )
    return "image/png";
  if (head.startsWith("ffd8ff") && data.subarray(-2).toString("hex") === "ffd9")
    return "image/jpeg";
  if (head.startsWith("474946383761") || head.startsWith("474946383961"))
    return "image/gif";
  if (head.startsWith("52494646") && head.endsWith("57454250"))
    return "image/webp";
  if (head.startsWith("255044462d") && data.subarray(-1024).includes("%%EOF"))
    return "application/pdf";
  if (head.slice(8, 16) === "66747970" && data.includes("mdat"))
    return "video/mp4";
  if (head.startsWith("1a45dfa3") && data.subarray(0, 128).includes("webm"))
    return "video/webm";
  if (
    head.startsWith("504b0304") &&
    data.subarray(-65557).includes(Buffer.from("504b0506", "hex"))
  )
    return "application/zip";
}
module.exports = function (dir) {
  return {
    identify,
    put: (k, b) => fs.writeFile(path.join(dir, k), b, { flag: "wx" }),
    get: (k) => fs.readFile(path.join(dir, k)),
    del: (k) => fs.rm(path.join(dir, k), { force: true }),
  };
};
