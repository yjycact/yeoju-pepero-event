"use client";

import { useEffect, useRef, useState } from "react";
import { ClientApiError, uploadProof } from "@/lib/api-client";
import { prepareProofImage } from "@/lib/image";
import { checkImageFile } from "@/lib/validation";
import type { ParticipantState } from "@/lib/types";
import { ErrorText, Modal, Spinner } from "./ui";

const btnBase =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-bold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

export default function ProofMission({
  mission,
  linkUrl,
  linkLabel,
  exampleLabel,
  exampleImageUrl,
  exampleGuide,
  disabled,
  onCompleted,
}: {
  mission: 1 | 2;
  linkUrl: string;
  linkLabel: string;
  exampleLabel: string;
  exampleImageUrl: string;
  exampleGuide: string;
  disabled: boolean;
  onCompleted: (state: ParticipantState) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [showExample, setShowExample] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError("");
    const f = e.target.files?.[0] ?? null;
    e.target.value = ""; // 같은 파일을 다시 선택해도 반응하도록
    if (!f) return;
    const msg = checkImageFile(f);
    if (msg) {
      setFile(null);
      setError(msg);
      return;
    }
    setFile(f);
  };

  const submit = async () => {
    if (busy) return; // 중복 클릭 방지
    const msg = checkImageFile(file);
    if (msg || !file) {
      setError(msg ?? "인증사진을 선택해 주세요.");
      return;
    }
    setBusy(true);
    setError("");
    setProgress(0);
    try {
      // 1) 4MB를 넘는 사진만 자동으로 줄이기 (서버 요청 한도 대응)
      let prepared: { blob: Blob; name: string };
      try {
        prepared = await prepareProofImage(file);
      } catch {
        throw new ClientApiError(0, "사진을 처리하지 못했어요. 캡처 화면(스크린샷)이나 다른 사진으로 다시 시도해 주세요.", "prepare_failed");
      }
      // 2) 서버로 전송 → 서버가 형식·용량 검증 후 비공개 저장소에 저장 → 성공 시에만 미션 완료
      const state = await uploadProof(mission, prepared.blob, prepared.name, setProgress);
      setFile(null);
      onCompleted(state);
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : "사진을 제출하지 못했어요. 다시 시도해 주세요.");
      setProgress(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <a
          href={linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`${btnBase} bg-choco-500 text-white shadow-soft hover:bg-choco-600`}
        >
          {linkLabel} ↗
        </a>
        <button
          type="button"
          onClick={() => setShowExample(true)}
          className={`${btnBase} border-2 border-choco-400/30 bg-cream-100 text-choco-500 hover:bg-cream-200`}
        >
          {exampleLabel}
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={onPick}
        disabled={busy || disabled}
        aria-label="인증사진 선택"
        tabIndex={-1}
      />

      {preview ? (
        <div className="overflow-hidden rounded-2xl border-2 border-dashed border-berry-200 bg-cream-50 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="선택한 인증사진 미리보기" className="mx-auto max-h-72 w-auto rounded-xl object-contain" />
          <p className="mt-2 truncate text-center text-xs text-choco-400">
            {file?.name} · {file ? (file.size / 1024 / 1024).toFixed(2) : 0}MB
          </p>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy || disabled}
        className={`${btnBase} w-full border-2 border-berry-200 bg-berry-100 text-berry-600 hover:bg-berry-200`}
      >
        📷 {file ? "다른 사진 선택하기" : "인증사진 선택하기"}
      </button>

      {progress !== null && (
        <div aria-live="polite">
          <div className="h-3 w-full overflow-hidden rounded-full bg-cream-200" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="업로드 진행률">
            <div className="h-full rounded-full bg-berry-500 transition-[width] duration-200" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1 text-right text-xs font-semibold text-choco-400">
            {progress < 100 ? `업로드 중 ${progress}%` : "서버에서 확인 중…"}
          </p>
        </div>
      )}

      <ErrorText>{error}</ErrorText>

      <button
        type="button"
        onClick={submit}
        disabled={!file || busy || disabled}
        className={`${btnBase} w-full bg-berry-500 text-lg text-white shadow-pop hover:bg-berry-600`}
      >
        {busy ? (
          <>
            <Spinner /> 제출 중…
          </>
        ) : (
          "인증사진 제출하기"
        )}
      </button>

      <Modal open={showExample} title={exampleLabel.replace(" 보기", "")} onClose={() => setShowExample(false)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={exampleImageUrl}
          alt={`${exampleLabel.replace(" 보기", "")} 이미지`}
          className="mx-auto max-h-[46dvh] w-auto rounded-2xl border border-cream-300 bg-white object-contain"
        />
        <div className="mt-4 space-y-3 text-[0.95rem] leading-relaxed text-choco-600">
          <p className="font-semibold">{exampleGuide}</p>
          <div className="rounded-2xl bg-cream-100 p-3">
            <p className="font-bold text-choco-500">📱 화면 캡처 방법</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
              <li>아이폰: 측면 버튼 + 볼륨 올리기 버튼 동시에 누르기</li>
              <li>갤럭시: 측면 버튼 + 볼륨 내리기 버튼 동시에 누르기</li>
            </ul>
          </div>
          <div className="rounded-2xl bg-berry-100 p-3 text-sm text-berry-600">
            <p className="font-bold">🔒 개인정보 노출 주의</p>
            <p className="mt-1">
              주소, 생년월일, 전화번호 등 미션 확인에 필요 없는 개인정보는 사진 편집으로 가린 뒤 올려 주세요. 제출한 사진은
              담당 직원만 확인할 수 있어요.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
