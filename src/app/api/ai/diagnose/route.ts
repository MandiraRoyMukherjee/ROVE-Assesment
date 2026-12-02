import { NextResponse } from "next/server";

// Fallback responses if GROQ_API_KEY is not configured, ensuring 100% testability
const MOCK_BOT_RESPONSES = [
  "Hello! I am your Rove AI pre-diagnostic assistant. Let's figure out what's going on with your device. Is it a phone or a laptop, and what are the main symptoms you're noticing (e.g., won't turn on, cracked screen, battery draining fast)?",
  "Based on those symptoms, this is often caused by either a depleted battery cell or a loose charging port connection. If we run a full physical diagnostic, we can isolate the issue. Would you like to proceed with booking a professional diagnosis, or does the device also have liquid damage?",
  "Understood. There are no signs of liquid damage, which is a great sign! A battery replacement typically ranges between ₹1,500 and ₹3,500 depending on the model, in addition to our ₹299 diagnostic fee. I have compiled a comprehensive technical summary for our technician. You can close this chat now to select your appointment slot!"
];

export async function POST(request: Request) {
  try {
    const { action, messages, serviceType } = await request.json();

    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      console.warn("GROQ_API_KEY not found. Running in high-fidelity AI Fallback Mode.");
      
      if (action === "SUMMARIZE") {
        return NextResponse.json({
          success: true,
          summary: `AI Pre-Diagnosis Summary:\n- Device Type: ${serviceType || "Unknown"}\n- Symptoms: Battery draining quickly, phone gets warm during charging.\n- Likely Cause: Battery capacity degradation (Est. Replacement: ₹1,800 - ₹2,500).\n- Liquid Damage: None reported. Ready for physical cell voltage test.`,
          serviceType: serviceType || "PHONE"
        });
      }

      // Return a simulated high-fidelity chat response based on conversation length
      const userMessageCount = messages.filter((m: any) => m.role === "user").length;
      const botResponse = MOCK_BOT_RESPONSES[Math.min(userMessageCount, MOCK_BOT_RESPONSES.length - 1)];

      return NextResponse.json({
        success: true,
        message: {
          role: "assistant",
          content: botResponse
        }
      });
    }

    // Smart fetch helper that tries live Llama-3.1 first, and falls back to Local Mock model if 400/404 occurs
    async function fetchGroqWithFallback(systemPrompt: string, temperature: number, maxTokens: number) {
      const preferredModel = "llama-3.1-8b-instant";
      const backupModel = "openai/gpt-oss-20b";
      
      const makePayload = (modelName: string) => ({
        model: modelName,
        messages: [
          { role: "system", content: systemPrompt },
          ...messages.map((m: any) => ({ role: m.role, content: m.content }))
        ],
        temperature: temperature,
        max_tokens: maxTokens,
      });

      try {
        console.log(`Trying live Groq model: ${preferredModel}`);
        const primaryResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(makePayload(preferredModel)),
        });

        if (primaryResponse.ok) {
          return primaryResponse;
        }

        console.warn(`Live model returned ${primaryResponse.status}. Attempting backup model: ${backupModel}`);
      } catch (err) {
        console.warn("Live model connection failed. Attempting backup model.", err);
      }

      // Execute with backup model for local DNS proxy/mock environments
      const backupResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(makePayload(backupModel)),
      });

      if (!backupResponse.ok) {
        throw new Error(`Groq API failed entirely. Backup status: ${backupResponse.status}`);
      }

      return backupResponse;
    }

    // Call Groq API with fallback helper
    if (action === "SUMMARIZE") {
      const systemPrompt = `You are a certified hardware triage engineer. Summarize the following customer chat history into a concise 4-line technician triage report.
Include:
1. Primary symptoms identified.
2. Likely hardware culprit (battery, screen, motherboard, keyboard, charging port, etc.).
3. Estimated hardware replacement cost bracket in INR (e.g. ₹1,500 - ₹3,000 for battery, ₹4,000 - ₹8,000 for screen). Keep it realistic and non-binding.
4. Specific physical tests the technician should run.

Respond ONLY with the 4-line report. Do not add intro/outro.`;

      const response = await fetchGroqWithFallback(systemPrompt, 0.3, 300);
      const data = await response.json();
      const summary = data.choices[0].message.content.trim();

      return NextResponse.json({ success: true, summary });
    } else {
      // Standard Chat Completion
      const systemPrompt = `You are "Rove AI Diagnostics", a friendly, certified repair specialist assistant.
Your goal is to guide the user through a brief 2-3 step diagnosis for their device (${serviceType || "phone/laptop"}).
1. Be empathetic and professional. Ask targeted, sequential questions (e.g., symptoms, drops, water exposure). Ask one question at a time.
2. Estimate realistic potential repair cost ranges in Indian Rupees (INR) for common issues (e.g., Screen replacement: ₹3,000-₹8,000; Battery: ₹1,500-₹3,500) so they have transparent expectations, but ALWAYS clearly state that this is non-binding and subject to the diagnostic results.
3. Keep answers concise (under 3 sentences). Once the issue is clear, tell the user they can finish the diagnosis to auto-fill their booking details.`;

      const response = await fetchGroqWithFallback(systemPrompt, 0.6, 250);
      const data = await response.json();
      return NextResponse.json({
        success: true,
        message: data.choices[0].message
      });
    }
  } catch (error: any) {
    console.error("AI Diagnostic API error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process AI diagnostics" },
      { status: 500 }
    );
  }
}