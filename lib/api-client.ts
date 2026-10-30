"use client";

import type { ParticipantState } from "@/lib/types";

export class ClientApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = "error") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const NETWORK_MESSAGE = "네트워크 연결이 원활하지 않아요. 인터넷 연결을 확인하고 다시 시도해 주세요.";

/**
 * 같은 사이트의 서버 API 호출 → JSON 반환 (로그인 정보는 HttpOnly 쿠키로 자동 전송)
 * 실패 시 한국어 메시지를 가진 오류를 던집니다.
 */
export async function apiFetch<T>(path: string, opts: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) body = opts.body;
  else if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? "GET",
      headers,
      body,
      signal: opts.signal,
      cache: "no-store",
      credentials: "same-origin",
    });
  } catch (e) {
    if ((e as Error)?.name === "AbortError") throw e;
    throw new ClientApiError(0, NETWORK_MESSAGE, "network");
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* 응답이 JSON이 아닌 경우 */
  }
  if (!res.ok) {
    const d = (data ?? {}) as { error?: string; code?: string };
    throw new ClientApiError(res.status, d.error || `요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요. (오류 ${res.status})`, d.code);
  }
  return data as T;
}

/** 파일 다운로드 (CSV 등) */
export async function apiDownload(path: string, fallbackName: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch(path, { cache: "no-store", credentials: "same-origin" });
  } catch {
    throw new ClientApiError(0, NETWORK_MESSAGE, "network");
  }
  if (!res.ok) {
    let msg = "파일을 내려받지 못했어요.";
    try {
      msg = ((await res.json()) as { error?: string }).error ?? msg;
    } catch {
      /* noop */
    }
    throw new ClientApiError(res.status, msg);
  }
  const cd = res.headers.get("content-disposition") ?? "";
  const m = cd.match(/filename\*=UTF-8''([^;]+)/i);
  const name = m ? decodeURIComponent(m[1]) : fallbackName;
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** 인증사진 업로드 (진행률 표시용 XHR) → 서버 검증 후 갱신된 참가자 상태 반환 */
export function uploadProof(
  mission: 1 | 2,
  file: Blob,
  fileName: string,
  onProgress: (percent: number) => void,
): Promise<ParticipantState> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/missions/proof");
    xhr.withCredentials = true;
    xhr.timeout = 120_000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
    };
    xhr.onload = () => {
      let data: { error?: string; code?: string } | ParticipantState | null = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* noop */
      }
      if (xhr.status >= 200 && xhr.status < 300 && data) {
        onProgress(100);
        resolve(data as ParticipantState);
        return;
      }
      const d = (data ?? {}) as { error?: string; code?: string };
      const fallback =
        xhr.status === 413 ? "사진 용량이 너무 커요. 더 작은 사진을 선택해 주세요." : "사진을 제출하지 못했어요. 다시 시도해 주세요.";
      reject(new ClientApiError(xhr.status, d.error || fallback, d.code));
    };
    xhr.onerror = () => reject(new ClientApiError(0, NETWORK_MESSAGE, "network"));
    xhr.ontimeout = () => reject(new ClientApiError(0, "업로드 시간이 초과됐어요. 와이파이·데이터 연결을 확인하고 다시 시도해 주세요.", "timeout"));
    const form = new FormData();
    form.append("mission", String(mission));
    form.append("file", file, fileName);
    xhr.send(form);
  });
}
