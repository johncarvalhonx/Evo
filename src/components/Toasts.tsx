import { useCallback, useEffect, useRef, useState } from "react";
import * as f from "../lib/format";
import { useT } from "../lib/i18n";
import { useEvo, type Notification } from "../lib/store";

/** Quanto o pop-up fica na tela antes de sair sozinho. */
const LIFE_MS = 6500;
const LEAVE_MS = 260;
/** Tres e o teto: acima disso a pilha cobre a leitura que esta atras. */
const MAX_VISIBLE = 3;

interface Item {
  note: Notification;
  leaving: boolean;
}

/**
 * Pop-ups de notificacao. Ficam abaixo da barra de status, no canto direito,
 * onde nao cobrem nem o relogio nem os orbes da Home.
 *
 * A camada e `pointer-events: none`; so o cartao recebe toque, para o pop-up
 * nunca roubar um clique do dock ou do painel embaixo dele.
 */
export function Toasts() {
  const { notifications } = useEvo();
  const [items, setItems] = useState<Item[]>([]);
  const seen = useRef<Set<string>>(new Set());

  const dismiss = useCallback((uid: string) => {
    setItems((prev) =>
      prev.map((i) => (i.note.uid === uid ? { ...i, leaving: true } : i)),
    );
    window.setTimeout(
      () => setItems((prev) => prev.filter((i) => i.note.uid !== uid)),
      LEAVE_MS,
    );
  }, []);

  useEffect(() => {
    // Lista limpa pelo usuario: os pop-ups em voo saem junto.
    if (notifications.length === 0) {
      setItems([]);
      return;
    }

    const fresh = notifications.filter(
      (n) => !n.silent && !seen.current.has(n.uid),
    );
    // Marca tudo como visto, silenciosos inclusive: o que entrou na lista
    // durante o splash e estado antigo, nao novidade para anunciar.
    for (const n of notifications) seen.current.add(n.uid);
    // O painel fica ligado por dias: sem podar, o conjunto so cresce. O que
    // ja saiu da lista nao volta, entao pode ser esquecido.
    if (seen.current.size > 200) {
      seen.current = new Set(notifications.map((n) => n.uid));
    }
    if (fresh.length === 0) return;

    setItems((prev) =>
      [...fresh.map((note) => ({ note, leaving: false })), ...prev].slice(0, MAX_VISIBLE),
    );
  }, [notifications]);

  if (items.length === 0) return null;

  return (
    <div
      style={{
        position: "absolute",
        top: 92,
        right: 40,
        zIndex: 70,
        display: "flex",
        flexDirection: "column",
        gap: 12,
        pointerEvents: "none",
      }}
    >
      {items.map((item) => (
        <Toast key={item.note.uid} item={item} onDismiss={dismiss} />
      ))}
    </div>
  );
}

function Toast({ item, onDismiss }: { item: Item; onDismiss: (uid: string) => void }) {
  const { t } = useT();
  const { note, leaving } = item;
  const warn = note.tone === "warn";

  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(note.uid), LIFE_MS);
    return () => window.clearTimeout(timer);
  }, [note.uid, onDismiss]);

  return (
    <div
      onClick={() => onDismiss(note.uid)}
      className="tap"
      role="status"
      style={{
        pointerEvents: "auto",
        cursor: "pointer",
        width: 470,
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-start",
        gap: 18,
        padding: "18px 24px",
        borderRadius: 22,
        background: warn ? "var(--evo-toast-warn)" : "var(--evo-toast-info)",
        border: warn ? "1px solid rgba(255,183,71,.32)" : "1px solid rgba(140,190,255,.26)",
        boxShadow: warn
          ? "0 26px 60px rgba(0,0,0,.5), inset 0 1px 0 rgba(var(--evo-surface-rgb),.14)"
          : "0 26px 60px rgba(0,0,0,.5), inset 0 1px 0 rgba(var(--evo-surface-rgb),.16)",
        // Entrada em `backwards` e saida em `both`: a saida precisa segurar o
        // quadro final ate desmontar, mas a entrada nao pode segurar o dela,
        // senao o `translate` do toque ficaria travado em zero para sempre.
        animation: leaving
          ? `evo-toast-out ${LEAVE_MS}ms ease both`
          : "evo-toast-in 320ms cubic-bezier(0.22, 0.9, 0.26, 1) backwards",
      }}
    >
      {/* Barra de tom: identifica o aviso de canto de olho, sem ler. */}
      <div
        style={{
          width: 4,
          alignSelf: "stretch",
          borderRadius: 2,
          flex: "none",
          background: warn ? "#ffb347" : "#5ab0ff",
          boxShadow: warn ? "0 0 16px rgba(255,183,71,.5)" : "0 0 16px rgba(90,176,255,.5)",
        }}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, flex: 1 }}>
        <div
          className="mono"
          style={{
            fontSize: 11,
            letterSpacing: ".24em",
            color: warn ? "var(--evo-warn-text)" : "var(--evo-cpu-text)",
          }}
        >
          {t(note.kind)} · {f.clockHHMM(new Date(note.ts))}
        </div>
        <div style={{ fontSize: 18, fontWeight: 500, lineHeight: 1.3 }}>
          {t(note.message, note.vars)}
        </div>
      </div>
    </div>
  );
}
