// gemini-client-shim.ts

export enum Type {
  OBJECT = 'OBJECT',
  ARRAY = 'ARRAY',
  STRING = 'STRING',
  INTEGER = 'INTEGER',
  NUMBER = 'NUMBER',
  BOOLEAN = 'BOOLEAN'
}

export enum Modality {
  AUDIO = 'AUDIO',
  TEXT = 'TEXT',
  IMAGE = 'IMAGE'
}

export interface FunctionDeclaration {
  name: string;
  description?: string;
  parameters?: any;
}

export class GoogleGenAI {
  apiKey: string;
  constructor(config?: { apiKey?: string; httpOptions?: any }) {
    this.apiKey = config?.apiKey || "";
  }

  models = {
    generateContent: async (args: { model: string; contents: any; config?: any }) => {
      try {
        const response = await fetch('/api/gemini/proxy', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: args.model,
            contents: args.contents,
            config: args.config
          })
        });

        const result = await response.json().catch(() => null);

        if (!response.ok) {
          let errMsg = result?.error || `Request failed with status ${response.status}`;
          if (typeof errMsg === 'object') {
            errMsg = errMsg.message || JSON.stringify(errMsg);
          }
          const isQuota = response.status === 429 || result?.isQuotaError || errMsg.includes("429") || errMsg.includes("RESOURCE_EXHAUSTED") || errMsg.includes("quota");
          if (isQuota) {
            errMsg = "⚠️ تم تجاوز الحد المسموح به للاستخدام اليومي للذكاء الاصطناعي (Quota Exceeded 429). يرجى المحاولة لاحقاً.";
          }
          const customError: any = new Error(errMsg);
          customError.status = response.status;
          customError.isQuotaError = isQuota;
          throw customError;
        }

        return {
          text: result?.text || "",
          candidates: result?.candidates || [],
          functionCalls: result?.functionCalls || []
        };
      } catch (err: any) {
        if (!err.isQuotaError) {
          const msg = err?.message || "";
          if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("quota")) {
            err.isQuotaError = true;
            err.message = "⚠️ تم تجاوز الحد المسموح به للاستخدام اليومي للذكاء الاصطناعي (Quota Exceeded 429). يرجى المحاولة لاحقاً.";
          }
        }
        throw err;
      }
    }
  };
}
