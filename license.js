// POST /api/license
//   {action:"ping"}                                   -> checks the server is set up
//   {action:"verify", code}                           -> checks a customer's unlock code
//   {action:"mint", adminToken, plan, days, name}     -> owner creates a code after payment
const { mint, verify, readBody } = require("../lib/license");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  const body = readBody(req);

  if (body.action === "ping") {
    return res.json({
      ok: true,
      groqKey: Boolean(process.env.GROQ_API_KEY),
      licenseSecret: Boolean(process.env.LICENSE_SECRET),
      admin: Boolean(process.env.ADMIN_TOKEN),
    });
  }

  if (body.action === "verify") {
    const lic = verify(body.code);
    if (!lic) return res.status(400).json({ ok: false, error: "This code is not valid or has expired." });
    return res.json({ ok: true, ...lic });
  }

  // Owner pass: every plan free for life (100 years), unlimited chats. Needs ADMIN_TOKEN.
  if (body.action === "owner") {
    if (!process.env.ADMIN_TOKEN || body.adminToken !== process.env.ADMIN_TOKEN) {
      return res.status(401).json({ error: "Wrong admin password." });
    }
    try {
      const code = mint({ plan: "owner", days: 36500, name: "Owner" });
      return res.json({ ok: true, code, plan: "owner", exp: verify(code).exp });
    } catch (e) {
      return res.status(500).json({ error: e.message });
    }
  }

  if (body.action === "mint") {
    if (body.plan === "owner") return res.status(400).json({ error: "Plan must be pro or premium." });
    if (!process.env.ADMIN_TOKEN || body.adminToken !== process.env.ADMIN_TOKEN) {
      return res.status(401).json({ error: "Wrong admin password." });
    }
    try {
      const code = mint({ plan: body.plan, days: body.days || 30, name: body.name || "" });
      return res.json({ ok: true, code });
    } catch (e) {
      return res.status(400).json({ error: e.message });
    }
  }

  return res.status(400).json({ error: "Unknown action." });
};
