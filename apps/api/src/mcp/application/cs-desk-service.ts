// 상담원이 아침에 보는 기록(문의함 · 주문 상태 · 택배 · 보낸 알림)을 읽기만 한다.
// 새 조회를 만들지 않고 support · partners 서비스를 그대로 부른다. 바꾸는 메서드는 타입에서 뺀다.
import { MCP_PARCEL_LIMIT } from "@grabmarket/contracts";
import type { CourierService, ParcelView } from "../../partners/application/courier-service.ts";
import type { SessionUser } from "../../shared/domain/session-user.ts";
import type { InquiryDetail, SupportService } from "../../support/application/support-service.ts";

export type DeskSupport = Pick<SupportService, "inbox" | "detail">;
export type DeskCourier = Pick<CourierService, "forOrder">;

export interface OpenInquiries {
  inquiries: InquiryDetail[];
  totalOpen: number;
  nextPage: number | null;
}

/** 문의함 조회에 넘기는 읽는 이. "내게 배정" 필터를 쓰지 않으므로 누구인지는 결과에 영향이 없다. */
const READER: SessionUser = { id: 0, email: "", name: "MCP", role: "agent", phone: null, address: null };

export class CsDeskService {
  readonly #support: DeskSupport;
  readonly #courier: DeskCourier;

  constructor(support: DeskSupport, courier: DeskCourier) {
    this.#support = support;
    this.#courier = courier;
  }

  /** 새 문의 · 답변 중인 문의. 문의함은 새 문의, 답변 중, 답변 완료 순이라 앞쪽부터 읽고 답변 완료는 뺀다. */
  openInquiries(page: number): OpenInquiries {
    const inbox = this.#support.inbox(READER, { status: null, category: null, assignee: "all", text: null, page });
    const totalOpen = inbox.counts.new + inbox.counts.working;
    return {
      inquiries: inbox.rows.filter((row) => row.status !== "answered").map((row) => this.#support.detail(row.id)),
      totalOpen,
      nextPage: page * inbox.pageSize < totalOpen ? page + 1 : null,
    };
  }

  parcels(orderNumber: string): { parcels: ParcelView[]; truncated: boolean } {
    const all = this.#courier.forOrder(orderNumber);
    return { parcels: all.slice(0, MCP_PARCEL_LIMIT), truncated: all.length > MCP_PARCEL_LIMIT };
  }

  /** 그 문의를 남긴 고객의 번호로 보낸 알림(최신순). 문의 상세 화면과 같은 목록이다. */
  sentMessages(inquiryId: number): InquiryDetail["messages"] {
    return this.#support.detail(inquiryId).messages;
  }
}
