import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BellPlus,
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  LoaderCircle,
  MapPin,
  Navigation,
  Phone,
  Pill as PillIcon,
  RotateCcw,
  Save,
  Sun,
  Volume2,
  X,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { useApp } from "@/components/elder/AppProvider";
import { useReminders } from "@/components/elder/ReminderProvider";
import { PageTitle, btn, cardCls } from "@/components/elder/ui";
import { identifyMedicine, nearestPharmacies, type MedicineResult } from "@/elder/gemini";
import { kmLabel } from "@/elder/geo";
import { DEMO_MEDICINES, demoMedicine } from "@/elder/medicine";
import { cn } from "@/lib/utils";

const TITLE = "Live Medicine Photo Scanner — ElderBuddy";
const DESC =
  "Use a live camera or photo to identify a medicine, save a reminder, and find nearby 24/7 pharmacies in Coimbatore.";

export const Route = createFileRoute("/scan")({
  validateSearch: (search: Record<string, unknown>): ScanSearch => ({
    ...(typeof search["live"] === "number" ? { live: search["live"] } : {}),
    ...(typeof search["capture"] === "number" ? { capture: search["capture"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ScanPage,
});

type Photo = { data: string; preview: string };
type FacingMode = "environment" | "user";
type ExtendedCapabilities = MediaTrackCapabilities & {
  torch?: boolean;
  focusMode?: string[];
};

/** Shrinks a phone photo to at most 1280px and returns JPEG base64. */
async function fileToJpeg(file: File): Promise<Photo> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.addEventListener("load", () => resolve(), { once: true });
      img.addEventListener("error", () => reject(new Error("image")), { once: true });
      img.src = url;
    });
    const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("image");
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    const preview = canvas.toDataURL("image/jpeg", 0.9);
    return { data: preview.split(",")[1] ?? "", preview };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Copies the current live video frame at high clarity without stopping the camera itself. */
function videoToJpeg(video: HTMLVideoElement, canvas: HTMLCanvasElement): Photo | null {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null;
  const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  const preview = canvas.toDataURL("image/jpeg", 0.92);
  return { data: preview.split(",")[1] ?? "", preview };
}

type Scan = {
  result: MedicineResult | null;
  shops: ReturnType<typeof nearestPharmacies>;
  spoken: string;
  demo: boolean;
};

type ScanSearch = { live?: number; capture?: number };

type CameraState = "off" | "starting" | "ready" | "error";

const field =
  "min-h-14 w-full min-w-0 rounded-2xl border-2 border-input bg-card px-4 text-lg focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring";

function ScanPage() {
  const { t, lang, say, effectiveKey, position } = useApp();
  const { add } = useReminders();
  const search = Route.useSearch();
  const galleryRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRequestRef = useRef(0);
  const handledCaptureRef = useRef(0);

  const [cameraState, setCameraState] = useState<CameraState>("off");
  const [cameraReady, setCameraReady] = useState(false);
  const [facing, setFacing] = useState<FacingMode>("environment");
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState("");
  const [scan, setScan] = useState<Scan | null>(null);
  const [error, setError] = useState("");
  const [reminderTime, setReminderTime] = useState("08:00");
  const [reminderSaved, setReminderSaved] = useState(false);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraReady(false);
    setTorchSupported(false);
    setTorchOn(false);
  };

  const closeCamera = () => {
    cameraRequestRef.current += 1;
    stopStream();
    setCameraState("off");
  };

  useEffect(
    () => () => {
      cameraRequestRef.current += 1;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    },
    [],
  );

  const showScan = (result: MedicineResult | null, demo: boolean) => {
    const shops = nearestPharmacies(position, 5);
    const places = shops
      .slice(0, 2)
      .map((shop) => `${shop.name}, ${shop.where}`)
      .join(". ");
    const introduction = result
      ? `${demo ? `${t("demoBadge")}. ` : ""}${t("medicine")}: ${result.name}. ${result.genericName ? `${t("genericName")}: ${result.genericName}.` : ""} ${result.purpose} ${t("doctorNote")}`
      : effectiveKey
        ? "Could not clearly read the medicine name. Please hold the strip steady in good light and retake the photo."
        : t("scanNoAi");
    const spoken = result
      ? `${introduction} ${t("buyAt")}: ${places}. ${t("stockNote")}`
      : introduction;
    setScan({ result, shops, spoken, demo });
    setReminderSaved(false);
    setReminderTime("08:00");
    say(spoken);
    window.setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  };

  /** Calls Gemini Vision directly so real scans never silently fall back to stored demo medicines. */
  const scanPhoto = async (data: string) => {
    setBusy(true);
    setScan(null);
    setError("");
    try {
      if (!effectiveKey) {
        showScan(null, false);
        return;
      }
      const result = await identifyMedicine(data, "image/jpeg", lang, effectiveKey);
      if (!result) {
        setError(
          "Could not clearly read the medicine label. Hold the strip steady in good light and tap Retake Photo.",
        );
        showScan(null, false);
        return;
      }
      showScan(result, false);
    } catch (err) {
      showScan(null, false);
      const detail =
        err instanceof Error && err.message !== "image" ? err.message : t("scanImageError");
      setError(`${t("scanFailed")}: ${detail}`);
    } finally {
      setBusy(false);
    }
  };

  const startCamera = async (preferredFacing: FacingMode = facing) => {
    cameraRequestRef.current += 1;
    const request = cameraRequestRef.current;
    stopStream();
    setPreview("");
    setScan(null);
    setError("");
    setCameraState("starting");

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState("error");
      setError(t("cameraUnsupported"));
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: preferredFacing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
      } catch (cameraError) {
        const name = cameraError instanceof Error ? cameraError.name : "";
        if (name === "NotAllowedError" || name === "SecurityError") throw cameraError;
        // Laptops and single-camera devices may not satisfy the rear-camera request.
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      if (request !== cameraRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;

      // Enable continuous autofocus and detect flashlight support when available on mobile.
      const track = stream.getVideoTracks()[0];
      if (track && typeof track.getCapabilities === "function") {
        const caps = track.getCapabilities() as ExtendedCapabilities;
        if (caps.torch) setTorchSupported(true);
        if (caps.focusMode?.includes("continuous")) {
          try {
            await track.applyConstraints({
              advanced: [{ focusMode: "continuous" } as unknown as MediaTrackConstraintSet],
            });
          } catch {
            // Device does not allow runtime focus constraints; default autofocus still runs.
          }
        }
      }

      const video = videoRef.current;
      if (!video) throw new Error("Camera preview unavailable");
      video.srcObject = stream;
      await video.play();
      if (request === cameraRequestRef.current) setCameraState("ready");
    } catch (err) {
      if (request !== cameraRequestRef.current) return;
      stopStream();
      setCameraState("error");
      const name = err instanceof Error ? err.name : "";
      setError(
        t(
          name === "NotAllowedError" || name === "SecurityError"
            ? "cameraDenied"
            : "cameraUnavailable",
        ),
      );
    }
  };

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as unknown as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const flipCamera = () => {
    const next: FacingMode = facing === "environment" ? "user" : "environment";
    setFacing(next);
    void startCamera(next);
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const photo = videoToJpeg(video, canvas);
    if (!photo?.data) {
      setError(t("cameraNotReady"));
      return;
    }
    setPreview(photo.preview);
    closeCamera();
    await scanPhoto(photo.data);
  };

  const startCameraRef = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    startCameraRef.current = () => {
      void startCamera();
    };
  });
  const capturePhotoRef = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    capturePhotoRef.current = () => {
      void capturePhoto();
    };
  });

  // Voice navigation carries a fresh timestamp, including when the scanner is already open.
  useEffect(() => {
    if (!search.live) return;
    startCameraRef.current();
  }, [search.live]);

  useEffect(() => {
    const token = search.capture;
    if (!token || handledCaptureRef.current === token) return;
    if (cameraState === "ready" && cameraReady) {
      handledCaptureRef.current = token;
      capturePhotoRef.current();
      return;
    }
    if (cameraState === "off") startCameraRef.current();
  }, [cameraReady, cameraState, search.capture]);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    closeCamera();
    setBusy(true);
    setScan(null);
    setPreview("");
    setError("");
    try {
      const photo = await fileToJpeg(file);
      if (!photo.data) throw new Error("image");
      setPreview(photo.preview);
      await scanPhoto(photo.data);
    } catch (err) {
      showScan(null, false);
      const detail =
        err instanceof Error && err.message !== "image" ? err.message : t("scanImageError");
      setError(`${t("scanFailed")}: ${detail}`);
      setBusy(false);
    } finally {
      if (galleryRef.current) galleryRef.current.value = "";
    }
  };

  const onDemo = (id: string) => {
    const result = demoMedicine(id, lang);
    if (!result) return;
    closeCamera();
    setPreview("");
    setError("");
    showScan(result, true);
  };

  const cameraVisible = cameraState === "starting" || cameraState === "ready";

  return (
    <div className="flex flex-col gap-5">
      <section className={cn(cardCls, "flex flex-col gap-5")}>
        <div>
          <PageTitle icon={<PillIcon aria-hidden />}>{t("scan")}</PageTitle>
          <p className="mt-2 text-xl text-muted-foreground">{t("scanHint")}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            disabled={busy || cameraState === "starting"}
            data-testid="medicine-camera"
            className={cn(btn.safe, "min-h-24 text-xl [&_svg]:size-10")}
            onClick={() => void startCamera()}
          >
            <Camera aria-hidden />
            <span>{t("takePhoto")}</span>
          </button>
          <label
            className={cn(
              btn.primary,
              "min-h-24 cursor-pointer text-xl focus-within:ring-4 focus-within:ring-ring [&_svg]:size-10",
              busy && "opacity-60",
            )}
          >
            <ImageIcon aria-hidden />
            <span>{t("uploadPhoto")}</span>
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              disabled={busy}
              className="sr-only"
              data-testid="medicine-photo"
              onChange={(event) => void onFile(event.target.files?.[0])}
            />
          </label>
        </div>

        <div
          className={cn("flex flex-col gap-4", !cameraVisible && "hidden")}
          data-testid="live-camera-scanner"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="size-4 shrink-0 animate-pulse rounded-full bg-safe" aria-hidden />
              <h2 className="text-2xl font-bold">{t("liveCamera")}</h2>
            </div>
            <div className="flex gap-2">
              {torchSupported && (
                <button
                  type="button"
                  className={cn(btn.outline, "min-h-12 px-4 text-base", torchOn && "border-safe bg-safe text-safe-foreground")}
                  onClick={() => void toggleTorch()}
                >
                  <Sun aria-hidden />
                  <span>{torchOn ? "Light On" : "Flashlight"}</span>
                </button>
              )}
              <button
                type="button"
                className={cn(btn.outline, "min-h-12 px-4 text-base")}
                onClick={flipCamera}
              >
                <RotateCcw aria-hidden />
                <span>Flip</span>
              </button>
            </div>
          </div>

          <div className="relative aspect-video overflow-hidden rounded-2xl border-2 border-safe bg-foreground">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              aria-label={t("liveCamera")}
              className="size-full object-cover"
              onCanPlay={() => setCameraReady(true)}
            />
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
              aria-hidden
            >
              <div className="h-2/3 w-3/4 rounded-xl border-4 border-safe shadow-[0_0_0_9999px_hsl(var(--foreground)/0.3)]" />
            </div>
            <span className="absolute inset-x-3 bottom-3 mx-auto w-fit max-w-[calc(100%-1.5rem)] rounded-full bg-foreground/80 px-4 py-2 text-center text-sm font-bold text-background">
              {t("holdMedicine")}
            </span>
          </div>
          <canvas ref={canvasRef} className="hidden" aria-hidden />
          <p role="status" className="rounded-2xl bg-secondary p-4 text-lg font-bold">
            {t(cameraState === "starting" ? "cameraStarting" : "liveCameraOn")}
          </p>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <button
              type="button"
              disabled={!cameraReady || cameraState !== "ready"}
              data-testid="capture-photo"
              className={btn.safe}
              onClick={() => void capturePhoto()}
            >
              <Camera aria-hidden />
              <span>{t("capturePhoto")}</span>
            </button>
            <button type="button" className={btn.outline} onClick={closeCamera}>
              <X aria-hidden />
              <span>{t("close")}</span>
            </button>
          </div>
        </div>

        {preview && (
          <div className="flex flex-col gap-3" data-testid="captured-photo">
            <h2 className="text-lg font-bold text-safe">{t("capturedPhoto")}</h2>
            <img
              src={preview}
              alt={t("capturedPhoto")}
              className="max-h-72 w-full rounded-2xl border-2 border-safe bg-foreground object-contain"
            />
            <button
              type="button"
              disabled={busy}
              className={btn.outline}
              onClick={() => void startCamera()}
            >
              <RotateCcw aria-hidden />
              <span>{t("retakePhoto")}</span>
            </button>
          </div>
        )}

        <div className="rounded-2xl border-2 border-border bg-secondary p-4">
          <h2 className="text-xl font-bold">{t("demoScans")}</h2>
          <p className="mt-1 text-base text-muted-foreground">{t("demoScansHint")}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            {DEMO_MEDICINES.map((demo) => (
              <button
                key={demo.id}
                type="button"
                disabled={busy}
                data-testid={`demo-scan-${demo.id}`}
                className={cn(btn.outline, "min-h-12 bg-card px-4 text-base")}
                onClick={() => onDemo(demo.id)}
              >
                <PillIcon aria-hidden />
                <span>{demo.name}</span>
              </button>
            ))}
          </div>
        </div>

        {busy && (
          <p
            role="status"
            className="flex items-center justify-center gap-3 rounded-2xl bg-secondary p-5 text-xl font-bold"
          >
            <LoaderCircle className="size-9 animate-spin" aria-hidden />
            <span>{t("scanning")}</span>
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-2xl border-2 border-emergency bg-card p-4 text-lg font-bold text-emergency-deep"
          >
            {error}
          </p>
        )}
      </section>

      {scan && (
        <>
          <section
            ref={resultRef}
            className={cn(cardCls, "flex flex-col gap-4 border-safe")}
            data-testid="scan-result"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                {scan.result && (
                  <span className="inline-block rounded-full bg-safe px-3 py-1 text-sm font-bold text-safe-foreground">
                    {t(scan.demo ? "demoBadge" : "identifiedMedicine")}
                  </span>
                )}
                {scan.result && (
                  <>
                    <h2 className="mt-3 break-words text-3xl font-bold leading-tight">
                      {scan.result.name}
                    </h2>
                    {scan.result.genericName && (
                      <p className="mt-1 text-lg font-bold text-muted-foreground">
                        {t("genericName")}: {scan.result.genericName}
                      </p>
                    )}
                  </>
                )}
              </div>
              <button type="button" onClick={() => say(scan.spoken)} className={btn.safe}>
                <Volume2 aria-hidden />
                <span>{t("readAgain")}</span>
              </button>
            </div>
            {scan.result ? (
              <>
                <p className="rounded-2xl bg-secondary p-4 text-xl leading-relaxed">
                  {scan.result.purpose}
                </p>
                <p className="rounded-2xl bg-warning p-4 text-lg font-bold text-warning-foreground">
                  {t("doctorNote")}
                </p>
              </>
            ) : (
              <p className="text-xl font-bold leading-relaxed">
                {effectiveKey
                  ? "Could not read the medicine name clearly. Please hold the label steady in good light and tap Retake Photo."
                  : t("scanNoAi")}
              </p>
            )}
          </section>

          {scan.result && (
            <section className={cardCls}>
              <h2 className="flex items-center gap-3 text-2xl font-bold">
                <BellPlus aria-hidden />
                {t("addScannedReminder")}
              </h2>
              {reminderSaved ? (
                <div className="mt-4 flex flex-col gap-4">
                  <p
                    role="status"
                    className="flex items-center gap-3 rounded-2xl bg-secondary p-4 text-lg font-bold"
                  >
                    <CheckCircle2 className="size-8 shrink-0 text-safe" aria-hidden />
                    <span>{t("reminderAdded").replace("{name}", scan.result.name)}</span>
                  </p>
                  <Link to="/reminders" className={btn.primary}>
                    <BellPlus aria-hidden />
                    <span>{t("reminders")}</span>
                  </Link>
                </div>
              ) : (
                <form
                  className="mt-4 grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto]"
                  data-testid="add-scanned-reminder"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const name = scan.result?.name ?? "";
                    add(name, reminderTime, "");
                    setReminderSaved(true);
                    say(t("reminderAdded").replace("{name}", name));
                  }}
                >
                  <label className="grid gap-1 font-bold">
                    {t("reminderTime")}
                    <input
                      required
                      type="time"
                      value={reminderTime}
                      onChange={(event) => setReminderTime(event.target.value)}
                      className={field}
                    />
                  </label>
                  <button type="submit" className={btn.primary}>
                    <Save aria-hidden />
                    <span>{t("saveReminder")}</span>
                  </button>
                </form>
              )}
            </section>
          )}

          <section className="flex flex-col gap-4" aria-label={t("whereToBuy")}>
            <div>
              <h2 className="text-2xl font-bold">{t("whereToBuy")}</h2>
              <p className="mt-1 text-lg text-muted-foreground">{t("stockNote")}</p>
            </div>
            <ul className="grid gap-4">
              {scan.shops.map((shop, index) => (
                <li key={shop.id} className={cn(cardCls, index === 0 && "border-primary")}>
                  {index === 0 && (
                    <span className="mb-2 inline-block rounded-full bg-primary px-3 py-1 text-sm font-bold text-primary-foreground">
                      {t("nearestMatch")}
                    </span>
                  )}
                  <h3 className="text-2xl font-bold leading-tight">{shop.name}</h3>
                  <p className="mt-1 text-lg text-muted-foreground">{shop.where}</p>
                  <p className="mt-2 text-xl font-bold text-mic">
                    {kmLabel(shop.meters)} {t("kmAway")}
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <Link
                      to="/map"
                      search={{ to: shop.name, focus: shop.id }}
                      className={btn.primary}
                    >
                      <Navigation aria-hidden />
                      <span>{t("showRoute")}</span>
                    </Link>
                    <a href={`tel:${shop.phone.replace(/[^\d+]/g, "")}`} className={btn.safe}>
                      <Phone aria-hidden />
                      <span>
                        {t("callPharmacy")}: {shop.phone}
                      </span>
                    </a>
                  </div>
                  <Link
                    to="/map"
                    search={{ focus: shop.id }}
                    className="mt-3 inline-flex min-h-11 items-center gap-2 font-bold text-primary underline underline-offset-4"
                  >
                    <MapPin className="size-6" aria-hidden />
                    <span>{t("showOnMap")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
