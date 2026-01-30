
import { GoogleGenAI, Type } from "@google/genai";
import { CLSOrder, RoomConfig, TestType } from "./types.ts";

export const analyzeTriageUrgency = async (diagnosis: string) => {
  const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Phân tích chẩn đoán lâm sàng sau và đề xuất mức độ ưu tiên (Thường, Cấp cứu, Tối khẩn) cho chỉ định cận lâm sàng. Giải thích ngắn gọn lý do. 
      Chẩn đoán: "${diagnosis}"`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            urgency: {
              type: Type.STRING,
              description: "Thường, Cấp cứu, hoặc Tối khẩn",
            },
            reason: {
              type: Type.STRING,
              description: "Lý do đề xuất mức độ này bằng tiếng Việt.",
            },
          },
          required: ["urgency", "reason"],
        },
      },
    });

    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return null;
  }
};

export const suggestSchedules = async (
  pendingOrders: CLSOrder[],
  rooms: RoomConfig[],
  selectedDate: string,
  existingSchedulesCount: Record<string, number> // key: "roomName_hour"
) => {
  const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });

  try {
    const prompt = `Bạn là chuyên gia điều phối hạ tầng bệnh viện. Hãy xếp lịch cho danh sách chờ sau vào ngày ${selectedDate}.
    Quy tắc:
    1. Ưu tiên cao nhất: Tối khẩn -> Cấp cứu -> Thường.
    2. Mỗi phòng máy có giới hạn định mức (maxCapacityPerHour). 
    3. Giờ làm việc: 07:00 - 17:00.
    4. Tránh quá tải cho các khung giờ đã có lịch.
    
    Thông tin hạ tầng: ${JSON.stringify(rooms)}
    Danh sách chờ: ${JSON.stringify(pendingOrders.map(o => ({ id: o.id, name: o.patientName, type: o.testType, urgency: o.urgency })))}
    
    Trả về danh sách các đề xuất xếp lịch.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              orderId: { type: Type.STRING },
              patientName: { type: Type.STRING },
              scheduledTime: { type: Type.STRING, description: "Định dạng ISO (YYYY-MM-DDTHH:mm:ss)" },
              roomId: { type: Type.STRING },
              roomName: { type: Type.STRING },
              reason: { type: Type.STRING }
            },
            required: ["orderId", "scheduledTime", "roomId", "roomName"]
          }
        }
      }
    });

    return JSON.parse(response.text || '[]');
  } catch (error) {
    console.error("AI Scheduling Error:", error);
    return null;
  }
};

export const extractOrderFromImage = async (base64Image: string) => {
  const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });

  try {
    const imagePart = {
      inlineData: {
        mimeType: 'image/jpeg',
        data: base64Image.split(',')[1] || base64Image,
      },
    };

    const prompt = `Bạn là một chuyên gia số hóa hồ sơ y tế Việt Nam. Hãy trích xuất thông tin từ ảnh chụp phiếu chỉ định dịch vụ này. 
    Lưu ý:
    - patientName: Họ và tên người bệnh (viết hoa).
    - patientId: Mã PID.
    - testType: Chọn CHÍNH XÁC một trong 3 giá trị: 'CLVT (CT-Scan)', 'Cộng hưởng từ (MRI)', 'Nội soi tiêu hóa'.
    - clinicalDiagnosis: Chẩn đoán lâm sàng.
    - urgency: Đề xuất mức độ ưu tiên (Thường, Cấp cứu, Tối khẩn) dựa trên chẩn đoán.
    
    Trả về định dạng JSON.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: { parts: [imagePart, { text: prompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            patientName: { type: Type.STRING },
            patientId: { type: Type.STRING },
            testType: { type: Type.STRING },
            clinicalDiagnosis: { type: Type.STRING },
            urgency: { type: Type.STRING },
            reason: { type: Type.STRING, description: "Giải thích ngắn gọn lý do chọn mức độ ưu tiên" }
          },
          required: ["patientName", "patientId", "testType", "clinicalDiagnosis", "urgency"]
        }
      }
    });

    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error("Gemini Vision Error:", error);
    return null;
  }
};
