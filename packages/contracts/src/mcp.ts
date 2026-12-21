// 상담원용 MCP 서버(grabmarket-cs) 계약: 자리, 이름, 읽기 전용 도구의 입력 · 결과 모양.
// REST endpoint가 아니라 ROUTES · ENDPOINTS와 생성물에는 넣지 않는다.
import { z } from "zod";

export const MCP_PATH = "/mcp";
export const MCP_SERVER_NAME = "grabmarket-cs";
/** track_parcel이 한 번에 돌려주는 송장 수의 상한. 문의는 INQUIRY_PAGE_SIZE, 알림은 SUPPORT_MESSAGE_LIMIT가 상한이다. */
export const MCP_PARCEL_LIMIT = 10;

export const McpOpenInquiriesInputSchema = z.object({
  page: z.number().int().min(1).default(1).describe("쪽 번호. 결과의 nextPage가 null이 아니면 그 값으로 다음 쪽을 읽는다"),
});

export const McpOpenInquiriesResultSchema = z.object({
  inquiries: z.array(
    z.object({
      inquiryId: z.number().int(),
      status: z.string(),
      createdAt: z.string(),
      title: z.string(),
      body: z.string(),
      orderNumber: z.string().nullable(),
      orderStatus: z.string().nullable(),
    }),
  ),
  totalOpen: z.number().int(),
  nextPage: z.number().int().nullable(),
});

export const McpTrackParcelInputSchema = z.object({
  orderNumber: z.string().trim().min(1).max(40).describe("주문 번호. open_inquiries 결과의 orderNumber"),
});

export const McpTrackParcelResultSchema = z.object({
  orderNumber: z.string(),
  parcels: z.array(
    z.object({
      trackingNo: z.string(),
      courierName: z.string(),
      delivered: z.boolean(),
      lastEvent: z.object({ title: z.string(), at: z.string() }).nullable(),
    }),
  ),
  truncated: z.boolean(),
});

export const McpSentMessagesInputSchema = z.object({
  inquiryId: z.number().int().min(1).describe("문의 번호. open_inquiries 결과의 inquiryId"),
});

export const McpSentMessagesResultSchema = z.object({
  inquiryId: z.number().int(),
  messages: z.array(
    z.object({
      channel: z.string(),
      template: z.string(),
      body: z.string(),
      result: z.enum(["sent", "failed"]),
      failureReason: z.string().nullable(),
      sentAt: z.string(),
    }),
  ),
});

export type McpOpenInquiriesResult = z.infer<typeof McpOpenInquiriesResultSchema>;
export type McpTrackParcelResult = z.infer<typeof McpTrackParcelResultSchema>;
export type McpSentMessagesResult = z.infer<typeof McpSentMessagesResultSchema>;
