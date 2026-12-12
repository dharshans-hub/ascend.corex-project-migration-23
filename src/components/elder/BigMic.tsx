import { Mic, Square } from "lucide-react";

import { useApp } from "./AppProvider";

/** The huge one-tap microphone on Home: a single tap starts listening. */
export function BigMic() {
  const { listening, startListening, stopListening, t } = useApp();
  return (
    <button
      type="button"
      onClick={listening ? stopListening : startListening}
      aria-pressed={listening}
      className="mx-auto flex min-h-60 w-full flex-col items-center justify-center gap-4 rounded-3xl border-4 border-mic bg-primary p-6 text-primary-foreground shadow-card focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring"
    >
      {listening ? (
        <Square className="size-16 rounded-full bg-mic p-3 text-mic-foreground" aria-hidden />
      ) : (
        <Mic className="size-16 rounded-full bg-mic p-3 text-mic-foreground" aria-hidden />
      )}
      <span className="px-4 text-center text-2xl font-bold leading-tight">
        {listening ? t("listening") : t("tapSpeak")}
      </span>
    </button>
  );
}
