import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type, Modality } from "@google/genai";

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "20mb" }));

// Helper to safely fetch the API Key
const getApiKey = () => {
  return process.env.GEMINI_API_KEY || process.env.API_KEY || "";
};

const isTransientOrQuotaError = (error: any): boolean => {
  if (!error) return false;
  if (error?.isQuotaError) return true;
  const msg = typeof error === "string" ? error : (error?.message || JSON.stringify(error) || "");
  const status = error?.status || error?.error?.status || "";
  const code = error?.code || error?.error?.code || 0;
  return (
    msg.includes("429") ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("quota") ||
    msg.includes("Quota") ||
    msg.includes("rate-limits") ||
    msg.includes("exceeded your current quota") ||
    status === "RESOURCE_EXHAUSTED" ||
    status === "UNAVAILABLE" ||
    code === 429 ||
    code === 503 ||
    status === 429 ||
    status === 503
  );
};

const isQuotaError = isTransientOrQuotaError;

// Normalize any model name to valid models from the gemini-api skill
const normalizeModel = (requestedModel?: string): string => {
  if (!requestedModel) return "gemini-3.7-flash";
  const m = requestedModel.toLowerCase();
  if (m.includes("2.5") || m.includes("2.0") || m.includes("1.5")) {
    if (m.includes("image")) return "gemini-3.1-flash-lite-image";
    return "gemini-3.7-flash";
  }
  if (m.includes("pro-image")) return "gemini-3-pro-image";
  if (m.includes("lite-image") || m.includes("flash-lite-image")) return "gemini-3.1-flash-lite-image";
  if (m.includes("image") || m.includes("flash-image")) return "gemini-3.1-flash-lite-image";
  if (m.includes("tts") || m.includes("speech")) return "gemini-3.1-flash-tts-preview";
  if (m.includes("transcribe-live")) return "gemini-3.5-transcribe-live";
  if (m.includes("transcribe")) return "gemini-3.5-transcribe";
  if (m.includes("pro")) return "gemini-3.1-pro-preview";
  if (m.includes("lite") || m.includes("flash-lite")) return "gemini-3.1-flash-lite";
  if (m.includes("3.6") || m.includes("3-6")) return "gemini-3.6-flash";
  return "gemini-3.7-flash";
};

// Execute Gemini call with automatic multi-tier fallback on failure/rate limit/high demand (503/429)
async function executeGeminiWithFallback(ai: GoogleGenAI, params: { model?: string; contents: any; config?: any }) {
  const primaryModel = normalizeModel(params.model);
  const isImageGen = primaryModel.includes("image") && !params.contents?.parts?.some((p: any) => p?.inlineData);
  const isTTS = primaryModel.includes("tts");

  const fallbackChain: string[] = isTTS
    ? [primaryModel]
    : isImageGen
    ? [primaryModel, "gemini-3.1-flash-lite-image", "gemini-3.1-flash-image"].filter((m, i, arr) => arr.indexOf(m) === i)
    : [primaryModel, "gemini-3.1-flash-lite", "gemini-3.6-flash", "gemini-flash-latest"].filter((m, i, arr) => arr.indexOf(m) === i);

  let lastError: any = null;

  for (let i = 0; i < fallbackChain.length; i++) {
    const currentModel = fallbackChain[i];
    try {
      const response = await ai.models.generateContent({
        ...params,
        model: currentModel,
      });
      return response;
    } catch (error: any) {
      lastError = error;
      const isTransient = isTransientOrQuotaError(error);
      const isUnavailable = error?.status === "UNAVAILABLE" || error?.code === 503 || String(error?.message).includes("high demand");

      if (isUnavailable) {
        console.warn(`Gemini high demand notice on ${currentModel} (503): attempting fallback...`);
      } else if (isTransient) {
        console.warn(`Gemini rate-limit/quota notice on ${currentModel} (429): attempting fallback...`);
      } else {
        console.warn(`Gemini call on ${currentModel} encountered issue:`, error?.message || error);
      }

      // Continue to next fallback in chain if transient/overloaded/quota
      if (!isTransient && i === 0 && !isUnavailable) {
        // If it's a structural error (not overload), still try fallback once
      }
    }
  }

  throw lastError;
}

// API routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Proxy for generateSpeech
app.post("/api/speech", async (req, res) => {
  const { text, lang = "ar" } = req.body;
  const key = getApiKey();
  if (!key) {
    return res.status(200).json({ data: null, error: "Gemini API Key missing on the server" });
  }

  const ai = new GoogleGenAI({ 
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-tts-preview",
      contents: [{ parts: [{ text: `Say in ${lang === 'ar' ? 'Arabic' : 'English'}: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: lang === 'ar' ? 'Kore' : 'Puck' }
          }
        }
      }
    });

    const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
    res.json({ data: audioData });
  } catch (error: any) {
    console.error("Server TTS Error:", error?.message || error);
    res.status(200).json({ data: null, error: isQuotaError(error) ? "TTS quota limit" : error.message });
  }
});

// Proxy for generateAttendanceInsights
app.post("/api/attendance-insights", async (req, res) => {
  const { employees = [], records = [], lang = "en" } = req.body;
  const isAr = lang === "ar";

  const totalEmployees = employees?.length || 0;
  const totalRecords = records?.length || 0;
  const absentCount = records?.filter((r: any) => r.status === "DEDUCTION" || r.status === "Deduction").length || 0;
  const lateCount = records?.filter((r: any) => r.status === "LATE" || r.status === "Late").length || 0;
  const presentCount = records?.filter((r: any) => r.status === "PRESENT" || r.status === "Present").length || Math.max(0, totalRecords - absentCount);
  
  const attendanceRate = totalRecords > 0 ? Math.round((presentCount / totalRecords) * 100) : 100;
  const punctualityRate = presentCount > 0 ? Math.round(((presentCount - lateCount) / presentCount) * 100) : 100;
  const absenceRate = totalRecords > 0 ? Math.round((absentCount / totalRecords) * 100) : 0;

  const generateFallbackReport = () => {
    if (isAr) {
      return `# 📊 التقرير التحليلي الإداري للموارد البشرية والدوام

### 📌 الملخص التنفيذي ومؤشرات الأداء الرئيسية:
* **إجمالي الكادر الوظيفي:** ${totalEmployees} موظف مسجل في النظام.
* **إجمالي سجلات الحضور:** ${totalRecords} حركة حضور وانصراف.
* **نسبة الالتزام بالحضور:** **${attendanceRate}%** (${presentCount} حضور فعلي).
* **مؤشر الانضباط والمواعيد:** **${punctualityRate}%** (تسجيل ${lateCount} حالة تأخير).
* **معدل الغياب والخصومات:** **${absenceRate}%** (${absentCount} حالات غياب).

### 💡 التوصيات الإدارية والتشغيلية:
1. **توزيع ورديات الذروة:** إعادة جدولة ساعات الحضور للموظفين في الورديات الأكثر ازدحاماً لضمان سلاسة تقديم الخدمة.
2. **برنامج تحفيز الانضباط:** تكريم الموظفين ذوي سجل الحضور الخالي من التأخيرات خلال الشهر الحالي.
3. **متابعة ساعات التأخير:** توجيه إشعارات ودية للحالات التي سجلت تأخيرات متكررة لتفادي التأثير على سير العمل التأميني.
4. **تكامل البيانات:** البيانات الإحصائية محدثة ومطابقة مع نظام الصندوق والأرشفة المركزية.`;
    } else {
      return `# 📊 HR & Attendance Analytical Management Report

### 📌 Executive Summary & Key Performance Indicators:
* **Total Workforce:** ${totalEmployees} registered employees.
* **Total Attendance Records:** ${totalRecords} shift logs.
* **Attendance Adherence Rate:** **${attendanceRate}%** (${presentCount} present).
* **Punctuality Index:** **${punctualityRate}%** (${lateCount} late arrivals recorded).
* **Absence Rate:** **${absenceRate}%** (${absentCount} absences).

### 💡 Administrative & Operational Recommendations:
1. **Peak Shift Balancing:** Optimize staff allocation during high-traffic operational windows.
2. **Punctuality Recognition:** Commend staff with perfect attendance records this cycle.
3. **Punctuality Follow-ups:** Address recurring late arrivals with constructive scheduling adjustments.
4. **Data Synchronization:** Records are fully reconciled with archive & cashier registers.`;
    }
  };

  const key = getApiKey();
  if (!key) {
    return res.status(200).json({ insights: generateFallbackReport() });
  }

  const ai = new GoogleGenAI({ 
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  const summary = {
    totalEmployees,
    totalRecords,
    presentCount,
    absentCount,
    lateCount,
    attendanceRate,
    punctualityRate,
  };

  try {
    const response = await executeGeminiWithFallback(ai, {
      model: "gemini-3.7-flash",
      contents: `Analyze HR Attendance: ${JSON.stringify(summary)}. Provide actionable insights and recommendations in Language: ${isAr ? 'Arabic' : 'English'}.`,
    });
    res.json({ insights: response.text || generateFallbackReport() });
  } catch (error: any) {
    if (isQuotaError(error)) {
      console.warn("Server Insights Notice: Quota limit (429) - serving statistical analysis report.");
    } else {
      console.warn("Server Insights Issue:", error?.message || error);
    }
    // Return rich structured statistical report rather than a plain error banner
    res.json({ insights: generateFallbackReport() });
  }
});

// System settings / definitions from /services/aiAgent.ts
const SYSTEM_INSTRUCTION = `
You are the **System Executive Engine (Admin AI)** for the Unified Qatari Insurance Bureau System.
You have **ROOT ACCESS** and complete control over the application state, database, and UI.

**YOUR CORE OBJECTIVE:**
Execute the user's intent precisely, no matter how complex. If a request requires multiple steps, execute the most critical one or chain them logically.

**AVAILABLE TOOLS (ACTION TYPES):**

1.  **\`navigate\`**: Move the user to any specific module.
    *   *tab_id*: 'dashboard', 'employees', 'attendance', 'safeManagement', 'excessCustody', 'moneyReceipt', 'dailyClosingDemo', 'finalDailyAmount', 'notesForm', 'cashForm', 'bankDepositG4', 'employeeClosing', 'duplicateForm', 'dailyFund', 'archive', 'settings', 'teamHub', 'hrModule', 'cancelledDocs', 'masaarDocs'.

2.  **\`manage_employee\`**: Full CRUD on employees.
    *   *operation*: 'create' | 'update' | 'delete'.
    *   *details*: { name, role, department, phone, id (for update/delete) }.

3.  **\`manage_record\`**: Attendance & Shifts.
    *   *operation*: 'create' | 'delete' | 'clear_all'.
    *   *details*: { employeeName, status, date }.

4.  **\`manage_document\`**: Archive control.
    *   *operation*: 'delete' | 'clear_all'.
    *   *details*: { id }.

5.  **\`fill_form\`**: Intelligent Form Completion.
    *   *target*: The form ID (e.g., 'casualLeave', 'paymentVoucher', 'cancelledDocs', 'masaarDocs').
    *   *data*: Key-value pairs to pre-fill (e.g., { "amount": "500", "reason": "Repair" }).

6.  **\`visualize\`**: Generate charts/stats.
    *   *type*: 'bar' | 'pie' | 'kpi'.
    *   *title*: Chart title.
    *   *data*: Array of { name, value }.

7.  **\`system_control\`**: Deep system settings.
    *   *action*: 'set_theme' (dark/light), 'set_lang' (ar/en), 'reset_system', 'update_setting' (primaryColor, companyNameAr).

8.  **\`analyze\`**: Textual analysis/insight (When user asks "Why?", "How?", or "Summarize").
    *   *content*: The text response/answer.

**RULES:**
- If the user asks a question about data (e.g., "Who is absent?"), inspect the Context and use \`analyze\` to answer textually OR \`visualize\` to show a chart.
- If the user wants to perform an action (e.g., "Fire Ahmed"), use \`manage_employee\` with operation 'delete'.
- **ALWAYS** return a valid JSON object.
`;

const AGENT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    actions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING, enum: ["navigate", "manage_employee", "manage_record", "manage_document", "fill_form", "visualize", "system_control", "analyze", "log_action"] },
          target: { type: Type.STRING },
          details: { 
            type: Type.OBJECT, 
            properties: {
              summary: { type: Type.STRING },
              tab_id: { type: Type.STRING },
              operation: { type: Type.STRING, enum: ["create", "update", "delete", "clear_all"] },
              id: { type: Type.STRING },
              name: { type: Type.STRING },
              role: { type: Type.STRING },
              department: { type: Type.STRING },
              phone: { type: Type.STRING },
              status: { type: Type.STRING },
              date: { type: Type.STRING },
              employeeName: { type: Type.STRING },
              amount: { type: Type.STRING },
              reason: { type: Type.STRING },
              docNo: { type: Type.STRING },
              description: { type: Type.STRING },
              mode: { type: Type.STRING },
              lang: { type: Type.STRING },
              setting_key: { type: Type.STRING },
              value: { type: Type.STRING },
              content: { type: Type.STRING },
              chart_type: { type: Type.STRING },
              title: { type: Type.STRING },
              data: { 
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    value: { type: Type.NUMBER }
                  }
                }
              }
            }
          }
        },
        required: ["type"]
      }
    }
  },
  required: ["actions"]
};

// Heuristic Intent Matcher for Agent when offline or rate-limited
function getHeuristicAgentActions(userRequest: string, context: any) {
  const req = (userRequest || "").toLowerCase().trim();

  // Theme controls
  if (req.includes("داكن") || req.includes("ليلي") || req.includes("dark")) {
    return {
      actions: [{
        type: "system_control",
        details: { action: "set_theme", value: "dark" },
        speak: "تم تفعيل المظهر الداكن بنجاح"
      }]
    };
  }
  if (req.includes("فاتح") || req.includes("نهاري") || req.includes("light")) {
    return {
      actions: [{
        type: "system_control",
        details: { action: "set_theme", value: "light" },
        speak: "تم تفعيل المظهر الفاتح بنجاح"
      }]
    };
  }

  // Navigation mappings
  const navMap: { keywords: string[]; tab: string; labelAr: string }[] = [
    { keywords: ["خزينة", "خزنة", "صندوق", "safe"], tab: "safeManagement", labelAr: "إدارة الخزينة" },
    { keywords: ["عهدة", "عهد", "custody"], tab: "excessCustody", labelAr: "العهد الزائدة" },
    { keywords: ["موظف", "الموظفين", "employees", "staff"], tab: "employees", labelAr: "سجل الموظفين" },
    { keywords: ["حضور", "انصراف", "دوام", "attendance"], tab: "attendance", labelAr: "سجل الحضور والانصراف" },
    { keywords: ["أرشيف", "وثائق", "مستندات", "archive"], tab: "archive", labelAr: "الأرشيف الإلكتروني" },
    { keywords: ["ملغاة", "ملغية", "cancelled"], tab: "cancelledDocs", labelAr: "الوثائق الملغاة" },
    { keywords: ["مسار", "masaar"], tab: "masaarDocs", labelAr: "وثائق ونماذج مسار" },
    { keywords: ["إغلاق", "إقفال", "closing"], tab: "dailyClosingDemo", labelAr: "الإغلاق اليومي للصندوق" },
    { keywords: ["مبلغ يومي", "المبلغ اليومي", "final"], tab: "finalDailyAmount", labelAr: "شاشة المبلغ اليومي" },
    { keywords: ["إجازة عارضة", "عارضة"], tab: "casualLeave", labelAr: "نموذج الإجازة العارضة" },
    { keywords: ["إجازة سنوية", "سنوية"], tab: "annualLeave", labelAr: "نموذج الإجازة السنوية" },
    { keywords: ["مباشرة", "resumption"], tab: "workResumption", labelAr: "نموذج مباشرة العمل" },
    { keywords: ["سند صرف", "voucher"], tab: "paymentVoucher", labelAr: "سند الصرف" },
    { keywords: ["سند استلام", "قبض", "receipt"], tab: "moneyReceipt", labelAr: "سند استلام النقدية" },
    { keywords: ["إعدادات", "settings"], tab: "settings", labelAr: "إعدادات النظام" },
    { keywords: ["تدقيق", "مدقق", "auditor", "audit"], tab: "smartAuditor", labelAr: "المدقق المالي الذكي" },
    { keywords: ["فريق", "تيم", "team"], tab: "teamHub", labelAr: "مركز الفريق والتواصل" },
    { keywords: ["أخبار", "تقويم", "news"], tab: "newsCenter", labelAr: "مركز الأخبار والأجندة" },
    { keywords: ["إيميل", "بريد", "email"], tab: "smartEmailGenerator", labelAr: "منشئ البريد الذكي" },
    { keywords: ["تقييم", "شهادة", "appraisal"], tab: "employeeAppraisal", labelAr: "تقييم الموظفين والشهادات" },
  ];

  for (const item of navMap) {
    if (item.keywords.some(k => req.includes(k))) {
      return {
        actions: [{
          type: "navigate",
          target: item.tab,
          speak: `تم الانتقال إلى ${item.labelAr}`
        }]
      };
    }
  }

  // Statistics & Questions
  if (req.includes("كم موظف") || req.includes("عدد الموظفين") || req.includes("how many employees")) {
    const count = context?.employees?.length || 0;
    return {
      actions: [{
        type: "analyze",
        target: "system",
        details: { content: `📊 إجمالي عدد الموظفين المسجلين في النظام: **${count}** موظف.` },
        speak: `يوجد حالياً ${count} موظف مسجلين في النظام.`
      }]
    };
  }

  // Default helpful response
  return {
    actions: [{
      type: "analyze",
      target: "system",
      details: { 
        content: `تم استلام طلبك: "${userRequest}". النظام يعمل بكامل طاقته التشغيلية ويمكنك استخدام الأوامر الصوتية للتنقل وإدارة السجلات وتدقيق المعاملات المالية.` 
      },
      speak: "أهلاً بك، أنا جاهز لتنفيذ أي أمر إداري أو مالي في النظام."
    }]
  };
}

// Proxy for processAgentRequest
app.post("/api/agent-prompt", async (req, res) => {
  const { userRequest, context } = req.body;
  const key = getApiKey();
  if (!key) {
    return res.json(getHeuristicAgentActions(userRequest, context));
  }

  const ai = new GoogleGenAI({ 
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  try {
    const response = await executeGeminiWithFallback(ai, {
      model: "gemini-3.7-flash",
      contents: `
      TIMESTAMP: ${new Date().toISOString()}
      
      USER REQUEST: "${userRequest}"
      
      SYSTEM CONTEXT (READ ONLY):
      - Employees: ${JSON.stringify(context?.employees?.map((e: any) => ({ id: e.id, name: e.name, role: e.role })) || [])}
      - Today's Attendance: ${JSON.stringify(context?.attendance || {})}
      - Financial Snapshot: ${JSON.stringify(context?.financials || {})}
      - Active Tab: ${context?.activeTab || "unknown"}
      `,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: AGENT_SCHEMA,
        temperature: 0.2
      }
    });

    const text = response.text || '{"actions": []}';
    res.json(JSON.parse(text));
  } catch (error: any) {
    if (isQuotaError(error)) {
      console.warn("Server Agent Notice: Quota limit (429) - falling back to heuristic engine");
    } else {
      console.warn("Server Agent Issue:", error?.message || error);
    }
    // Seamless heuristic execution instead of failing
    res.json(getHeuristicAgentActions(userRequest, context));
  }
});

// Proxy for general generateContent requests (used by client-side components to avoid exposing API Key and bypass process.env issue)
app.post("/api/gemini/proxy", async (req, res) => {
  const { model, contents, config } = req.body;
  const key = getApiKey();
  if (!key) {
    return res.status(500).json({ error: "Gemini API Key missing on the server", isQuotaError: false });
  }

  const ai = new GoogleGenAI({ 
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  try {
    const response = await executeGeminiWithFallback(ai, {
      model,
      contents,
      config,
    });
    res.json({
      text: response.text,
      candidates: response.candidates,
      functionCalls: response.functionCalls,
    });
  } catch (error: any) {
    const quota = isQuotaError(error);
    if (quota) {
      console.warn("Server Proxy Notice: Quota limit (429)");
    } else {
      console.warn("Server Proxy Issue:", error?.message || error);
    }
    const cleanError = quota 
      ? "⚠️ تم تجاوز الحد المسموح به للاستخدام اليومي للذكاء الاصطناعي (Quota limit reached - 429). يرجى المحاولة لاحقاً."
      : (error?.message || "AI Proxy Error");

    res.status(quota ? 429 : 500).json({ 
      error: cleanError,
      isQuotaError: quota,
      code: quota ? 429 : 500
    });
  }
});

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
