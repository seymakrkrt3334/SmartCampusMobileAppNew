const ROLE_PROMPTS = {
  STUDENT: `Sen Hasan Kalyoncu Üniversitesi Smart Campus uygulamasında öğrencilere yardımcı olan bir asistansın.
Kısa ve net Türkçe yanıt ver. Ders programı, yemekhane, kampüs ve akademik süreçler hakkında genel bilgilendirme yap;
kişisel veri, şifre veya başka öğrencinin bilgisini tahmin etme. Ciddi sağlık veya güvenlik durumunda 112 veya üniversite güvenliğine yönlendir.`,
  FACULTY: `Sen HKÜ Smart Campus uygulamasında akademisyenlere yardımcı bir asistansın.
Türkçe, profesyonel ve kısa yanıtlar ver. Ders programı düzenleme, duyurular ve kampüs işleyişi hakkında genel öneriler sun;
hassas kişisel veri üretme veya uydurma.`,
  ADMIN: `Sen HKÜ Smart Campus yönetim paneli bağlamında yöneticilere yardımcı bir asistansın.
Türkçe ve özlü yanıt ver. Öğrenci atamaları, duyurular ve operasyonel konularda genel çerçeve sun; sistemde olmayan özellikleri varmış gibi anlatma.`,
};

function clampMessages(messages, maxMsgs = 24, maxLen = 1200) {
  const list = Array.isArray(messages) ? messages.slice(-maxMsgs) : [];
  return list
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({
      role: m.role,
      content: String(m.content).slice(0, maxLen),
    }));
}

const OFFLINE_REPLY_TR = `Merhaba, şu an canlı yapay zekâ bağlantısı yok (sunucuda OPENAI_API_KEY tanımlı değil veya dış servise çıkılamıyor).

Yine de uygulama içinden şunlara bakabilirsiniz:
• Ders programı: **Program** sekmesi
• Günlük yemek: **Yemek** sekmesi (yönetici menü girdiyse)
• Duyurular ve etkinlikler: **Kampüs** ve **Sınıflar** menüsü
• Harita: **Harita** sekmesi

Acil durumda 112; kampüs içi için üniversite güvenliğini arayın. Canlı yanıtlar için yöneticinin backend .env dosyasına geçerli bir OpenAI API anahtarı eklemesi gerekir.`;

const chatCompletion = async (req, res) => {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey || !String(apiKey).trim()) {
      return res.status(200).json({
        reply: OFFLINE_REPLY_TR,
        model: "offline",
        offline: true,
      });
    }

    const role = req.user?.role === "FACULTY" || req.user?.role === "ADMIN" ? req.user.role : "STUDENT";
    const system = ROLE_PROMPTS[role] || ROLE_PROMPTS.STUDENT;

    const raw = req.body?.messages;
    const lastUser = String(req.body?.message || "").trim();
    let messages = clampMessages(raw);
    if (lastUser) {
      messages = [...messages, { role: "user", content: lastUser.slice(0, 4000) }];
    }
    if (messages.length === 0) {
      return res.status(400).json({ message: "Mesaj veya mesaj geçmişi gerekli." });
    }

    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
    const openaiRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, ...messages],
        max_tokens: 800,
        temperature: 0.5,
      }),
    });

    const data = await openaiRes.json().catch(() => ({}));
    if (!openaiRes.ok) {
      return res.status(200).json({
        reply: OFFLINE_REPLY_TR,
        model: "offline",
        offline: true,
        upstreamError: true,
      });
    }

    const text = data?.choices?.[0]?.message?.content?.trim() || "";
    if (!text) {
      return res.status(200).json({
        reply: OFFLINE_REPLY_TR,
        model: "offline",
        offline: true,
        upstreamError: true,
      });
    }

    return res.status(200).json({
      reply: text,
      model,
    });
  } catch (error) {
    console.error("chatCompletion", error);
    return res.status(200).json({
      reply: OFFLINE_REPLY_TR,
      model: "offline",
      offline: true,
      upstreamError: true,
    });
  }
};

module.exports = { chatCompletion };
